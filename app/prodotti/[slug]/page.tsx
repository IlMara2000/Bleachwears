import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { SITE_URL, absoluteUrl } from "@/lib/seo";
import { fallbackProducts, money } from "@/lib/shop/catalog";
import { productPath, productSlug, productStructuredData } from "@/lib/shop/structured-data";
import { Icon } from "@/app/ui/Icon";

type Params = { slug: string };

/**
 * La scheda di un capo, con un URL suo.
 *
 * Prima esisteva solo la home: il catalogo era dichiarato, ma nessuna pagina
 * poteva mostrare prezzo e disponibilità nei risultati, perché i dati
 * strutturati non avevano un posto dove puntare. Il prezzo viene dal catalogo
 * che il checkout usa per fatturare — mai da un valore scritto qui.
 *
 * La pagina è un documento statico, ma usa gli stessi pezzi del negozio:
 * barra in vetro, scheda del pezzo (stesse classi di ProductSheet) e piè di
 * pagina, così chi arriva da un motore di ricerca trova lo stesso sito.
 * Le taglie e il carrello restano nel negozio: qui il pulsante porta là.
 */
function findProduct(slug: string) {
  return fallbackProducts.find((product) => productSlug(product) === slug) ?? null;
}

export function generateStaticParams(): Params[] {
  return fallbackProducts.map((product) => ({ slug: productSlug(product) }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const product = findProduct(slug);
  if (!product) return {};

  const title = `${product.name} — ${product.kind} | BLEACHWEAR`;
  const description = `${product.name}, ${product.kind.toLowerCase()} dipinta a mano. ${product.technique ?? ""} ${product.status}. ${money(product.price)}, spedizione dall'Italia.`.trim();

  return {
    title,
    description,
    alternates: { canonical: `${SITE_URL}${productPath(product)}` },
    openGraph: {
      title,
      description,
      url: `${SITE_URL}${productPath(product)}`,
      ...(product.image ? { images: [absoluteUrl(product.image)] } : {}),
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const product = findProduct(slug);

  if (!product) notFound();

  const position = fallbackProducts.findIndex((item) => item.id === product.id) + 1;
  const scarce = /limitata|1 disponibile/i.test(product.status);
  /* `<` escapato: un nome non deve poter chiudere il tag che lo dichiara. */
  const jsonLd = JSON.stringify(productStructuredData(product)).replace(/</g, "\\u003c");

  return (
    <div className="site-root">
      <div className="page-layer">
        <header className="topbar">
          <Link href="/" className="brand-button" aria-label="BLEACHWEAR, vai alla home">
            <span className="brand-sigil" aria-hidden="true">B<i /></span>
            <span>BLEACHWEAR</span>
          </Link>

          <nav className="primary-nav" aria-label="Navigazione principale">
            <Link href="/#shop" className="is-current" aria-current="page">Drop</Link>
            <Link href="/#lab">Custom Lab</Link>
          </nav>

          <Link href="/#shop" className="bag-button">Negozio</Link>
        </header>

        <nav className="mobile-dock" aria-label="Navigazione mobile">
          <Link href="/">
            <span aria-hidden="true"><Icon name="home" size={18} /></span>
            Home
          </Link>
          <Link href="/#shop" className="is-current" aria-current="page">
            <span aria-hidden="true"><Icon name="grid" size={18} /></span>
            Drop
          </Link>
          <Link href="/#lab">
            <span aria-hidden="true"><Icon name="plus" size={18} /></span>
            Lab
          </Link>
          <Link href="/bwslab">Pressa</Link>
        </nav>

        <main id="main-content" className="site-main product-page">
          <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />

          <div className="screen">
            <article className="product-sheet" aria-labelledby="product-title">
              <div
                className="sheet-photo"
                style={{ "--product-color": product.color, "--product-reaction": product.reaction } as CSSProperties}
              >
                {product.image ? (
                  <Image
                    src={product.image}
                    alt={`${product.name}, ${product.kind}`}
                    fill
                    sizes="(max-width: 1080px) 92vw, 46vw"
                    priority
                  />
                ) : (
                  <span className="sheet-photo-plate" aria-hidden="true" />
                )}
                <span className="piece-index" aria-hidden="true">{String(position).padStart(2, "0")}</span>
                <span className="craft-pill">Fatto a mano</span>
              </div>

              <div className="sheet-copy">
                <span className="section-kicker">BLEACHWEAR · Scheda pezzo · Drop 01 / 2026</span>
                <div className="sheet-title-row">
                  <h1 id="product-title">{product.name}</h1>
                  <span className="sheet-price">{money(product.price)}</span>
                </div>
                <p className="sheet-lead">
                  {product.kind} dipinto a mano con acrilico. Parte da un disegno e finisce diverso da ogni altro:
                  nessuna stampa, nessun reprint, nessuna copia identica.
                </p>

                <dl className="sheet-specs">
                  <div><dt>Codice</dt><dd>{product.id}</dd></div>
                  <div><dt>Tecnica</dt><dd>{product.technique ?? "Acrilico a mano"}</dd></div>
                  <div><dt>Lavorazione</dt><dd>7–14 giorni</dd></div>
                  <div><dt>Disponibilità</dt><dd className={scarce ? "is-scarce" : undefined}>{product.status}</dd></div>
                </dl>

                <Link href="/#shop" className="sheet-cta">
                  <span>Scegli la taglia nel negozio</span>
                  <span className="card-action-arrow" aria-hidden="true"><Icon name="arrowRight" size={18} /></span>
                </Link>
                <Link href="/bwslab" className="product-page-press">
                  Vedilo nella pressa <Icon name="arrowRight" size={14} />
                </Link>

                <div className="sheet-foot">
                  <span className="ticket-bars" aria-hidden="true">
                    {Array.from({ length: 28 }).map((_, index) => <span key={index} />)}
                  </span>
                  <p>Spedizione tracciata · Reso entro 14 giorni sui capi non personalizzati</p>
                </div>
              </div>
            </article>
          </div>
        </main>

        <footer className="footer-card">
          <div>
            <span className="brand-sigil" aria-hidden="true">B<i /></span>
            <strong>BLEACHWEAR</strong>
          </div>
          <p>Coloriamo togliendo colore. Ogni capo passa dalle nostre mani e diventa irripetibile.</p>
          <div>
            <span>Fatto a mano in Italia · © 2026</span>
            <a href="#main-content">Torna su ↑</a>
          </div>
          <nav className="footer-legal" aria-label="Informazioni legali">
            <Link href="/legale/termini">Termini di vendita</Link>
            <Link href="/legale/spedizioni-e-resi">Spedizioni e resi</Link>
            <Link href="/legale/privacy">Privacy</Link>
          </nav>
          <div className="footer-wordmark" aria-hidden="true">BLEACHWEAR</div>
        </footer>
      </div>
    </div>
  );
}
