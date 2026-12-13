const files = new Map();
const MARKER = "/sd-download/";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("message", (event) => {
  const m = event.data || {};
  if (m.type === "put") {
    files.set(m.id, { file: m.file, name: m.name });
    if (event.ports[0]) event.ports[0].postMessage(true);
  } else if (m.type === "release") {
    files.delete(m.id);
  }
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  const i = url.pathname.indexOf(MARKER);
  if (i === -1) return;
  event.respondWith(serve(url, decodeURIComponent(url.pathname.slice(i + MARKER.length))));
});

async function serve(url, id) {
  let entry = files.get(id);
  let name = url.searchParams.get("name") || (entry && entry.name) || "download";
  let file = entry && entry.file;
  if (!file) {
    try {
      const root = await navigator.storage.getDirectory();
      const fh = await root.getFileHandle(url.searchParams.get("file") || "");
      file = await fh.getFile();
    } catch (err) {
      return new Response("not found", { status: 404 });
    }
  }
  const ascii = name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(file.stream(), {
    status: 200,
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(file.size),
      "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(name).replace(/['()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase())}`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}
