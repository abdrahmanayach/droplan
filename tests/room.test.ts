import test from "node:test";
import assert from "node:assert/strict";
import { createRoom } from "../server/room.ts";
test("room isolates files, enforces quota and streams exact bytes", async (t) => {
  const { app, token } = await createRoom("http://localhost", 5, 60000, false);
  t.after(() => app.close());
  const url = (await app.listen({ host: "127.0.0.1", port: 0 })) + "/api/files";
  const headers = { authorization: "Bearer " + token };
  assert.equal((await fetch(url.replace("/files", "/room"))).status, 403);
  const upload = (name: string) =>
    fetch(url, {
      method: "POST",
      headers: {
        ...headers,
        "x-name": name,
        "Content-Type": "application/octet-stream",
      },
      body: Buffer.from("hello"),
    });
  assert.equal((await upload("../x")).status, 400);
  const { id } = await (await upload("hello")).json();
  assert.equal((await upload("too")).status, 413);
  assert.equal(
    await (
      await fetch(url.replace("/api/files", "/download") + "/" + id)
    ).text(),
    "hello",
  );
  assert.equal(
    (await fetch(url + "/" + id, { method: "DELETE", headers })).status,
    204,
  );
  assert.equal((await upload("again")).status, 200);
});
test("expired rooms refuse credentials", async (t) => {
  const { app, token } = await createRoom("http://localhost", 10, -1, false);
  t.after(() => app.close());
  assert.equal(
    (
      await app.inject({
        url: "/api/room",
        headers: { authorization: "Bearer " + token },
      })
    ).statusCode,
    410,
  );
});
