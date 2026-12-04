import type { Metadata, Viewport } from "next";
import { Fraunces } from "next/font/google";
import { Inter } from "next/font/google";
import "./globals.css";
/* Clay + glass: strato successivo, così può alzare i componenti senza riscriverli. */
import "./effects.css";
import { SITE_URL } from "@/lib/seo";

const displayFont = Fraunces({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-display-loaded",
  display: "swap",
  fallback: ["Georgia", "serif"],
});

const textFont = Inter({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-sans-loaded",
  display: "swap",
  fallback: ["system-ui", "-apple-system", "sans-serif"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Bleachwears — Custom streetwear",
  description:
    "Drop artigianali e capi personalizzati con candeggina. Scegli una base, un segno e crea il tuo pezzo nel Custom Lab.",
  applicationName: "Bleachwears",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "64x64" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Bleachwears",
  },
  openGraph: {
    title: "Bleachwears — Custom streetwear",
    description:
      "Drop artigianali e capi personalizzati con candeggina. Scegli una base, un segno e crea il tuo pezzo nel Custom Lab.",
    type: "website",
    locale: "it_IT",
    siteName: "Bleachwears",
    url: "/",
    images: [{ url: "/og.png", width: 1200, height: 630, alt: "Bleachwears — Custom streetwear" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Bleachwears — Custom streetwear",
    description: "Drop artigianali e capi personalizzati con candeggina. Scegli una base, un segno e crea il tuo pezzo nel Custom Lab.",
    images: ["/og.png"],
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#171a1c",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it" className={displayFont.variable}>
      <body className={textFont.variable}>{children}</body>
    </html>
  );
}