import Fastify from "fastify";
import serve from "@fastify/static";
import { randomBytes, randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import type { IncomingMessage } from "node:http";
import QRCode from "qrcode";

export async function createRoom(
  address: string,
  limit = 2 ** 32,
  lifetime = 3600000,
  assets = true,
) {
  const app = Fastify({
    forceCloseConnections: true,
    requestTimeout: 1800000,
    connectionTimeout: 60000,
  });
  const folder = await mkdtemp(join(tmpdir(), "droplan-"));
  const token = randomBytes(24).toString("hex");
  const link = address + "/#" + token;
  const qr = await QRCode.toDataURL(link, { margin: 2, width: 256 });
  const expires = Date.now() + lifetime;
  const files = new Map<string, { name: string; id: string; size: number }>();
  let used = 0,
    active = 0;
  const stop = new AbortController();
  app.addHook("onClose", async () => {
    stop.abort();
    await rm(folder, { recursive: true, force: true, maxRetries: 3 });
  });
  app.addHook("onRequest", async (req, res) => {
    res.headers({
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy":
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    });
    if (req.routeOptions.url?.startsWith("/api/")) {
      if (req.headers.authorization !== "Bearer " + token)
        return res.code(403).send();
      if (Date.now() >= expires) return res.code(410).send();
    }
  });
  if (assets) await app.register(serve, { root: resolve("dist") });
  app.get("/api/room", async () => ({
    files: [...files.values()],
    qr,
    link,
    expires,
    limit,
    used,
  }));
  app.addContentTypeParser("application/octet-stream", (_, stream, done) =>
    done(null, stream),
  );
  app.post<{ Body: IncomingMessage }>("/api/files", async (req, res) => {
    let name = "";
    try {
      name = decodeURIComponent(String(req.headers["x-name"] ?? ""));
    } catch {
      return res.code(400).send();
    }
    const size = Number(req.headers["content-length"]);
    if (
      !name ||
      name.length > 255 ||
      /[\\/\x00-\x1f]/.test(name) ||
      !Number.isSafeInteger(size) ||
      size < 0 ||
      req.headers["transfer-encoding"]
    )
      return res.code(400).send();
    if (used + size > limit || files.size + active >= 200)
      return res.code(413).send();
    if (active >= 4) return res.code(429).send();
    const id = randomUUID(),
      path = join(folder, id);
    used += size;
    active++;
    try {
      await pipeline(
        req.body,
        createWriteStream(path, { flags: "wx", mode: 0o600 }),
        { signal: stop.signal },
      );
      files.set(id, { id, name, size });
      return { id };
    } catch {
      used -= size;
      await rm(path, { force: true });
      return res.code(500).send();
    } finally {
      active--;
    }
  });
  app.get<{ Params: { id: string } }>("/download/:id", async (req, res) => {
    const file = files.get(req.params.id);
    if (!file) return res.code(404).send();
    if (Date.now() >= expires) return res.code(410).send();
    return res
      .header(
        "Content-Disposition",
        "attachment; filename*=UTF-8''" + encodeURIComponent(file.name),
      )
      .type("application/octet-stream")
      .header("Content-Length", file.size)
      .send(createReadStream(join(folder, file.id)));
  });
  app.delete<{ Params: { id: string } }>("/api/files/:id", async (req, res) => {
    const file = files.get(req.params.id);
    if (!file) return res.code(404).send();
    files.delete(file.id);
    try {
      await rm(join(folder, file.id));
      used -= file.size;
    } catch {
      files.set(file.id, file);
      return res.code(409).send();
    }
    return res.code(204).send();
  });
  return { app, token, link };
}
