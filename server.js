import http from "node:http";
import dotenv from "dotenv";
import { DeleteObjectsCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { Transform } from "node:stream";
import { createReadStream, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectDir = path.dirname(fileURLToPath(import.meta.url));
const buildDir = path.join(projectDir, "dist");
dotenv.config({ path: path.join(projectDir, ".env") });
const port = Number(process.env.PORT || 3000);
const contentTypes = {
  ".css": "text/css; charset=utf-8", ".gif": "image/gif", ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon", ".jpeg": "image/jpeg", ".jpg": "image/jpeg", ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8", ".mp4": "video/mp4", ".png": "image/png", ".svg": "image/svg+xml",
  ".webm": "video/webm", ".webp": "image/webp", ".woff2": "font/woff2"
};

function publicSupabaseConfig() {
  let candidateUrl = String(process.env.SUPABASE_URL || "").trim();
  while (candidateUrl.endsWith("/")) candidateUrl = candidateUrl.slice(0, -1);
  const candidateKey = String(process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  let url = "";
  try {
    const parsed = new URL(candidateUrl);
    if (parsed.protocol === "https:" || (parsed.protocol === "http:" && ["localhost", "127.0.0.1"].includes(parsed.hostname))) url = candidateUrl;
  } catch {}

  let isSecret = /^sb_secret_/i.test(candidateKey);
  const parts = candidateKey.split(".");
  if (!isSecret && parts.length === 3) {
    try {
      const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
      isSecret = payload.role === "service_role";
    } catch {}
  }
  let mediaBaseUrl = String(process.env.R2_PUBLIC_URL || "").trim();
  while (mediaBaseUrl.endsWith("/")) mediaBaseUrl = mediaBaseUrl.slice(0, -1);
  return { url, publishableKey: url && !isSecret ? candidateKey : "", mediaBaseUrl };
}

// Cloudflare R2's single-PUT upload limit is 5 GiB.
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024 * 1024;
const ALLOWED_UPLOAD_TYPES = new Set(["video/mp4", "video/quicktime", "video/webm", "image/jpeg", "image/png", "image/webp"]);
let r2Client = null;
let r2ClientConfig = "";

function sendJson(response, statusCode, body) {
  const json = JSON.stringify(body);
  response.writeHead(statusCode, {
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(json),
    "Content-Type": "application/json; charset=utf-8",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(json);
}

function r2Configuration() {
  const accountId = String(process.env.R2_ACCOUNT_ID || "").trim();
  const accessKeyId = String(process.env.R2_ACCESS_KEY_ID || "").trim();
  const secretAccessKey = String(process.env.R2_SECRET_ACCESS_KEY || "").trim();
  const bucket = String(process.env.R2_BUCKET_NAME || "").trim();
  const publicUrl = String(process.env.R2_PUBLIC_URL || "").trim().replace(/\/+$/, "");
  if (!accountId || !accessKeyId || !secretAccessKey || !bucket || !publicUrl) return null;
  return { accountId, accessKeyId, secretAccessKey, bucket, publicUrl };
}

function getR2Client(config) {
  const cacheKey = [config.accountId, config.accessKeyId, config.secretAccessKey].join(":");
  if (!r2Client || cacheKey !== r2ClientConfig) {
    if (r2Client) r2Client.destroy();
    r2Client = new S3Client({
      region: "auto",
      endpoint: "https://" + config.accountId + ".r2.cloudflarestorage.com",
      credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey }
    });
    r2ClientConfig = cacheKey;
  }
  return r2Client;
}

function logR2Error(context, error, details = {}) {
  const metadata = error && error.$metadata ? error.$metadata : {};
  console.error(context, JSON.stringify({
    name: error && error.name ? error.name : "unknown",
    code: error && (error.Code || error.code) ? (error.Code || error.code) : undefined,
    status: metadata.httpStatusCode,
    requestId: metadata.requestId,
    ...details
  }));
}

function isR2ObjectKey(value) {
  const parts = String(value || "").split("/");
  return parts.length === 3 && parts[0] === "r2" && ["videos", "images", "posters", "tones"].includes(parts[1]) &&
    /^[A-Za-z0-9][A-Za-z0-9._-]{0,180}$/.test(parts[2]) && !parts[2].includes("..");
}

async function verifySupabaseAdmin(request) {
  const authorization = String(request.headers.authorization || "");
  const token = authorization.match(/^Bearer\s+(.+)$/i);
  if (!token) return { status: 401, message: "Sign in as an admin to upload media." };
  const config = publicSupabaseConfig();
  if (!config.url || !config.publishableKey) return { status: 503, message: "Supabase is not configured on the server." };
  const result = await fetch(config.url + "/rest/v1/rpc/ms_is_admin", {
    method: "POST",
    headers: {
      apikey: config.publishableKey,
      Authorization: "Bearer " + token[1],
      "Content-Type": "application/json"
    },
    body: "{}",
    signal: AbortSignal.timeout(7000)
  });
  if (result.status === 401 || result.status === 403) return { status: 401, message: "Your admin session has expired. Sign in again." };
  if (result.status === 404) return { status: 503, message: "The Supabase schema is not installed. Run supabase/setup.sql first." };
  if (!result.ok) return { status: 502, message: "Supabase could not verify your admin account." };
  if (await result.json() !== true) return { status: 403, message: "This account is not authorized to manage uploads." };
  return null;
}

function readJson(request, maxBytes = 32768) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let settled = false;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        if (!settled) { settled = true; reject(Object.assign(new Error("Request is too large."), { statusCode: 413 })); }
        request.resume();
        return;
      }
      if (!settled) chunks.push(chunk);
    });
    request.on("end", () => {
      if (settled) return;
      try { resolve(JSON.parse(Buffer.concat(chunks).toString("utf8"))); }
      catch { reject(Object.assign(new Error("Invalid JSON request."), { statusCode: 400 })); }
    });
    request.on("error", (error) => { if (!settled) reject(error); });
  });
}

async function handleR2Upload(request, response, key) {
  const contentType = String(request.headers["content-type"] || "").split(";")[0].trim().toLowerCase();
  const size = Number(request.headers["content-length"]);
  if (!isR2ObjectKey(key)) { request.resume(); sendJson(response, 400, { message: "Invalid object path." }); return; }
  if (!ALLOWED_UPLOAD_TYPES.has(contentType)) { request.resume(); sendJson(response, 415, { message: "That media type is not allowed." }); return; }
  if (!Number.isSafeInteger(size) || size < 1) { request.resume(); sendJson(response, 411, { message: "A valid upload size is required." }); return; }
  if (size > MAX_UPLOAD_BYTES) { request.resume(); sendJson(response, 413, { message: "This file exceeds Cloudflare R2's 5 GiB single-upload limit." }); return; }

  const authorizationError = await verifySupabaseAdmin(request);
  if (authorizationError) { request.resume(); sendJson(response, authorizationError.status, { message: authorizationError.message }); return; }
  const config = r2Configuration();
  if (!config) { request.resume(); sendJson(response, 503, { message: "Cloudflare R2 is not configured in the server .env file." }); return; }

  let received = 0;
  const limiter = new Transform({
    transform(chunk, _encoding, callback) {
      received += chunk.length;
      if (received > MAX_UPLOAD_BYTES || received > size) callback(Object.assign(new Error("Upload exceeds the allowed size."), { statusCode: 413 }));
      else callback(null, chunk);
    },
    flush(callback) {
      if (received !== size) callback(Object.assign(new Error("Upload size did not match its Content-Length."), { statusCode: 400 }));
      else callback();
    }
  });
  request.pipe(limiter);
  try {
    await getR2Client(config).send(new PutObjectCommand({
      Bucket: config.bucket,
      Key: key,
      Body: limiter,
      ContentLength: size,
      ContentType: contentType,
      CacheControl: "public, max-age=31536000, immutable"
    }));
    sendJson(response, 201, { key });
  } catch (error) {
    logR2Error("R2 upload failed:", error, { receivedBytes: received, expectedBytes: size });
    if (!response.headersSent) {
      const rawCode = error && (error.Code || error.code || error.name);
      const safeCode = typeof rawCode === "string" && /^[A-Za-z0-9_.-]{1,60}$/.test(rawCode) ? rawCode : "UnknownError";
      const upstreamStatus = error && error.$metadata && error.$metadata.httpStatusCode;
      const detail = upstreamStatus ? ` (${safeCode}, HTTP ${upstreamStatus})` : ` (${safeCode})`;
      sendJson(response, error.statusCode || 502, {
        message: error.statusCode ? error.message : `Cloudflare R2 could not store this file${detail}.`
      });
    }
  }
}

async function handleR2Delete(request, response) {
  const authorizationError = await verifySupabaseAdmin(request);
  if (authorizationError) { request.resume(); sendJson(response, authorizationError.status, { message: authorizationError.message }); return; }
  const config = r2Configuration();
  if (!config) { request.resume(); sendJson(response, 503, { message: "Cloudflare R2 is not configured in the server .env file." }); return; }
  let body;
  try { body = await readJson(request); }
  catch (error) { sendJson(response, error.statusCode || 400, { message: error.message }); return; }
  const keys = body && body.paths;
  if (!Array.isArray(keys) || keys.length > 100 || keys.some((key) => !isR2ObjectKey(key))) {
    sendJson(response, 400, { message: "Invalid object paths." });
    return;
  }
  if (!keys.length) { sendJson(response, 200, { deleted: 0 }); return; }
  try {
    const result = await getR2Client(config).send(new DeleteObjectsCommand({
      Bucket: config.bucket,
      Delete: { Objects: keys.map((Key) => ({ Key })), Quiet: true }
    }));
    if (result.Errors && result.Errors.length) throw new Error("R2 rejected one or more deletes.");
    sendJson(response, 200, { deleted: keys.length });
  } catch (error) {
    console.error("R2 delete failed:", error && error.name ? error.name : "unknown error");
    sendJson(response, 502, { message: "Cloudflare R2 could not remove one or more files." });
  }
}

function resolveFile(urlPath) {
  const relativePath = urlPath === "/" ? "index.html" : urlPath.split("/").filter(Boolean).join(path.sep);
  if (relativePath.split(path.sep).some((part) => part.startsWith("."))) return null;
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

function sendFile(response, filePath, statusCode = 200, headOnly = false) {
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
  if (!["GET", "HEAD", "POST", "DELETE"].includes(request.method)) {
    response.writeHead(405, { Allow: "GET, HEAD, POST, DELETE", "Content-Type": "text/plain; charset=utf-8" });
    response.end("Method not allowed");
    return;
  }
  let urlPath;
  try {
    urlPath = decodeURIComponent(new URL(request.url || "/", "http://localhost").pathname);
  } catch {
    response.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
    response.end("Bad request");
    return;
  }
  if (request.method === "POST" && urlPath.startsWith("/api/r2/objects/")) {
    void handleR2Upload(request, response, urlPath.slice("/api/r2/objects/".length)).catch((error) => {
      logR2Error("R2 upload request failed:", error);
      if (!response.headersSent) sendJson(response, 502, { message: "The upload could not be completed." });
    });
    return;
  }
  if (request.method === "DELETE" && urlPath === "/api/r2/objects") {
    void handleR2Delete(request, response).catch((error) => {
      console.error("R2 delete request failed:", error && error.name ? error.name : "unknown error");
      if (!response.headersSent) sendJson(response, 502, { message: "The files could not be removed." });
    });
    return;
  }
  if (request.method === "POST" || request.method === "DELETE") {
    response.writeHead(405, { Allow: "GET, HEAD, POST, DELETE", "Content-Type": "text/plain; charset=utf-8" });
    response.end("Method not allowed");
    return;
  }
  if (urlPath === "/supabase-config.js") {
    const config = JSON.stringify(publicSupabaseConfig()).replace(/</g, "\\u003c");
    response.writeHead(200, {
      "Cache-Control": "no-store",
      "Content-Type": "text/javascript; charset=utf-8",
      "X-Content-Type-Options": "nosniff"
    });
    response.end("window.SUPABASE_CONFIG = " + config + ";");
    return;
  }
  const redirects = { "/admin/index.html": "/admin/", "/portfolio/": "/portfolio", "/portfolio.html": "/portfolio", "/index.html": "/" };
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

// Large R2 uploads can take longer than Node's default five-minute request deadline.
server.requestTimeout = 0;

server.listen(port, "0.0.0.0", () => {
  console.log(`MS Production is running at http://localhost:${port}`);
});
