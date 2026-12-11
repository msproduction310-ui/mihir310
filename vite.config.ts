import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

type PublicSupabaseConfig = { url: string; publishableKey: string; mediaBaseUrl: string };

function publicSupabaseConfig(env: Record<string, string>): PublicSupabaseConfig {
  const candidateUrl = (env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const candidateKey = (env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || "").trim();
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
  let mediaBaseUrl = (env.R2_PUBLIC_URL || "").trim();
  while (mediaBaseUrl.endsWith("/")) mediaBaseUrl = mediaBaseUrl.slice(0, -1);
  return { url, publishableKey: url && !isSecret ? candidateKey : "", mediaBaseUrl };
}

function configResponse(config: PublicSupabaseConfig) {
  const json = JSON.stringify(config).replace(/</g, "\\u003c");
  return (_request: { url?: string }, response: { statusCode: number; setHeader(name: string, value: string): void; end(body?: string): void }, next: () => void) => {
    if ((_request.url || "").split("?")[0] !== "/supabase-config.js") {
      next();
      return;
    }
    response.statusCode = 200;
    response.setHeader("Content-Type", "text/javascript; charset=utf-8");
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("X-Content-Type-Options", "nosniff");
    response.end("window.SUPABASE_CONFIG = " + json + ";");
  };
}

const supabaseConfigPlugin: Plugin = {
  name: "supabase-public-config",
  configureServer(server) {
    const env = loadEnv(server.config.mode, server.config.root, "");
    server.middlewares.use(configResponse(publicSupabaseConfig(env)));
  },
  configurePreviewServer(server) {
    const env = loadEnv(server.config.mode, server.config.root, "");
    server.middlewares.use(configResponse(publicSupabaseConfig(env)));
  }
};

export default defineConfig({
  plugins: [react(), supabaseConfigPlugin],
  server: { proxy: { "/api": { target: "http://127.0.0.1:3000" } } }
});

