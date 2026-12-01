import "@fontsource/ibm-plex-sans/400.css";
import "@fontsource/ibm-plex-sans/500.css";
import "@fontsource/ibm-plex-sans/600.css";
import "@fontsource/ibm-plex-mono/400.css";
import "@fontsource-variable/newsreader";
import "./styles/tokens.css";
import "./styles/base.css";

import React from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "react-router-dom";
import { router } from "./router";
import { ToastProvider } from "./ui";

async function boot() {
  // Development-only QoreX stand-in (src/dev/devWallet.ts). The import is
  // statically unreachable in production builds and is removed by Vite.
  const devMnemonic = import.meta.env.VITE_DEV_WALLET_MNEMONIC as string | undefined;
  if (import.meta.env.DEV && devMnemonic) {
    await (await import("./dev/devWallet")).installDevWallet(devMnemonic);
  }

  const container = document.getElementById("root");
  if (!container) throw new Error("Root element #root not found");
  createRoot(container).render(
    <React.StrictMode>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </React.StrictMode>,
  );
}

void boot();
