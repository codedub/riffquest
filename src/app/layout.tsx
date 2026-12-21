import type { Metadata, Viewport } from "next";
import "./globals.css";
import { StageBackground } from "@/components/StageBackground";
import { AppEffects } from "@/components/AppEffects";
import { MainNav } from "@/components/MainNav";

export const metadata: Metadata = {
  title: "RiffQuest",
  description: "Learn guitar by playing your real guitar. RiffQuest listens, scores and levels you up.",
  applicationName: "RiffQuest",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "RiffQuest", statusBarStyle: "black-translucent" },
  icons: {
    icon: [{ url: "/icons/icon.svg", type: "image/svg+xml" }, { url: "/icons/icon-192.png", sizes: "192x192" }],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
  },
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#0A1024",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="antialiased">
        <StageBackground />
        <AppEffects>
          <MainNav />
          {children}
        </AppEffects>
      </body>
    </html>
  );
}
