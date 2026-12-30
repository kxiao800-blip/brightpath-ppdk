import type { Metadata, Viewport } from "next";
import OfflineSync from "./components/OfflineSync";
import ServiceWorkerRegister from "./components/ServiceWorkerRegister";
import "@fontsource-variable/lexend";
import "./globals.css";

export const metadata: Metadata = {
  title: "BrightPath PPDK",
  description:
    "Accessible digital learning platform for special needs children at PPDK USM",
  manifest: "/manifest.webmanifest",
  applicationName: "BrightPath PPDK",
  icons: { icon: "/icons/icon.svg", apple: "/icons/icon-maskable-512.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f6b80",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="antialiased">
        <ServiceWorkerRegister />
        <OfflineSync />
        {children}
      </body>
    </html>
  );
}
