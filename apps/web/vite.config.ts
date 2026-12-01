import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

// The public endpoints are CORS-open since 28 Nov 2026, so the app calls them
// directly. The /lcd proxy is kept for pointing at a local node
// (set VITE_QORE_REST_URL=/lcd and QORE_REST_PROXY_TARGET=http://localhost:1317).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, ".", "");
  const target = env.QORE_REST_PROXY_TARGET || "http://localhost:1317";
  const proxy = {
    "/lcd": { target, changeOrigin: true, rewrite: (p: string) => p.replace(/^\/lcd/, "") },
  };
  return {
    plugins: [react()],
    server: { port: 5173, proxy },
    preview: { proxy },
  };
});
