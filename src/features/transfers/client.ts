export type Room = {
  link: string;
  qr: string;
  files: { id: string; name: string; size: number }[];
  expires: number;
  limit: number;
  used: number;
};
export const authorization = "Bearer " + location.hash.slice(1);
export const bytes = (n: number) => {
  const scale = Math.min(
    3,
    Math.floor(Math.log(Math.max(n, 1)) / Math.log(1024)),
  );
  return (
    (n / 1024 ** scale).toFixed(scale ? 1 : 0) +
    " " +
    ["B", "KB", "MB", "GB"][scale]
  );
};
export function upload(
  file: File,
  progress: (n: number) => void,
  signal: AbortSignal,
) {
  return new Promise<void>((resolve, reject) => {
    const req = new XMLHttpRequest();
    req.open("POST", "/api/files");
    req.setRequestHeader("Authorization", authorization);
    req.setRequestHeader("X-Name", encodeURIComponent(file.name));
    req.setRequestHeader("Content-Type", "application/octet-stream");
    req.upload.onprogress = (e) =>
      progress(Math.round((e.loaded / Math.max(1, file.size)) * 100));
    req.onload = () =>
      req.status === 200
        ? resolve()
        : reject(
            new Error(
              req.status === 413
                ? "Room limit reached"
                : req.status === 429
                  ? "Room busy. Try again."
                  : "Upload rejected",
            ),
          );
    req.onerror = () => reject(new Error("Connection interrupted"));
    req.onabort = () => reject(new Error("Upload canceled"));
    signal.addEventListener("abort", () => req.abort(), { once: true });
    req.send(file);
  });
}
