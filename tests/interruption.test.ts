import { request } from "node:http";
import { setTimeout as wait } from "node:timers/promises";
import assert from "node:assert/strict";
import test from "node:test";
import { createRoom } from "../server/room.ts";
test("interrupted transfers release reserved space", async (t) => {
  const { app, token } = await createRoom(
    "http://localhost",
    100,
    60000,
    false,
  );
  t.after(() => app.close());
  const base = await app.listen({ port: 0, host: "127.0.0.1" });
  const headers = { authorization: "Bearer " + token };
  const state = async () =>
    (await fetch(base + "/api/room", { headers })).json();
  const req = request(base + "/api/files", {
    method: "POST",
    headers: {
      ...headers,
      "content-type": "application/octet-stream",
      "x-name": "partial",
      "content-length": 100,
    },
  });
  req.on("error", () => {});
  req.write("abc");
  try {
    for (let i = 0; i < 20 && !(await state()).used; i++) await wait(25);
    assert.equal((await state()).used, 100);
  } finally {
    req.destroy();
  }
  for (let i = 0; i < 40 && (await state()).used; i++) await wait(25);
  const room = await state();
  assert.equal(room.used, 0);
  assert.deepEqual(room.files, []);
});
