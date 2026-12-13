import { useState, useRef, useEffect } from "react";

import {
  Radio,
  Download,
  File,
  Trash2,
  Link2,
  CloudUpload,
  Timer,
  X,
} from "lucide-react";
import { authorization, bytes, upload, type Room } from "./client";

export function App() {
  const [room, set] = useState<Room>(),
    [error, warn] = useState(""),
    [offline, status] = useState("Connecting…"),
    [job, update] = useState(""),
    [drag, hover] = useState(false),
    [copy, label] = useState("Copy invite");
  const picker = useRef<HTMLInputElement>(null),
    active = useRef<AbortController | null>(null);
  async function refresh() {
    try {
      const r = await fetch("/api/room", { headers: { authorization } });
      if (!r.ok) {
        status(
          r.status === 403
            ? "Open the full invite link to join."
            : "Room expired",
        );
        return;
      }
      set(await r.json());
      status("");
    } catch {
      status("Host unavailable. Reconnecting…");
    }
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 2500);
    return () => clearInterval(timer);
  }, []);
  async function send(files: File[]) {
    hover(false);
    if (active.current || !files.length) return;
    const controller = new AbortController();
    active.current = controller;
    warn("");
    try {
      for (const f of files) {
        if (controller.signal.aborted) break;
        const show = (n: number) => update(f.name + " · " + n + "%");
        show(0);
        await upload(f, show, controller.signal);
        await refresh();
      }
    } catch (e) {
      warn(
        (e as Error).message +
          " · Remaining files paused. Select them again to retry.",
      );
    } finally {
      active.current = null;
      update("");
    }
  }
  async function remove(id: string) {
    if (!confirm("Remove this file for everyone?")) return;
    try {
      if (
        !(
          await fetch("/api/files/" + id, {
            method: "DELETE",
            headers: { authorization },
          })
        ).ok
      )
        throw Error();
      await refresh();
    } catch {
      warn("Could not remove file. Try again.");
    }
  }
  return (
    <main>
      <header>
        <Radio size={31} />
        DropLAN <small>{offline || "●  Room live"}</small>
      </header>
      {room && (
        <>
          <h1>
            Share files<span>.</span>
          </h1>
          <p>One shared space for devices on your Wi-Fi.</p>
          <section>
            <article>
              <button
                className={"zone " + (drag ? "over" : "")}
                onClick={() => picker.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  hover(true);
                }}
                onDragLeave={() => hover(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  send([...e.dataTransfer.files]);
                }}
                disabled={!!job}
              >
                <CloudUpload size={44} />
                <strong>{job || "Drop your files here"}</strong>
                <b>{job ? "Sending…" : "Choose files"}</b>
              </button>
              <input
                hidden
                type="file"
                multiple
                ref={picker}
                onChange={(e) => {
                  send([...e.target.files!]);
                  e.target.value = "";
                }}
              />
              {job && (
                <button onClick={() => active.current?.abort()}>
                  <X />
                  Cancel transfer
                </button>
              )}
              {error && <p role="alert">{error}</p>}
              <h3>Shared files · {room.files.length}</h3>
              {!room.files.length && (
                <p>Files from any connected device will appear here.</p>
              )}
              {room.files.map((f) => (
                <div className="row" key={f.id}>
                  <File />
                  <div>
                    {f.name}
                    <small>{bytes(f.size)}</small>
                  </div>
                  <a
                    aria-label={"Download " + f.name}
                    href={"/download/" + f.id}
                    download={f.name}
                  >
                    <Download />
                  </a>
                  <button
                    aria-label={"Remove " + f.name}
                    onClick={() => remove(f.id)}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              ))}
            </article>
            <aside>
              <h3>Join this room</h3>
              <img alt="Room invitation" src={room.qr} />
              <p>Scan with another device on the same network.</p>
              <button
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(room.link);
                    label("Copied!");
                    setTimeout(() => label("Copy invite"), 1800);
                  } catch {
                    prompt("Copy this private link", room.link);
                  }
                }}
              >
                <Link2 size={18} />
                {copy}
              </button>
              <hr />
              <div className="row">
                <Timer size={18} />
                Ends at{" "}
                {new Date(room.expires).toLocaleTimeString([], {
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </div>
              <progress max={room.limit} value={room.used} />
              <small>
                {bytes(room.used)} of {bytes(room.limit)} used
              </small>
            </aside>
          </section>
          <footer>
            Trusted Wi-Fi only · Unencrypted HTTP · Anyone with the invite can
            add, download and remove files. Save your files before the room
            closes.
          </footer>
        </>
      )}
    </main>
  );
}
