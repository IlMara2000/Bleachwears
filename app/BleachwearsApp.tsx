"use client";

import Image from "next/image";
import type { ChangeEvent, CSSProperties, FormEvent } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import type { ProductRow } from "@/lib/supabase/database.types";
import {
  fallbackProducts,
  purchasableProducts,
  money,
  type ClothingSize,
  type GarmentType,
  type Placement,
  type PrintScale,
  type Product,
  type ProductCategory,
} from "@/lib/shop/catalog";
import { CheckoutView, type CheckoutItem } from "./CheckoutView";
import { ProductSheet } from "./ProductSheet";
import { Icon } from "./ui/Icon";

type View = "links" | "shop" | "lab" | "checkout";
type CatalogSource = "local" | "live";

type CartItem = CheckoutItem & { id: string };
type NewCartItem = Omit<CartItem, "id">;

const garmentColors = [
  { id: "black", name: "Nero carbone", hex: "#171717" },
  { id: "burgundy", name: "Bordeaux", hex: "#531f2a" },
  { id: "navy", name: "Blu notte", hex: "#17243f" },
  { id: "forest", name: "Verde bosco", hex: "#213529" },
  { id: "cocoa", name: "Cacao", hex: "#3b261e" },
];

const reactionMap = {
  black: [
    { id: "rust", name: "Ruggine", hex: "#d47e47" },
    { id: "bone", name: "Osso", hex: "#e8d4ab" },
  ],
  burgundy: [
    { id: "peach", name: "Pesca", hex: "#efa17d" },
    { id: "rose", name: "Rosa polvere", hex: "#d8878c" },
  ],
  navy: [
    { id: "gold", name: "Oro morbido", hex: "#d0a35d" },
    { id: "ice", name: "Ghiaccio", hex: "#bac5c0" },
  ],
  forest: [
    { id: "sun", name: "Sabbia chiara", hex: "#d5b169" },
    { id: "moss", name: "Muschio", hex: "#a9a56c" },
  ],
  cocoa: [
    { id: "sand", name: "Sabbia", hex: "#c79b71" },
    { id: "amber", name: "Ambra", hex: "#d2753c" },
  ],
} as const;

const designs = [
  { id: "patchwork", name: "Modulo 01", note: "Tasselli morbidi", symbol: "▦" },
  { id: "ribbon", name: "Nastro 02", note: "Percorso continuo", symbol: "⌁" },
  { id: "index", name: "Indice 03", note: "Segmenti liberi", symbol: "╱" },
  { id: "frame", name: "Finestra 04", note: "Campo aperto", symbol: "▰" },
] as const;

const navItems: { id: View; label: string; short: string }[] = [
  { id: "links", label: "Home", short: "Home" },
  { id: "shop", label: "Drop", short: "Drop" },
  { id: "lab", label: "Custom Lab", short: "Lab" },
];

const INSTAGRAM_PROFILE = "https://www.instagram.com/bleach_wears/";
const TIKTOK_PROFILE = "https://www.tiktok.com/@bleach_wears";

const instagramPosts = [
  {
    kind: "Post",
    date: "Lug 2026",
    title: "Felpa motocicletta",
    caption: "Harley Evo 1340: motore, telaio e strada dipinti a mano su felpa nera.",
    image: "/feed/moto.jpg",
    url: "https://www.instagram.com/bleach_wears/p/Daih1UgjMPw/",
  },
  {
    kind: "Post",
    date: "Set 2026",
    title: "Maglietta ragno",
    caption: "Ragno bianco su ragnatela rossa: acrilico a mano su cotone nero.",
    image: "/feed/spiderman.jpg",
    url: "https://www.instagram.com/bleach_wears/p/DdYUsEQDI0E/",
  },
  {
    kind: "Post",
    date: "Set 2026",
    title: "Maglietta serpenti",
    caption: "Due serpenti intrecciati tra fiori rossi: pennellata dopo pennellata.",
    image: "/feed/drago-tee.jpg",
    url: "https://www.instagram.com/bleach_wears/p/Dd1o1ZSjOXK/",
  },
  {
    kind: "Post",
    date: "Ott 2026",
    title: "Felpa drago",
    caption: "Draghi grigi su felpa blu notte: lo stesso tema, ogni volta un altro capo.",
    image: "/feed/drago-hoodie.jpg",
    url: "https://www.instagram.com/bleach_wears/p/DeYkRbJjH9i/",
  },
  {
    kind: "Post",
    date: "Ott 2025",
    title: "Maglietta Circus",
    caption: "Tendone, elefante e lettering: acrilico su cotone nero.",
    image: "/feed/santeria.jpg",
    url: "https://www.instagram.com/bleach_wears/p/DPbv5fwjPvo/",
  },
];

const instagramReels = [
  {
    code: "De94I9YBFPi",
    kind: "Reel",
    date: "Ott 2026",
    title: "Ali e pugnale",
    caption: "Ali e pugnale sul retro di una felpa: l’ultimo video uscito.",
    image: "/feed/reel-aquila.jpg",
  },
  {
    code: "DRz4LmWDK2J",
    kind: "Reel",
    date: "Dic 2025",
    title: "Dal set di dicembre",
    caption: "Il video uscito insieme al post del 3 dicembre 2025.",
    image: "/reels/reel-dicembre-poster.jpg",
    video: "/reels/reel-dicembre.mp4",
  },
];

const CART_HISTORY_KEY = "bleachwearsCart";


function readableName(name: string) {
  if (name !== name.toUpperCase()) return name;
  return name
    .toLocaleLowerCase("it-IT")
    .replace(/(^|[\s/])([a-zà-ÿ])/g, (_, prefix: string, letter: string) => `${prefix}${letter.toLocaleUpperCase("it-IT")}`);
}

function productFromRow(row: ProductRow): Product {
  return {
    id: row.id,
    name: readableName(row.name),
    category: row.category,
    kind: row.kind,
    price: row.price_cents / 100,
    status: row.status,
    color: row.color,
    reaction: row.reaction,
    art: row.art,
  };
}

export function BleachwearsApp() {
  const [view, setView] = useState<View>("links");
  const [shopFilter, setShopFilter] = useState<"all" | ProductCategory>("all");
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [productOpen, setProductOpen] = useState<Product | null>(null);
  const [shippingMethod, setShippingMethod] = useState("standard");
  const [stripeReturn, setStripeReturn] = useState<{
    orderId: string;
    cancelled: boolean;
    sessionId: string | null;
  } | null>(() => {
    if (typeof window === "undefined") return null;
    const params = new URLSearchParams(window.location.search);
    const orderId = params.get("ordine");
    const state = params.get("stato");
    if (!orderId || (state !== "pagato" && state !== "annullato")) return null;
    return {
      orderId,
      cancelled: state === "annullato",
      sessionId: state === "pagato" ? params.get("session_id") : null,
    };
  });
  const [toast, setToast] = useState("");
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(fallbackProducts);
  const [catalogSource, setCatalogSource] = useState<CatalogSource>("local");

  const [labStep, setLabStep] = useState(1);
  const [garment, setGarment] = useState<GarmentType>("tee");
  const [garmentColor, setGarmentColor] = useState("black");
  const [garmentSize, setGarmentSize] = useState("M");
  const [design, setDesign] = useState("patchwork");
  const [reaction, setReaction] = useState("rust");
  const [placement, setPlacement] = useState<Placement>("front");
  const [printScale, setPrintScale] = useState<PrintScale>("M");
  const [customFileName, setCustomFileName] = useState("");
  const [customPreview, setCustomPreview] = useState("");
  const [confirmed, setConfirmed] = useState(false);

  const cartSequence = useRef(0);
  const mainRef = useRef<HTMLElement>(null);
  const pageLayerRef = useRef<HTMLDivElement>(null);
  const cartSheetRef = useRef<HTMLElement>(null);
  const cartCloseButtonRef = useRef<HTMLButtonElement>(null);
  const cartTriggerRef = useRef<HTMLElement | null>(null);
  const builderCardRef = useRef<HTMLElement>(null);
  const builderHeadingRef = useRef<HTMLHeadingElement>(null);

  const closeCart = useCallback(() => {
    if (window.history.state?.[CART_HISTORY_KEY]) {
      window.history.back();
      return;
    }
    setCartOpen(false);
  }, []);

  useEffect(() => {
    const syncFromLocation = () => {
      const hash = window.location.hash.replace("#", "");
      const matchingView = navItems.find((item) => item.id === hash);
      setView(hash === "checkout" ? "checkout" : matchingView?.id ?? "links");
      setCartOpen(Boolean(window.history.state?.[CART_HISTORY_KEY]));
    };

    syncFromLocation();
    window.addEventListener("hashchange", syncFromLocation);
    window.addEventListener("popstate", syncFromLocation);
    return () => {
      window.removeEventListener("hashchange", syncFromLocation);
      window.removeEventListener("popstate", syncFromLocation);
    };
  }, []);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_SUPABASE_CATALOG_ENABLED !== "true") return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    let cancelled = false;
    void supabase
      .from("products")
      .select("id, slug, name, category, kind, price_cents, status, color, reaction, art, active, position, created_at, updated_at")
      .eq("active", true)
      .order("position", { ascending: true })
      .then(({ data, error }) => {
        if (cancelled || error || !data) return;

        /*
         * Il database può contenere capi che il listino non conosce: senza un
         * prezzo il checkout li rifiuterebbe, quindi non vanno offerti.
         */
        const { sellable, unbuyable } = purchasableProducts(data.map(productFromRow));

        if (unbuyable.length > 0) {
          console.warn(
            JSON.stringify({ event: "catalog.unpriced", ok: false, ids: unbuyable, hint: "aggiungi il prezzo in lib/shop/catalog.ts" }),
          );
        }

        /* Nessun capo riconosciuto: meglio il catalogo di riferimento di un negozio vuoto. */
        setCatalogProducts(sellable.length > 0 ? sellable : fallbackProducts);
        setCatalogSource("live");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2600);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    return () => {
      if (customPreview) URL.revokeObjectURL(customPreview);
    };
  }, [customPreview]);

  useEffect(() => {
    if (!cartOpen) return;

    const pageLayer = pageLayerRef.current;
    const cartSheet = cartSheetRef.current;
    const scrollY = window.scrollY;
    const previousOverflow = document.body.style.overflow;
    const previousPosition = document.body.style.position;
    const previousTop = document.body.style.top;
    const previousWidth = document.body.style.width;
    pageLayer?.setAttribute("inert", "");
    document.body.style.overflow = "hidden";
    document.body.style.position = "fixed";
    document.body.style.top = `-${scrollY}px`;
    document.body.style.width = "100%";

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        closeCart();
        return;
      }

      if (event.key !== "Tab" || !cartSheet) return;
      const focusable = Array.from(
        cartSheet.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      );
      if (!focusable.length) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!cartSheet.contains(document.activeElement)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.requestAnimationFrame(() => cartCloseButtonRef.current?.focus());

    return () => {
      pageLayer?.removeAttribute("inert");
      document.body.style.overflow = previousOverflow;
      document.body.style.position = previousPosition;
      document.body.style.top = previousTop;
      document.body.style.width = previousWidth;
      window.removeEventListener("keydown", handleKeyDown);
      window.scrollTo({ top: scrollY, behavior: "auto" });
      window.requestAnimationFrame(() => cartTriggerRef.current?.focus());
    };
  }, [cartOpen, closeCart]);

  const activeColor = garmentColors.find((color) => color.id === garmentColor) || garmentColors[0];
  const availableReactions = reactionMap[garmentColor as keyof typeof reactionMap];
  const activeReaction = availableReactions.find((option) => option.id === reaction) || availableReactions[0];
  const labPrice = (garment === "tee" ? 49 : 89) + (design === "custom" ? 10 : 0) + (placement === "back" ? 8 : 0);

  const filteredProducts = useMemo(
    () =>
      shopFilter === "all"
        ? catalogProducts
        : catalogProducts.filter((product) => product.category === shopFilter),
    [catalogProducts, shopFilter],
  );

  const shopCounts = useMemo(
    () => ({
      all: catalogProducts.length,
      tee: catalogProducts.filter((product) => product.category === "tee").length,
      hoodie: catalogProducts.filter((product) => product.category === "hoodie").length,
      oneoff: catalogProducts.filter((product) => product.category === "oneoff").length,
    }),
    [catalogProducts],
  );

  function navigate(next: View) {
    if (next !== "checkout") setStripeReturn(null);
    setView(next);
    if (window.location.hash !== `#${next}`) window.history.pushState(null, "", `#${next}`);
    window.requestAnimationFrame(() => {
      mainRef.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  function openCart() {
    cartTriggerRef.current = document.activeElement as HTMLElement | null;
    if (!window.history.state?.[CART_HISTORY_KEY]) {
      const currentState = window.history.state && typeof window.history.state === "object"
        ? window.history.state
        : {};
      window.history.pushState({ ...currentState, [CART_HISTORY_KEY]: true }, "", window.location.href);
    }
    setCartOpen(true);
  }

  function closeCartAndNavigate(next: View) {
    if (window.history.state?.[CART_HISTORY_KEY]) {
      window.addEventListener("popstate", () => navigate(next), { once: true });
      window.history.back();
      return;
    }
    setCartOpen(false);
    navigate(next);
  }

  function goToLabStep(next: number) {
    setLabStep(Math.max(1, Math.min(4, next)));
    window.requestAnimationFrame(() => {
      builderHeadingRef.current?.focus({ preventScroll: true });
      if (window.matchMedia("(max-width: 680px)").matches) {
        builderCardRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
      }
    });
  }

  function addToCart(item: NewCartItem) {
    cartSequence.current += 1;
    setCartItems((current) => [
      ...current,
      { ...item, id: `cart-${cartSequence.current}` },
    ]);
    setToast(`${item.name} è nel carrello`);
  }

  function updateSelection<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setConfirmed(false);
  }

  function selectGarmentColor(colorId: string) {
    setGarmentColor(colorId);
    setReaction(reactionMap[colorId as keyof typeof reactionMap][0].id);
    setConfirmed(false);
  }

  function handleUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowedTypes = new Set(["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif", "application/pdf"]);
    const isImageExtension = /\.(png|jpe?g|webp|heic|heif)$/i.test(file.name);
    const allowedExtension = isImageExtension || /\.pdf$/i.test(file.name);
    if ((file.type && !allowedTypes.has(file.type)) || (!file.type && !allowedExtension)) {
      setToast("Formato non supportato: usa JPG, PNG, WEBP, HEIC o PDF");
      event.target.value = "";
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setToast("Il file supera il limite di 10 MB");
      event.target.value = "";
      return;
    }

    setCustomFileName(file.name);
    setDesign("custom");
    setConfirmed(false);
    setCustomPreview(file.type.startsWith("image/") || isImageExtension ? URL.createObjectURL(file) : "");
    setToast("Grafica caricata per l’anteprima");
    event.target.value = "";
  }

  const previewStyle = {
    "--garment-color": activeColor.hex,
    "--reaction-color": activeReaction.hex,
  } as CSSProperties;

  return (
    <div className="site-root">
      <div className="page-layer" ref={pageLayerRef}>
        <a
          className="skip-link"
          href="#main-content"
          onClick={(event) => {
            event.preventDefault();
            mainRef.current?.focus({ preventScroll: true });
            mainRef.current?.scrollIntoView({ block: "start", behavior: "smooth" });
          }}
        >
          Vai al contenuto
        </a>
        <header className="topbar">
          <button className="brand-button" type="button" onClick={() => navigate("links")} aria-label="BLEACHWEAR, vai alla home">
            <span className="brand-sigil" aria-hidden="true">B<i /></span>
            <span>BLEACHWEAR</span>
          </button>

          <nav className="primary-nav" aria-label="Navigazione principale">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={view === item.id ? "is-current" : ""}
                onClick={() => navigate(item.id)}
                aria-current={view === item.id ? "page" : undefined}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Il nome accessibile parte dal testo visibile, o il pulsante risulta senza etichetta coerente. */}
          <button className="bag-button" type="button" onClick={openCart} aria-label={`Carrello ${cartItems.length}, apri il carrello`}>
            <span>Carrello</span>{" "}
            <b>{cartItems.length}</b>
          </button>
        </header>

        <div className="ticker-strip" aria-hidden="true">
          <div className="ticker-track">
            {[0, 1].map((group) => (
              <span className="ticker-group" key={group}>
                <b>BLEACHWEAR</b>
                <i>candeggina su cotone</i>
                <b>un pezzo alla volta</b>
                <i>nessun reprint</i>
                <b>fatto a mano · italia</b>
                <i>drop 01 / 2026</i>
              </span>
            ))}
          </div>
        </div>

        <nav className="mobile-dock" aria-label="Navigazione mobile">
          {navItems.map((item) => (
            <button key={item.id} type="button" className={view === item.id ? "is-current" : ""} onClick={() => navigate(item.id)} aria-current={view === item.id ? "page" : undefined}>
              <span aria-hidden="true">
                {item.id === "links" ? (
                  <Icon name="home" size={18} />
                ) : item.id === "shop" ? (
                  <Icon name="grid" size={18} />
                ) : (
                  <Icon name="plus" size={18} />
                )}
              </span>
              {item.short}
            </button>
          ))}
          <button type="button" onClick={openCart} aria-label={`${cartItems.length} Bag, apri il carrello`}><span aria-hidden="true">{cartItems.length}</span>{" "}Bag</button>
        </nav>

        <main id="main-content" className="site-main" ref={mainRef} tabIndex={-1}>
          {view === "links" && (
            <BentoHome
              navigate={navigate}
              notify={setToast}
              addToCart={addToCart}
              products={catalogProducts.slice(0, 3)}
              catalogSource={catalogSource}
            />
          )}

          {view === "shop" && (
            <section className="screen shop-screen" aria-labelledby="shop-title">
              <header className="drop-hero">
                <div className="drop-hero-copy">
                  <span className="section-kicker">BLEACHWEAR — Drop 01 / 2026</span>
                  <h1 id="shop-title">Capi diversi, per davvero.</h1>
                  <p>Candeggina e acrilico, lavorati a mano pezzo per pezzo. Ogni reazione è diversa, e la differenza è il capo.</p>
                  <ul className="drop-facts">
                    <li><strong>{String(catalogProducts.length).padStart(2, "0")}</strong><span>pezzi nel drop</span></li>
                    <li><strong>7–14</strong><span>giorni di lavoro</span></li>
                    <li><strong>1/1</strong><span>nessun reprint</span></li>
                  </ul>
                </div>

                <aside className="drop-ticket" aria-label="Dettagli del drop">
                  <span className="ticket-head">BLEACHWEAR · Drop 01</span>
                  <strong className="ticket-number">{String(catalogProducts.length).padStart(2, "0")}</strong>
                  <span className="ticket-label">pezzi sul banco</span>
                  <div className="ticket-rule" aria-hidden="true" />
                  <p>Acrilico a mano<br />Candeggina su cotone</p>
                  <div className="ticket-bars" aria-hidden="true">
                    {Array.from({ length: 24 }).map((_, index) => <span key={index} />)}
                  </div>
                  <p className={catalogSource === "live" ? "source-pill is-live" : "source-pill"}>
                    <span aria-hidden="true" />{catalogSource === "live" ? "Catalogo live" : "Dati dimostrativi"}
                  </p>
                </aside>
              </header>

              <div className="shop-layout">
                <aside className="shop-rail" aria-label="Filtri del catalogo">
                  <div className="rail-block">
                    <span className="rail-title">Filtra</span>
                    <div className="rail-filters" role="group" aria-label="Filtra i prodotti">
                      {[
                        ["all", "Tutto"],
                        ["tee", "T-shirt"],
                        ["hoodie", "Felpe"],
                        ["oneoff", "One/off"],
                      ].map(([id, label]) => (
                        <button
                          key={id}
                          type="button"
                          className={shopFilter === id ? "is-selected" : ""}
                          onClick={() => setShopFilter(id as "all" | ProductCategory)}
                          aria-pressed={shopFilter === id}
                        >
                          <span>{label}</span>
                          <b>{String(shopCounts[id as "all" | ProductCategory]).padStart(2, "0")}</b>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rail-block rail-note">
                    <span className="rail-title">Come funziona</span>
                    <p>Ogni capo viene dipinto a mano dopo l’ordine. Nessun reprint, nessuna copia identica.</p>
                  </div>
                </aside>

                <div className="shop-board">
                  <div className="board-head">
                    <span className="section-kicker">Sul banco</span>
                    <p aria-live="polite">{String(filteredProducts.length).padStart(2, "0")} pezzi</p>
                  </div>

              {filteredProducts.length ? (
                <div className="catalog-grid">
                  {filteredProducts.map((product, index) => (
                    <article className="catalog-card" key={product.id}>
                      <button
                        type="button"
                        className="product-stage"
                        style={{ "--product-color": product.color, "--product-reaction": product.reaction } as CSSProperties}
                        onClick={() => setProductOpen(product)}
                        aria-label={`Apri la scheda di ${product.name}, ${money(product.price)}`}
                      >
                        {product.image ? (
                          <Image className="product-photo" src={product.image} alt={`${product.name}, ${product.kind}`} fill sizes="(max-width: 700px) 88vw, (max-width: 1080px) 44vw, 30vw" />
                        ) : (
                          <GarmentVisual
                            type={product.category === "hoodie" ? "hoodie" : "tee"}
                            color={product.color}
                            reaction={product.reaction}
                            art={product.art}
                          />
                        )}
                        <span className="piece-index" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                        <span className="craft-pill">Fatto a mano</span>
                      </button>
                      <div className="catalog-copy">
                        <span className="price-tag">{money(product.price)}</span>
                        <button type="button" className="piece-kind piece-kind-button" onClick={() => setProductOpen(product)}>
                          {product.kind} · {product.id}
                        </button>
                        <h2>
                          <button type="button" className="piece-name-button" onClick={() => setProductOpen(product)}>
                            {product.name}
                          </button>
                        </h2>
                        <p className="piece-line">
                          <span>{product.technique ?? "Fatto a mano"}</span>
                          <span className={/limitata|1 disponibile/i.test(product.status) ? "is-scarce" : undefined}>{product.status}</span>
                          <span>XS–XXL</span>
                        </p>
                      </div>
                      <button
                        className="card-action"
                        type="button"
                        onClick={() => setProductOpen(product)}
                      >
                        <span>Scegli la taglia</span>
                        <span className="card-action-arrow" aria-hidden="true"><Icon name="arrowRight" size={16} /></span>
                      </button>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="bento-card empty-catalog">
                  <span aria-hidden="true"><Icon name="sparkle" size={56} /></span>
                  <h2>Il prossimo drop sta prendendo forma.</h2>
                  <p>Torna presto oppure crea subito un capo nel Custom Lab.</p>
                  <button type="button" className="soft-button" onClick={() => navigate("lab")}>Apri il Custom Lab</button>
                </div>
              )}

                  <button type="button" className="lab-invite-card" onClick={() => navigate("lab")}>
                    <span className="section-kicker">Non trovi il tuo?</span>
                    <strong>Parti da una base neutra e componilo tu.</strong>
                    <span className="round-arrow" aria-hidden="true"><Icon name="arrowRight" size={18} /></span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {view === "lab" && (
            <section className="screen lab-screen" aria-labelledby="lab-title">
              <div className="lab-heading-grid">
                <article className="bento-card lab-heading-card">
                  <span className="section-kicker">BLEACHWEAR — Custom Lab</span>
                  <h1 id="lab-title">Componilo come un gioco.</h1>
                  <p>Scegli la base, il segno e la reazione. L’anteprima cambia con te, passo dopo passo.</p>
                </article>
                <aside className="bento-card lab-facts-card">
                  <div><strong>4</strong><span>scelte semplici</span></div>
                  <div><strong>49 €</strong><span>prezzo di partenza</span></div>
                </aside>
              </div>

              <div className="lab-workspace">
                <section className="bento-card preview-card" aria-label="Anteprima del capo personalizzato">
                  <div className="preview-toolbar">
                    <span>Anteprima · {placement === "front" ? "Fronte" : "Retro"}</span>
                    <span>{activeColor.name} + {activeReaction.name}</span>
                  </div>
                  <div className="preview-well" style={previewStyle}>
                    <GarmentVisual
                      type={garment}
                      color={activeColor.hex}
                      reaction={activeReaction.hex}
                      art={design}
                      placement={placement}
                      scale={printScale}
                      customPreview={customPreview}
                    />
                  </div>
                  <div className="preview-summary" aria-live="polite">
                    <div><span>Base</span><strong>{garment === "tee" ? "T-shirt" : "Felpa"} · {garmentSize}</strong></div>
                    <div><span>Segno</span><strong>{design === "custom" ? customFileName || "File personale" : designs.find((item) => item.id === design)?.name}</strong></div>
                    <div><span>Totale</span><strong>{money(labPrice)}</strong></div>
                  </div>
                </section>

                <section className="bento-card builder-card" ref={builderCardRef} aria-label="Configuratore del capo">
                  <div className="builder-topline">
                    <div>
                      <span className="section-kicker">Passaggio {labStep} di 4</span>
                      <h2 ref={builderHeadingRef} tabIndex={-1}>{["Scegli la base", "Scegli il segno", "Scegli la reazione", "Controlla tutto"][labStep - 1]}</h2>
                    </div>
                    <span className="step-count">{labStep}/4</span>
                  </div>

                  <div className="progress-pills" aria-label="Passaggi del configuratore">
                    {["Base", "Segno", "Reazione", "Riepilogo"].map((label, index) => {
                      const step = index + 1;
                      return (
                        <button
                          type="button"
                          key={label}
                          className={labStep === step ? "is-current" : labStep > step ? "is-complete" : ""}
                          onClick={() => goToLabStep(step)}
                          aria-current={labStep === step ? "step" : undefined}
                          aria-label={`Passaggio ${step}: ${label}`}
                        >
                          <span>{labStep > step ? <Icon name="check" size={14} /> : step}</span>
                          <small>{label}</small>
                        </button>
                      );
                    })}
                  </div>

                  {labStep === 1 && (
                    <div className="builder-body">
                      <fieldset>
                        <legend>Capo</legend>
                        <div className="option-grid two-columns">
                          <button type="button" className={garment === "tee" ? "option-tile is-selected" : "option-tile"} onClick={() => updateSelection(setGarment, "tee")} aria-pressed={garment === "tee"}>
                            <Icon name="tee" size={54} className="option-icon" />
                            <strong>T-shirt</strong><small>240 g · da 49 €</small>
                          </button>
                          <button type="button" className={garment === "hoodie" ? "option-tile is-selected" : "option-tile"} onClick={() => updateSelection(setGarment, "hoodie")} aria-pressed={garment === "hoodie"}>
                            <Icon name="hoodie" size={54} className="option-icon" />
                            <strong>Felpa</strong><small>400 g · da 89 €</small>
                          </button>
                        </div>
                      </fieldset>

                      <fieldset>
                        <legend>Colore della base</legend>
                        <div className="color-options">
                          {garmentColors.map((color) => (
                            <button type="button" key={color.id} className={garmentColor === color.id ? "is-selected" : ""} onClick={() => selectGarmentColor(color.id)} aria-pressed={garmentColor === color.id}>
                              <span style={{ backgroundColor: color.hex }} aria-hidden="true" />
                              <small>{color.name}</small>
                            </button>
                          ))}
                        </div>
                      </fieldset>

                      <fieldset>
                        <legend>Taglia</legend>
                        <div className="choice-pills">
                          {["XS", "S", "M", "L", "XL", "XXL"].map((size) => (
                            <button key={size} type="button" className={garmentSize === size ? "is-selected" : ""} onClick={() => updateSelection(setGarmentSize, size)} aria-pressed={garmentSize === size}>{size}</button>
                          ))}
                        </div>
                      </fieldset>
                    </div>
                  )}

                  {labStep === 2 && (
                    <div className="builder-body">
                      <fieldset>
                        <legend>Archivio BLEACHWEAR</legend>
                        <div className="design-options">
                          {designs.map((item) => (
                            <button key={item.id} type="button" className={design === item.id ? "design-tile is-selected" : "design-tile"} onClick={() => updateSelection(setDesign, item.id)} aria-pressed={design === item.id}>
                              <span aria-hidden="true">{item.symbol}</span>
                              <div><strong>{item.name}</strong><small>{item.note}</small></div>
                            </button>
                          ))}
                        </div>
                      </fieldset>

                      <button type="button" className="catalog-link" onClick={() => setToast("Il catalogo PDF sarà collegato appena definitivo")}>
                        <span><strong>Catalogo completo</strong><small>PDF in preparazione</small></span><span aria-hidden="true"><Icon name="arrowRight" size={16} /></span>
                      </button>

                      <fieldset>
                        <legend>Oppure usa una tua immagine</legend>
                        <label className={design === "custom" ? "upload-card is-selected" : "upload-card"}>
                          <input type="file" accept=".png,.jpg,.jpeg,.webp,.heic,.heif,.pdf,image/heic,image/heif" onChange={handleUpload} />
                          <span className="upload-symbol" aria-hidden="true"><Icon name="plus" size={28} /></span>
                          <span><strong>{customFileName || "Carica dalla galleria"}</strong><small>JPG, PNG, WEBP, HEIC o PDF · max 10 MB</small></span>
                        </label>
                        <p className="field-helper">Il file resta sul dispositivo in questa versione dimostrativa.</p>
                      </fieldset>
                    </div>
                  )}

                  {labStep === 3 && (
                    <div className="builder-body">
                      <fieldset>
                        <legend>Reazione compatibile con {activeColor.name}</legend>
                        <div className="reaction-options">
                          {availableReactions.map((option) => (
                            <button type="button" key={option.id} className={reaction === option.id ? "reaction-tile is-selected" : "reaction-tile"} onClick={() => updateSelection(setReaction, option.id)} aria-pressed={reaction === option.id}>
                              <span className="reaction-dot" style={{ "--reaction-base": activeColor.hex, "--reaction-mark": option.hex } as CSSProperties} aria-hidden="true" />
                              <div><strong>{option.name}</strong><small>Effetto candeggina</small></div>
                            </button>
                          ))}
                          <button type="button" className="reaction-tile is-disabled" disabled>
                            <span className="reaction-dot acrylic-dot" aria-hidden="true" />
                            <div><strong>Acrilico</strong><small>In arrivo</small></div>
                          </button>
                        </div>
                      </fieldset>

                      <div className="split-fields">
                        <fieldset>
                          <legend>Posizione</legend>
                          <div className="choice-pills two-up">
                            <button type="button" className={placement === "front" ? "is-selected" : ""} onClick={() => updateSelection(setPlacement, "front")} aria-pressed={placement === "front"}>Fronte</button>
                            <button type="button" className={placement === "back" ? "is-selected" : ""} onClick={() => updateSelection(setPlacement, "back")} aria-pressed={placement === "back"}>Retro +8 €</button>
                          </div>
                        </fieldset>
                        <fieldset>
                          <legend>Dimensione</legend>
                          <div className="choice-pills three-up">
                            {(["S", "M", "L"] as PrintScale[]).map((size) => (
                              <button type="button" key={size} className={printScale === size ? "is-selected" : ""} onClick={() => updateSelection(setPrintScale, size)} aria-pressed={printScale === size}>{size}</button>
                            ))}
                          </div>
                        </fieldset>
                      </div>
                    </div>
                  )}

                  {labStep === 4 && (
                    <div className="builder-body review-body">
                      <div className="review-grid">
                        <div><span>Capo</span><strong>{garment === "tee" ? "T-shirt 240 g" : "Felpa 400 g"}</strong><small>Taglia {garmentSize}</small></div>
                        <div><span>Colore</span><strong>{activeColor.name}</strong><small>Base selezionata</small></div>
                        <div><span>Segno</span><strong>{design === "custom" ? customFileName || "File personale" : designs.find((item) => item.id === design)?.name}</strong><small>{placement === "front" ? "Fronte" : "Retro"} · misura {printScale}</small></div>
                        <div><span>Reazione</span><strong>{activeReaction.name}</strong><small>Lavorazione manuale</small></div>
                      </div>
                      <div className="review-total"><span>Totale indicativo</span><strong>{money(labPrice)}</strong></div>
                      <label className="confirmation-row">
                        <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
                        <span>Ho controllato taglia e impostazioni.</span>
                      </label>
                      <button
                        className="primary-wide-action"
                        type="button"
                        disabled={!confirmed}
                        onClick={() => {
                          addToCart({
                            sku: garment === "tee" ? "custom-tee" : "custom-hoodie",
                            name: "Custom Reaction",
                            detail: `${garment === "tee" ? "T-shirt" : "Felpa"} ${garmentSize} · ${activeColor.name} · ${design === "custom" ? customFileName || "file personale" : designs.find((item) => item.id === design)?.name} · ${activeReaction.name} · ${placement === "front" ? "fronte" : "retro"} · segno ${printScale}`,
                            price: labPrice,
                            size: garmentSize,
                            options: { custom: design === "custom", back: placement === "back" },
                          });
                          setConfirmed(false);
                        }}
                      >
                        Aggiungi al carrello <span>{money(labPrice)} <Icon name="arrowRight" size={16} /></span>
                      </button>
                      <p className="field-helper">L’anteprima è indicativa: ogni lavorazione manuale produce variazioni uniche.</p>
                    </div>
                  )}

                  <div className="builder-actions">
                    <button type="button" className="ghost-action" onClick={() => goToLabStep(labStep - 1)} disabled={labStep === 1}>Indietro</button>
                    {labStep < 4 && <button type="button" className="solid-action" onClick={() => goToLabStep(labStep + 1)}>Continua <Icon name="arrowRight" size={16} /></button>}
                  </div>
                </section>
              </div>
            </section>
          )}

          {view === "checkout" && (
            <CheckoutView
              items={cartItems}
              shipping={shippingMethod}
              returnInfo={stripeReturn}
              onShippingChange={setShippingMethod}
              onRemove={(id) => setCartItems((current) => current.filter((entry) => entry.id !== id))}
              onBackToShop={() => navigate("shop")}
              onCompleted={() => setCartItems([])}
              onNotify={setToast}
            />
          )}
        </main>

        <footer className="footer-card">
          <div><span className="brand-sigil" aria-hidden="true">B<i /></span><strong>BLEACHWEAR</strong></div>
          <p>Coloriamo togliendo colore. Ogni capo passa dalle nostre mani e diventa irripetibile.</p>
          <div><span>Fatto a mano in Italia · © 2026</span><button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Torna su ↑</button></div>
          <nav className="footer-legal" aria-label="Informazioni legali">
            <a href="/legale/termini">Termini di vendita</a>
            <a href="/legale/spedizioni-e-resi">Spedizioni e resi</a>
            <a href="/legale/privacy">Privacy</a>
          </nav>
          <div className="footer-wordmark" aria-hidden="true">BLEACHWEAR</div>
        </footer>

      </div>

      {productOpen && (
        <ProductSheet
          product={productOpen}
          position={Math.max(1, catalogProducts.findIndex((product) => product.id === productOpen.id) + 1)}
          onClose={() => setProductOpen(null)}
          onAdd={(product, size: ClothingSize) => {
            addToCart({
              sku: product.id,
              name: product.name,
              detail: `${product.kind} · ${product.technique ?? "Fatto a mano"}`,
              price: product.price,
              size,
            });
            setProductOpen(null);
          }}
        />
      )}

      {cartOpen && (
        <div className="cart-scrim" role="presentation" onMouseDown={closeCart}>
          <aside className="cart-sheet" ref={cartSheetRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby="cart-title" onMouseDown={(event) => event.stopPropagation()}>
            <div className="cart-header">
              <div><span className="section-kicker">Il tuo carrello</span><h2 id="cart-title">{cartItems.length ? `${cartItems.length} ${cartItems.length === 1 ? "capo" : "capi"}` : "Ancora vuoto"}</h2></div>
              <button ref={cartCloseButtonRef} type="button" onClick={closeCart} aria-label="Chiudi carrello"><Icon name="close" size={20} /></button>
            </div>
            {cartItems.length === 0 ? (
              <div className="cart-empty">
                <span className="cart-wordmark" aria-hidden="true">BLEACHWEAR</span>
                <p>Inizia da un drop oppure crea qualcosa nel Custom Lab.</p>
                <button type="button" className="solid-action" onClick={() => closeCartAndNavigate("shop")}>Scopri il drop</button>
              </div>
            ) : (
              <>
                <ul className="cart-items">
                  {cartItems.map((item) => (
                    <li key={item.id}>
                      <span className="cart-item-swatch" aria-hidden="true" />
                      <div><strong>{item.name}</strong><small>{item.size ? `Taglia ${item.size} · ` : ""}{item.detail}</small></div>
                      <b>{money(item.price)}</b>
                      <button type="button" onClick={() => setCartItems((current) => current.filter((entry) => entry.id !== item.id))} aria-label={`Rimuovi ${item.name}`}><Icon name="close" size={16} /></button>
                    </li>
                  ))}
                </ul>
                <div className="cart-total"><span>Totale</span><strong>{money(cartItems.reduce((sum, item) => sum + item.price, 0))}</strong></div>
                <button type="button" className="primary-wide-action" onClick={() => closeCartAndNavigate("checkout")}>Vai al checkout <Icon name="arrowRight" size={16} /></button>
                <p className="cart-helper">Pagamento con carta al prossimo passaggio · spedizione tracciata in Italia.</p>
              </>
            )}
          </aside>
        </div>
      )}

      <div className={toast ? "toast-pill is-visible" : "toast-pill"} role="status" aria-live="polite">{toast}</div>
    </div>
  );
}

const acrylicColors = [
  { id: "osso", name: "Osso", hex: "#f3eee3" },
  { id: "ruggine", name: "Ruggine", hex: "#c47a45" },
  { id: "cenere", name: "Cenere", hex: "#8f8b82" },
  { id: "ghiaccio", name: "Ghiaccio", hex: "#d8d5cc" },
];

type Splat = {
  id: number;
  x: number;
  y: number;
  color: string;
  size: number;
  rotate: number;
};

const SPLAT_GOAL = 6;

function SplashGame({ addToCart }: { addToCart: (item: NewCartItem) => void }) {
  const [colorIndex, setColorIndex] = useState(0);
  const [splats, setSplats] = useState<Splat[]>([]);
  const sequence = useRef(0);
  const color = acrylicColors[colorIndex];
  const price = 49 + splats.length;
  const ready = splats.length >= SPLAT_GOAL;

  function paint(clientX: number, clientY: number, box: DOMRect) {
    const x = Math.min(90, Math.max(10, ((clientX - box.left) / box.width) * 100));
    const y = Math.min(90, Math.max(10, ((clientY - box.top) / box.height) * 100));
    sequence.current += 1;
    setSplats((current) =>
      [
        ...current.slice(-11),
        {
          id: sequence.current,
          x,
          y,
          color: color.hex,
          size: 14 + Math.round(Math.random() * 12),
          rotate: Math.round(Math.random() * 360),
        },
      ],
    );
  }

  /* Il nome accessibile deve contenere il testo che si legge sullo stage. */
  const hintLabel = ready ? "pezzo pronto" : splats.length ? "continua a toccare" : "tocca il capo";

  return (
    <article className="splash-card" id="splash">
      <div className="splash-copy">
        <span className="section-kicker">Mini game · acrilico</span>
        <h2>Colora tu. Lo dipingiamo noi.</h2>
        <p>
          Oltre alla candeggina lavoriamo l’acrilico a mano, goccia dopo goccia. Scegli un colore e tocca il capo:
          ogni goccia aggiunge un euro e un colpo di pennello. A {SPLAT_GOAL} gocce il pezzo è pronto per il carrello.
        </p>

        <div className="splash-palette" role="group" aria-label="Scegli il colore acrilico">
          {acrylicColors.map((option, index) => (
            <button
              key={option.id}
              type="button"
              className={index === colorIndex ? "splash-swatch is-current" : "splash-swatch"}
              style={{ "--swatch": option.hex } as CSSProperties}
              onClick={() => setColorIndex(index)}
              aria-pressed={index === colorIndex}
            >
              <span aria-hidden="true" />
              {option.name}
            </button>
          ))}
        </div>

        <div className="splash-hud" aria-live="polite">
          <div>
            <span>Gocce</span>
            <strong key={`drops-${splats.length}`}>{splats.length}</strong>
          </div>
          <div>
            <span>Prezzo</span>
            <strong>{money(price)}</strong>
          </div>
          <div>
            <span>Stato</span>
            <strong>{ready ? "Pronto" : splats.length ? "In corso" : "Da colorare"}</strong>
          </div>
        </div>

        <div className="splash-actions">
          <button
            type="button"
            className="poster-cta"
            disabled={!ready}
            onClick={() => {
              addToCart({
                sku: "acrylic-drops",
                name: "Pezzo acrilico",
                detail: `Acrilico a mano · ${splats.length} gocce`,
                price,
                options: { drops: splats.length },
              });
              setSplats([]);
            }}
          >
            {ready ? "Mettilo nel carrello" : `Ancora ${Math.max(0, SPLAT_GOAL - splats.length)} gocce`}
          </button>
          <button type="button" className="poster-cta is-ghost" disabled={!splats.length} onClick={() => setSplats([])}>
            Svuota
          </button>
        </div>
      </div>

      <div
        className={ready ? "splash-stage is-ready" : "splash-stage"}
        role="button"
        tabIndex={0}
        aria-label={`${hintLabel}, ${splats.length} gocce di ${color.name}. Tocca o premi invio per aggiungere una goccia.`}
        onPointerDown={(event) => paint(event.clientX, event.clientY, event.currentTarget.getBoundingClientRect())}
        onKeyDown={(event) => {
          if (event.key !== "Enter" && event.key !== " ") return;
          event.preventDefault();
          const box = event.currentTarget.getBoundingClientRect();
          paint(box.left + box.width * (0.28 + Math.random() * 0.44), box.top + box.height * (0.28 + Math.random() * 0.44), box);
        }}
      >
        <GarmentVisual type="tee" color="#101010" reaction={color.hex} art="sample" />
        {splats.map((splat) => (
          <span
            key={splat.id}
            className="splat"
            aria-hidden="true"
            style={{
              left: `${splat.x}%`,
              top: `${splat.y}%`,
              width: `${splat.size}px`,
              background: splat.color,
              transform: `translate(-50%, -50%) rotate(${splat.rotate}deg)`,
            }}
          />
        ))}
        <span className="splash-hint" aria-hidden="true">
          {hintLabel}
        </span>
      </div>
    </article>
  );
}

function BentoHome({
  navigate,
  notify,
  addToCart,
  products,
  catalogSource,
}: {
  navigate: (view: View) => void;
  notify: (message: string) => void;
  addToCart: (item: NewCartItem) => void;
  products: Product[];
  catalogSource: CatalogSource;
}) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const [reelsInView, setReelsInView] = useState(false);
  const reelSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduceMotion(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const node = reelSectionRef.current;
    if (!node) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setReelsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "320px" },
    );
    observer.observe(node);
    // rete di sicurezza: se l'osservatore non scatta (schede in background o
    // browser che lo sospendono) montiamo comunque il video quando la bacheca
    // e a meno di due schermate di distanza.
    const fallback = window.setTimeout(() => {
      if (node.getBoundingClientRect().top < window.innerHeight * 2) {
        setReelsInView(true);
        observer.disconnect();
      }
    }, 2500);
    return () => {
      window.clearTimeout(fallback);
      observer.disconnect();
    };
  }, []);

  function handleNewsletter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    notify("Modulo in anteprima: l’iscrizione sarà collegata nella prossima fase");
    event.currentTarget.reset();
  }

  const socials: { name: string; handle: string; href?: string }[] = [
    { name: "Instagram", handle: "@bleach_wears", href: INSTAGRAM_PROFILE },
    { name: "TikTok", handle: "@bleach_wears", href: TIKTOK_PROFILE },
    { name: "WhatsApp", handle: "Parla con noi" },
    { name: "Email", handle: "Scrivici" },
  ];

  return (
    <section className="screen home-screen" aria-labelledby="home-title">
      <div className="home-board">
        <article className="poster-hero">
          <div className="poster-copy">
            <p className="poster-brand">BLEACHWEAR</p>
            <div className="poster-meta">
              <span>Collettivo</span>
              <span>Italia</span>
              <span>Drop 01 / 2026</span>
            </div>
            <h1 id="home-title" className="poster-title" aria-label="Candeggina, cotone, mani: un pezzo su uno">
              <span>Candeggina</span>
              <span className="is-outline"><b aria-hidden="true">+</b>cotone</span>
              <span><b aria-hidden="true">+</b>mani</span>
              <span className="is-eq">= 1/1</span>
            </h1>
            <p className="poster-lead">
              Candeggina o acrilico, sempre a mano. Nessuna serie, nessuna stampa ripetibile:
              si parte dalla stessa idea e si finisce con un pezzo che esiste solo lì.
            </p>
            <div className="poster-actions">
              <button type="button" className="poster-cta" onClick={() => navigate("shop")}>Guarda il drop <Icon name="arrowRight" size={16} /></button>
              <button type="button" className="poster-cta is-ghost" onClick={() => navigate("lab")}>Fai il tuo pezzo</button>
            </div>
          </div>
          <div className="poster-art">
            <span className="poster-halftone" aria-hidden="true" />
            <div className="poster-plate">
              <span className="sticker is-tape" aria-hidden="true">drop 01 · 2026</span>
              <span className="poster-photo">
                <Image
                  src="/feed/reel-aquila.jpg"
                  alt="Felpa nera con ali e pugnale dipinti a mano sul retro"
                  fill
                  sizes="(max-width: 680px) 76vw, 400px"
                  priority
                />
              </span>
              <span className="sticker is-round" aria-hidden="true">no reprint · 1 of 1</span>
            </div>
          </div>
        </article>

        <SplashGame addToCart={addToCart} />

        <article className="bento-card social-card">
          <div className="card-heading-row"><div><span className="section-kicker">Link hub</span><h2>Troviamoci.</h2></div><span className="availability-pill">Seguici</span></div>
          <div className="social-grid">
            {socials.map((social) =>
              social.href ? (
                <a key={social.name} href={social.href} target="_blank" rel="noopener noreferrer">
                  <span><strong>{social.name}</strong><small>{social.handle}</small></span><span aria-hidden="true">↗</span>
                </a>
              ) : (
                <button key={social.name} type="button" onClick={() => notify(`${social.name} non è ancora collegato`)}>
                  <span><strong>{social.name}</strong><small>{social.handle}</small></span><span aria-hidden="true"><Icon name="arrowRight" size={16} /></span>
                </button>
              ),
            )}
          </div>
        </article>

        <button type="button" className="lab-teaser-card" onClick={() => navigate("lab")}>
          <span className="section-kicker">Custom Lab</span>
          <strong>Componilo come un gioco.</strong>
          <span className="lab-mini-grid" aria-hidden="true"><i /><i /><i /><i /></span>
          <span className="round-arrow" aria-hidden="true"><Icon name="arrowRight" size={18} /></span>
        </button>

        <article className="bento-card drop-preview-card">
          <div className="card-heading-row">
            <div><span className="section-kicker">Sul banco</span><h2>Pronti adesso.</h2></div>
            <span className={catalogSource === "live" ? "source-pill is-live" : "source-pill"}>{catalogSource === "live" ? "Live" : "Preview"}</span>
          </div>
          <div className="shelf-list">
            {products.length ? products.map((product) => (
              <div className="shelf-row" key={product.id}>
                <span className="shelf-swatch" style={{ backgroundColor: product.color }} aria-hidden="true" />
                <span className="shelf-name"><strong>{product.name}</strong><small>{product.kind}</small></span>
                <b className="shelf-price">{money(product.price)}</b>
              </div>
            )) : <p>Il prossimo drop sta prendendo forma.</p>}
          </div>
          <button type="button" className="soft-button" onClick={() => navigate("shop")}>Vedi tutto il drop <Icon name="arrowRight" size={16} /></button>
        </article>

        <article className="bento-card instagram-card" id="instagram" ref={reelSectionRef}>
          <div className="card-heading-row">
            <div>
              <span className="section-kicker">Dal collettivo</span>
              <h2>La bacheca.</h2>
            </div>
            <a className="insta-follow" href={INSTAGRAM_PROFILE} target="_blank" rel="noopener noreferrer">
              Segui @bleach_wears <span aria-hidden="true">↗</span>
            </a>
          </div>

          <p className="insta-intro">
            Nasce tra amici, in direct: un tema, una base, una taglia. Il resto lo fa la candeggina.
            Qui sotto due reel e cinque lavori, presi dal profilo così come sono usciti dalle mani.
          </p>

          <div className="insta-reels">
            {instagramReels.map((reel) => (
              <div className="insta-reel" key={reel.code}>
                <div className="insta-player">
                  {reel.video && !reduceMotion && reelsInView ? (
                    <video
                      className="reel-video"
                      src={reel.video}
                      poster={reel.image}
                      autoPlay
                      muted
                      loop
                      playsInline
                      preload="metadata"
                      disablePictureInPicture
                      tabIndex={-1}
                      aria-label={`${reel.title} — video di @bleach_wears`}
                    />
                  ) : (
                    <Image
                      src={reel.image}
                      alt={`${reel.title} — lavoro di @bleach_wears`}
                      fill
                      sizes="(max-width: 680px) 90vw, 300px"
                    />
                  )}
                </div>
                <div className="insta-reel-copy">
                  <span className="insta-meta">
                    <span className="insta-kind">{reel.kind}</span>
                    <span className="insta-date">{reel.date}</span>
                  </span>
                  <strong>{reel.title}</strong>
                  <span className="insta-caption">{reel.caption}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="insta-wall">
            {instagramPosts.map((post) => (
              <article className="insta-post" key={post.url}>
                <span className="insta-photo">
                  <Image src={post.image} alt={`${post.title} — pezzo di @bleach_wears`} fill sizes="(max-width: 680px) 84vw, 230px" />
                </span>
                <span className="insta-meta">
                  <span className="insta-kind">{post.kind}</span>
                  <span className="insta-date">{post.date}</span>
                </span>
                <strong>{post.title}</strong>
                <span className="insta-caption">{post.caption}</span>
                <span className="insta-source">Dal profilo @bleach_wears</span>
              </article>
            ))}
          </div>
        </article>

        <article className="bento-card process-card">
          <span className="section-kicker">Come funziona</span>
          <h2>Dal niente al capo.</h2>
          <ol>
            <li><span>1</span><div><strong>Base</strong><small>T-shirt o felpa</small></div></li>
            <li><span>2</span><div><strong>Segno</strong><small>Archivio o tuo file</small></div></li>
            <li><span>3</span><div><strong>Reazione</strong><small>Colore e posizione</small></div></li>
          </ol>
        </article>

        <article className="bento-card craft-card">
          <span className="section-kicker">Fatto a mano</span>
          <blockquote>“Nessuno può rifarlo identico. Nemmeno noi.”</blockquote>
          <div><span>Unico</span><span>Locale</span><span>Lento</span></div>
        </article>

        <article className="bento-card newsletter-card">
          <div><span className="section-kicker">Drop alert</span><h2>Quando esce roba nuova.</h2><p>Niente calendario. Scriviamo solo quando c’è un capo nuovo o uno slot libero nel lab.</p></div>
          <form onSubmit={handleNewsletter}>
            <label htmlFor="email">La tua email</label>
            <div><input id="email" type="email" required placeholder="nome@email.it" /><button type="submit" aria-label="Iscriviti alla lista"><Icon name="arrowRight" size={16} /></button></div>
            <small>Funzione in anteprima, nessun dato viene salvato.</small>
          </form>
        </article>
      </div>
    </section>
  );
}

function GarmentVisual({
  type,
  color,
  reaction,
  art,
  placement = "front",
  scale = "M",
  customPreview = "",
}: {
  type: GarmentType;
  color: string;
  reaction: string;
  art: string;
  placement?: Placement;
  scale?: PrintScale;
  customPreview?: string;
}) {
  const style = {
    "--garment-fill": color,
    "--mark-fill": reaction,
  } as CSSProperties;

  return (
    <div className={`garment-object garment-${type} mark-${scale.toLowerCase()} placement-${placement}`} style={style}>
      {type === "hoodie" && <span className="hood-piece" aria-hidden="true" />}
      <span className="garment-collar" aria-hidden="true" />
      <span className={`bleach-shape shape-${art}`} aria-hidden="true">
        {art === "custom" && customPreview && <Image src={customPreview} alt="" width={420} height={420} unoptimized />}
        {art === "custom" && !customPreview && <Icon name="plus" size={38} />}
      </span>
    </div>
  );
}
