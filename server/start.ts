import { networkInterfaces } from "node:os";
import { createRoom } from "./room.ts";
const hosts = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i?.family === "IPv4" && !i.internal)
  .map((i) => i!.address);
const host =
  process.env.LAN_IP ??
  hosts.find((ip) => /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)) ??
  "127.0.0.1";
const port = Number(process.env.PORT ?? 4747);
const { app, link } = await createRoom("http://" + host + ":" + port);
await app.listen({ host, port });
console.log("Private room for one hour. Share only on trusted Wi-Fi.\n" + link);
async function shutdown() {
  await app.close();
  process.exit(0);
}
process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
setTimeout(shutdown, 3600000);
