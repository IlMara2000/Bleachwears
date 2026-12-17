import type { Metadata, Viewport } from "next";
import { Archivo, Big_Shoulders } from "next/font/google";
import "./globals.css";
/* BLEACHWEAR premium: strato finale, nero candeggio e osso su tutto il sito. */
import "./effects.css";
import { SITE_URL } from "@/lib/seo";

const displayFont = Big_Shoulders({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-display-loaded",
  display: "swap",
  fallback: ["Arial Narrow", "Impact", "sans-serif"],
});

const bodyFont = Archivo({
  subsets: ["latin"],
  weight: "variable",
  variable: "--font-body-loaded",
  display: "swap",
  fallback: ["Helvetica Neue", "Helvetica", "Arial", "sans-serif"],
});

const title = "BLEACHWEAR — Custom streetwear";
const description =
  "BLEACHWEAR: drop artigianali e capi personalizzati con candeggina. Scegli una base, un segno e crea il tuo pezzo nel Custom Lab.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title,
  description,
  applicationName: "BLEACHWEAR",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.png", type: "image/png", sizes: "64x64" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-touch-icon.png", type: "image/png", sizes: "180x180" }],
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "BLEACHWEAR",
  },
  openGraph: {
    title,
    description,
    type: "website",
    locale: "it_IT",
    siteName: "BLEACHWEAR",
    url: "/",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "BLEACHWEAR — Custom streetwear" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/opengraph-image"],
  },
  other: {
    "mobile-web-app-capable": "yes",
  },
};

export const viewport: Viewport = {
  themeColor: "#090909",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="it" className={`${displayFont.variable} ${bodyFont.variable}`}>
      <body>{children}</body>
    </html>
  );
}
