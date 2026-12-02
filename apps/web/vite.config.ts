import { copyFileSync } from "node:fs";
import { resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";

/**
 * Static hosting (GitHub Pages) has no SPA rewrites: serving index.html as
 * 404.html lets deep links like /arq/app/witness boot the app.
 */
function spaFallback(): Plugin {
  return {
    name: "arq-spa-fallback",
    apply: "build",
    closeBundle() {
      const out = resolve(__dirname, "dist");
      copyFileSync(resolve(out, "index.html"), resolve(out, "404.html"));
    },
  };
}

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
    // "/arq/" on GitHub Pages (set by CI), "/" everywhere else.
    base: process.env.ARQ_BASE_PATH ?? "/",
    plugins: [react(), spaFallback()],
    server: { port: 5173, proxy },
    preview: { proxy },
    build: {
      target: "es2022",
      rollupOptions: {
        output: {
          // Name stable vendor chunks precisely. The post-quantum libraries are only
          // reached from app routes, so first visits never download them. viem is
          // left to tree-shaking: the landing page needs only its hash helpers.
          manualChunks(id) {
            if (!id.includes("node_modules")) return undefined;
            if (/[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/.test(id)) return "react";
            if (/[\\/](motion|framer-motion|motion-dom|motion-utils)[\\/]/.test(id)) return "motion";
            if (/[\\/](@qorechain|@noble[\\/]post-quantum)[\\/]/.test(id)) return "pq";
            // Hashes and base encodings are needed early (addresses); curves and ciphers
            // only by DKIM verification and sealing, which load on demand.
            if (/[\\/](@noble[\\/]hashes|@scure)[\\/]/.test(id)) return "hashes";
            if (/[\\/]@noble[\\/](curves|ciphers)[\\/]/.test(id)) return "curves";
            return undefined;
          },
        },
      },
    },
  };
});
