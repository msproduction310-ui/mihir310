import http from "node:http";
import { createReadStream, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = path.dirname(fileURLToPath(import.meta.url));
const buildDir = path.join(projectDir, "dist");
const port = Number(process.env.PORT || 3000);

const contentTypes: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".gif": "image/gif",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".mp4": "video/mp4",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webm": "video/webm",
  ".webp": "image/webp",
  ".woff2": "font/woff2"
};

function resolveFile(urlPath: string): string | null {
  const relativePath = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  if (relativePath.split(/[\\/]/).some((part) => part.startsWith("."))) return null;

  const absolutePath = path.resolve(buildDir, relativePath);
  const fromBuild = path.relative(buildDir, absolutePath);
  if (fromBuild === ".." || fromBuild.startsWith(`..${path.sep}`) || path.isAbsolute(fromBuild)) return null;

  try {
    const info = statSync(absolutePath);
    if (info.isDirectory()) {
      const indexPath = path.join(absolutePath, "index.html");
      return statSync(indexPath).isFile() ? indexPath : null;
    }
    return info.isFile() ? absolutePath : null;
  } catch {
    return null;
  }
}

function sendFile(response: http.ServerResponse, filePath: string, statusCode = 200, headOnly = false): void {
  const info = statSync(filePath);
  response.writeHead(statusCode, {
    "Cache-Control": "no-cache",
    "Content-Length": info.size,
    "Content-Type": contentTypes[path.extname(filePath).toLowerCase()] || "application/octet-stream",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Content-Type-Options": "nosniff"
  });
  if (headOnly) response.end();
  else createReadStream(filePath).pipe(response);
}

const server = http.createServer((request, response) => {
  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD", "Content-Type": "text/plain; charset=utf-8" });
    response.end("Method not allowed");
    return;
  }

  let urlPath: string;
  try {
    urlPath = decodeURIComponent(new URL(request.url || "/", "http://localhost").pathname);
  } catch {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad request");
    return;
  }

  const redirects: Record<string, string> = {
    "/admin/index.html": "/admin/",
    "/portfolio/": "/portfolio",
    "/portfolio.html": "/portfolio",
    "/index.html": "/"
  };
  if (redirects[urlPath]) {
    response.writeHead(308, { Location: redirects[urlPath] });
    response.end();
    return;
  }

  const headOnly = request.method === "HEAD";
  const filePath = resolveFile(urlPath);
  if (filePath) {
    sendFile(response, filePath, 200, headOnly);
    return;
  }

  if (path.extname(urlPath)) {
    response.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(headOnly ? undefined : "Not found");
    return;
  }

  sendFile(response, path.join(buildDir, "index.html"), 200, headOnly);
});

server.listen(port, "0.0.0.0", () => {
  console.log(`MS Production is running at http://localhost:${port}`);
});
