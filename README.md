# DropLAN

Move files between phones and computers on the same trusted Wi-Fi network. Start a temporary room on one computer and let other devices join through a browser using a QR code.

**Node.js · Fastify · React · TypeScript · Node.js streams**

![DropLAN room with a file picker, three shared files and an expired example QR invitation](docs/preview.png)

## Start a room

Use Node.js 24 LTS and npm. From the project directory, run

```sh
npm ci
npm run build
npm start
```

1. Open the full private URL printed in the terminal, including the part after `#`.
2. Connect another device to the same Wi-Fi and scan the QR code. Alternatively, open the copied invitation on that device.
3. Choose files or drag them into the room. Other devices see completed uploads after the next refresh.
4. Download anything you want to keep. Removing a file removes it for everyone.

Keep the host awake and the server running. Press **Ctrl+C** to close the room early. The screenshot uses a closed test room.

## Privacy and storage

**Use a trusted private network.** Traffic travels over unencrypted HTTP. Anyone with the invitation can upload, download and delete files. A direct download link also grants access to that file while it exists. Avoid sensitive files, public Wi-Fi and public port forwarding.

Uploads pass through the host computer and occupy temporary disk space. Normal shutdown cleans up the room. A crash can leave a `droplan-` directory in the host's temporary folder. Downloaded copies remain on the receiving devices.

| Limit | Default |
| --- | --- |
| Room lifetime | 1 hour |
| Total room storage | 4 GiB, subject to available disk space |
| Files in a room | 200 |
| Concurrent uploads | 4 across all participants |
| Room refresh | Every 2.5 seconds |

## Connection troubleshooting

If the phone cannot connect, check that both devices are on the same network and that the network permits communication between clients. A URL beginning with `127.0.0.1` works only on the host. A VPN or virtual adapter can cause DropLAN to choose the wrong interface.

To choose an address manually in PowerShell, replace the example with the host's private IPv4 address.

```powershell
$env:LAN_IP = "192.168.1.20"
$env:PORT = "4747"
npm start
```

A new server session generates a new invitation. If an upload is interrupted, select the file again to restart it.

## Development

Run `npm test` to exercise authentication, expiration, quota enforcement, file transfer and cleanup after interrupted uploads. Use `npm run build` followed by `npm start` to test the full application. Vite alone serves the frontend.

The [room server](server/room.ts) owns storage and streams files. The [transfer interface](src/features/transfers) handles progress, cancellation and room updates. See the [architecture notes](ARCHITECTURE.md) for how concurrent uploads reserve space.
