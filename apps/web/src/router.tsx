import { createBrowserRouter } from "react-router-dom";
import { RootLayout } from "./layouts/RootLayout";
import { SiteLayout } from "./layouts/SiteLayout";
import { LandingPage } from "./routes/LandingPage";
import { NotFoundPage } from "./routes/NotFoundPage";

/**
 * The landing page ships in the entry chunk. Everything else loads on demand:
 * the app (wallet, vault, QoreSeal, QoreSign) and the public checker never
 * slow down a first visit.
 */
export const router = createBrowserRouter(
  [
    {
      element: <RootLayout />,
      children: [
        {
          element: <SiteLayout />,
          children: [
            { index: true, element: <LandingPage /> },
            { path: "verify", lazy: async () => ({ Component: (await import("./routes/VerifyPage")).VerifyPage }) },
            { path: "*", element: <NotFoundPage /> },
          ],
        },
        {
          path: "/app",
          lazy: async () => ({ Component: (await import("./layouts/AppLayout")).AppLayout }),
          children: [
            { index: true, lazy: async () => ({ Component: (await import("./routes/app/VaultPage")).VaultPage }) },
            { path: "witness", lazy: async () => ({ Component: (await import("./routes/app/WitnessPage")).WitnessPage }) },
            { path: "r/:commitment", lazy: async () => ({ Component: (await import("./routes/app/RecordPage")).RecordPage }) },
            { path: "open", lazy: async () => ({ Component: (await import("./routes/app/OpenPage")).OpenPage }) },
            { path: "settings", lazy: async () => ({ Component: (await import("./routes/app/SettingsPage")).SettingsPage }) },
            { path: "*", element: <NotFoundPage /> },
          ],
        },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" },
);
