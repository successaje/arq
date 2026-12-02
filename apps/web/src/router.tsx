import { createBrowserRouter } from "react-router-dom";
import { AppLayout } from "./layouts/AppLayout";
import { SiteLayout } from "./layouts/SiteLayout";
import { OpenPage } from "./routes/app/OpenPage";
import { RecordPage } from "./routes/app/RecordPage";
import { SettingsPage } from "./routes/app/SettingsPage";
import { VaultPage } from "./routes/app/VaultPage";
import { WitnessPage } from "./routes/app/WitnessPage";
import { LandingPage } from "./routes/LandingPage";
import { NotFoundPage } from "./routes/NotFoundPage";
import { VerifyPage } from "./routes/VerifyPage";

export const router = createBrowserRouter(
  [
    {
      element: <SiteLayout />,
      children: [
        { index: true, element: <LandingPage /> },
        { path: "verify", element: <VerifyPage /> },
        { path: "*", element: <NotFoundPage /> },
      ],
    },
    {
      path: "/app",
      element: <AppLayout />,
      children: [
        { index: true, element: <VaultPage /> },
        { path: "witness", element: <WitnessPage /> },
        { path: "r/:commitment", element: <RecordPage /> },
        { path: "open", element: <OpenPage /> },
        { path: "settings", element: <SettingsPage /> },
        { path: "*", element: <NotFoundPage /> },
      ],
    },
  ],
  { basename: import.meta.env.BASE_URL.replace(/\/$/, "") || "/" },
);
