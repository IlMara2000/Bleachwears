/**
 * L'origine pubblica del sito, in un posto solo: metadataBase, sitemap, robots e
 * dati strutturati devono dichiarare la stessa cosa, altrimenti Google legge due
 * siti diversi.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://bleachwears.vercel.app").replace(/\/+$/, "");

/** Nei dati strutturati le immagini vanno assolute: un percorso relativo si perde. */
export function absoluteUrl(path: string): string {
  return new URL(path.replace(/^\/+/, ""), `${SITE_URL}/`).toString();
}

import type { Metadata } from "next";

/*
 * Next fonde i metadata campo per campo, ma non in profondità: una pagina che
 * dichiara solo `title` e `description` eredita l'intero `openGraph` della home,
 * quindi condivide titolo, descrizione e url della home. Questo helper li
 * riallinea alla pagina, riusando la card social unica del sito.
 */
export function socialMetadata({
  title,
  description,
  path,
}: {
  title: string;
  description: string;
  path: string;
}): Pick<Metadata, "openGraph" | "twitter"> {
  return {
    openGraph: {
      title,
      description,
      url: path,
      type: "website",
      locale: "it_IT",
      siteName: "BLEACHWEAR",
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ["/opengraph-image"],
    },
  };
}
