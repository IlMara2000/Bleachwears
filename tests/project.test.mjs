import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("is configured as a Next.js app deployable on Vercel or Cloudflare", async () => {
  const [packageJson, page, layout] = await Promise.all([
    readFile(new URL("package.json", root), "utf8"),
    readFile(new URL("app/page.tsx", root), "utf8"),
    readFile(new URL("app/layout.tsx", root), "utf8"),
  ]);

  assert.match(packageJson, /"build": "next build"/);
  assert.match(packageJson, /"@supabase\/supabase-js": "2\.112\.0"/);
  assert.doesNotMatch(packageJson, /vinext|drizzle-orm/);
  assert.match(packageJson, /@opennextjs\/cloudflare/);
  assert.match(page, /BleachwearsApp/);
  assert.match(layout, /BLEACHWEAR — Custom streetwear/);
});

test("ships the BLEACHWEAR bleach identity, installable assets and a safe Supabase catalog", async () => {
  const [manifest, migration, envExample, app, styles] = await Promise.all([
    readFile(new URL("public/manifest.webmanifest", root), "utf8"),
    readFile(new URL("supabase/migrations/20260803101430_initial_catalog.sql", root), "utf8"),
    readFile(new URL(".env.example", root), "utf8"),
    readFile(new URL("app/BleachwearsApp.tsx", root), "utf8"),
    readFile(new URL("app/globals.css", root), "utf8"),
  ]);

  assert.match(manifest, /"display": "standalone"/);
  assert.match(manifest, /"orientation": "any"/);
  assert.match(envExample, /NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY/);
  assert.match(envExample, /NEXT_PUBLIC_SUPABASE_CATALOG_ENABLED=false/);
  assert.match(migration, /enable row level security/i);
  assert.match(migration, /to anon, authenticated\s+using \(active = true\)/i);
  assert.match(migration, /grant select on table public\.products to anon, authenticated/i);
  assert.doesNotMatch(migration, /grant (insert|update|delete).* to anon/i);
  assert.match(migration, /'patchwork', 'ribbon', 'index', 'seam', 'frame', 'sample'/);
  assert.doesNotMatch(migration, /#d9ff00|halo-burn|ghost-signal|void-bloom/);

  assert.match(app, /Catalogo live/);
  assert.match(app, /NEXT_PUBLIC_SUPABASE_CATALOG_ENABLED/);
  assert.match(app, /image\/heic/);
  assert.match(app, /@\/lib\/shop\/catalog/);
  assert.match(app, /ProductSheet/);
  assert.match(app, /CheckoutView/);
  assert.match(app, /legale\/termini/);
  assert.doesNotMatch(app, /MANIFESTO_001|portal-card|ONE\s*OF\s*ONE|Orbita 01|Soft Bloom/);

  assert.match(styles, /\.home-board/);
  assert.match(styles, /safe-area-inset-bottom/);
  assert.match(styles, /100dvh/);
  assert.match(styles, /--canvas: #090909/);
  assert.match(styles, /--acid: #e7dcc4/);
  assert.match(styles, /--hot: #c47a45/);
  assert.match(styles, /--paper: #f3eee3/);
  assert.doesNotMatch(styles, /#efb53c|#c0272d|#1e4c8c/);
  assert.match(manifest, /"short_name": "BLEACHWEAR"/);
  assert.doesNotMatch(manifest, /Bleachwears|BLEACHWEARS/);
  assert.match(styles, /\.shape-patchwork/);
  assert.match(styles, /\.product-sheet/);
  assert.match(styles, /\.checkout-layout/);
  assert.match(styles, /\.legal-body/);
  assert.doesNotMatch(styles, /--mint: #a8efcf|halo-burn|#d9ff00/);

  await Promise.all([
    access(new URL("app/icon.svg", root)),
    access(new URL("app/apple-icon.tsx", root)),
    access(new URL("app/opengraph-image.tsx", root)),
    access(new URL("app/pwa-icon/[size]/route.tsx", root)),
  ]);
});

test("the checkout hint follows the catalogue threshold instead of a literal", async () => {
  const checkoutView = await readFile(new URL("app/CheckoutView.tsx", root), "utf8");

  assert.match(checkoutView, /freeShippingGap/);
  assert.doesNotMatch(checkoutView, /subtotal\s*<\s*120/);
  assert.doesNotMatch(checkoutView, /120\s*-\s*subtotal/);
});

test("prices orders on the server and keeps the orders table private", async () => {
  const [catalog, route, store, ordersMigration] = await Promise.all([
    readFile(new URL("lib/shop/catalog.ts", root), "utf8"),
    readFile(new URL("app/api/checkout/route.ts", root), "utf8"),
    readFile(new URL("lib/shop/orders.ts", root), "utf8"),
    readFile(new URL("supabase/migrations/20261109120000_orders.sql", root), "utf8"),
  ]);

  assert.match(catalog, /export const fallbackProducts/);
  assert.match(catalog, /export function priceLine/);
  assert.match(catalog, /export function computeTotals/);
  assert.match(catalog, /FREE_SHIPPING_FROM/);
  assert.match(catalog, /CUSTOM_BASE = \{ "custom-tee": 49, "custom-hoodie": 89 \}/);

  assert.match(route, /priceLine\(/);
  assert.match(route, /computeTotals\(/);
  assert.match(route, /STRIPE_SECRET_KEY/);
  assert.match(store, /SUPABASE_SERVICE_ROLE_KEY/);
  assert.doesNotMatch(route, /unitPrice\s*:\s*text\(/);

  assert.match(ordersMigration, /create table if not exists public\.orders/i);
  assert.match(ordersMigration, /enable row level security/i);
  assert.match(ordersMigration, /revoke all on public\.orders from anon, authenticated/i);
});

test("creates and verifies card payments on the server only", async () => {
  const [stripe, route, confirm, webhook, checkoutView, app, envExample] = await Promise.all([
    readFile(new URL("lib/shop/stripe.ts", root), "utf8"),
    readFile(new URL("app/api/checkout/route.ts", root), "utf8"),
    readFile(new URL("app/api/checkout/confirm/route.ts", root), "utf8"),
    readFile(new URL("app/api/stripe/webhook/route.ts", root), "utf8"),
    readFile(new URL("app/CheckoutView.tsx", root), "utf8"),
    readFile(new URL("app/BleachwearsApp.tsx", root), "utf8"),
    readFile(new URL(".env.example", root), "utf8"),
  ]);

  assert.match(stripe, /api\.stripe\.com\/v1/);
  assert.match(stripe, /createHmac\("sha256", secret\)/);
  assert.match(stripe, /timingSafeEqual/);
  assert.match(stripe, /toleranceSeconds/);
  assert.match(stripe, /\{CHECKOUT_SESSION_ID\}/);
  assert.match(stripe, /Idempotency-Key/);
  assert.match(stripe, /metadata\[order\]/);
  assert.match(route, /createCheckoutSession/);
  assert.match(route, /saveOrder/);
  assert.match(confirm, /retrieveCheckoutSession/);
  assert.match(confirm, /markOrderStatus\(orderId, "paid"/);
  assert.match(webhook, /STRIPE_WEBHOOK_SECRET/);
  assert.match(webhook, /verifyStripeSignature/);
  assert.match(envExample, /STRIPE_WEBHOOK_SECRET=/);

  /* La chiave segreta non deve mai finire nel codice che arriva al browser. */
  assert.doesNotMatch(checkoutView, /STRIPE_SECRET_KEY|api\.stripe\.com/);
  assert.doesNotMatch(app, /STRIPE_SECRET_KEY|api\.stripe\.com/);
});

test("generates icons and the social card with the BLEACHWEAR name and sizes", async () => {
  const [icon, apple, og, pwa, manifestRaw] = await Promise.all([
    readFile(new URL("app/icon.svg", root), "utf8"),
    readFile(new URL("app/apple-icon.tsx", root), "utf8"),
    readFile(new URL("app/opengraph-image.tsx", root), "utf8"),
    readFile(new URL("app/pwa-icon/[size]/route.tsx", root), "utf8"),
    readFile(new URL("public/manifest.webmanifest", root), "utf8"),
  ]);

  assert.match(icon, /BLEACHWEAR/);
  assert.match(icon, /#090909/);
  assert.match(apple, /width: 180, height: 180/);
  assert.match(og, /BLEACHWEAR/);
  assert.match(og, /width: 1200, height: 630/);
  assert.doesNotMatch(og, /Bleachwears|BLEACHWEARS/);
  assert.match(pwa, /"192": 192/);
  assert.match(pwa, /"512": 512/);
  assert.match(pwa, /maskable: 512/);

  /* Le icone dichiarate nel manifest sono quelle generate, con le misure giuste. */
  const manifest = JSON.parse(manifestRaw);
  assert.equal(manifest.name, "BLEACHWEAR — Custom streetwear");
  assert.equal(manifest.theme_color, "#090909");
  assert.deepEqual(
    manifest.icons.map((entry) => [entry.src, entry.sizes]),
    [
      ["/icon.svg", "any"],
      ["/pwa-icon/192", "192x192"],
      ["/pwa-icon/512", "512x512"],
      ["/pwa-icon/maskable", "512x512"],
    ],
  );
});

test("answers 503 from both press endpoints before spending a generation", async () => {
  /* I due endpoint non condividono il modulo, quindi il patto si controlla qui. */
  for (const path of ["app/api/bwslab/edit/route.ts", "app/api/bwslab/transform/route.ts"]) {
    const source = await readFile(new URL(path, root), "utf8");
    const guard = source.indexOf("if (!isConfigured())");

    assert.ok(guard > 0, `${path}: manca il controllo della configurazione`);
    assert.match(source, /status: 503/, `${path}: la configurazione mancante non è un 503`);
    assert.match(
      source,
      /Il generatore non è configurato su questo deploy: manca la chiave del provider\./,
      `${path}: il messaggio non dice all'utente cosa manca`,
    );
    /* Il controllo deve precedere rate limit e generazione: nessun lavoro sprecato. */
    assert.ok(
      guard < source.indexOf("takeToken("),
      `${path}: il controllo arriva dopo il rate limit`,
    );
  }
});

test("renders the legal pages with shipping data from the shared catalog", async () => {
  const [terms, shipping, privacy] = await Promise.all([
    readFile(new URL("app/legale/termini/page.tsx", root), "utf8"),
    readFile(new URL("app/legale/spedizioni-e-resi/page.tsx", root), "utf8"),
    readFile(new URL("app/legale/privacy/page.tsx", root), "utf8"),
  ]);

  assert.match(terms, /art\. 59/);
  assert.match(terms, /Diritto di recesso/);
  assert.match(shipping, /SHIPPING_METHODS/);
  assert.match(shipping, /FREE_SHIPPING_FROM/);
  assert.match(privacy, /Titolare del trattamento/);
  assert.match(privacy, /art\. 6\.1\.b GDPR/);
  assert.match(privacy, /Cookie/);
});

test("counts one generation a day and gives the slot back when it fails", async () => {
  const budget = await readFile(new URL("lib/stencil/budget.ts", root), "utf8");

  /* Un provider locale non costa: solo quelli a pagamento hanno un default. */
  assert.match(budget, /activeProvider\(\) === "local" \? 0 : 1/, "il tetto di default non è una generazione al giorno");
  assert.match(budget, /refund\(\): Promise<void>/, "la prenotazione non sa restituire il gettone");
  /* L'ammissione condivisa deve essere atomica: controllo e incremento insieme. */
  assert.match(budget, /CLAIM_SCRIPT/, "manca lo script Lua che ammette a colpo sicuro");
  assert.match(budget, /if used >= cap then/, "lo script non confronta con il tetto");
  assert.match(budget, /\[\s*"EVAL",\s*CLAIM_SCRIPT/, "lo script non viene eseguito sul contatore condiviso");
  /* La prenotazione deve poter scadere da sola: è la rete per la funzione uccisa. */
  assert.match(budget, /export const LEASE_MS/, "una prenotazione senza scadenza resta addebitata per sempre");
  assert.match(budget, /ZRANGEBYSCORE/, "nessuno script recupera le prenotazioni scadute");
  assert.match(budget, /confirm\(\): Promise<void>/, "una generazione riuscita non può confermare il gettone");
  assert.doesNotMatch(budget, /await refund\(\);\n\s*return \{ allowed: false/, "il rifiuto torna a rimediare con un rollback");
  /* Il rimborso deve colpire il giorno della prenotazione, non quello del guasto. */
  assert.doesNotMatch(budget, /dayKey\(Date\.now\(\)\)/, "il rimborso usa la data del momento: a cavallo della mezzanotte regala un gettone");
  assert.match(budget, /DECR/, "il contatore condiviso non sa scendere");
  assert.match(budget, /Math\.max\(0, entry\.count - 1\)/, "il contatore in memoria può andare sotto zero");

  for (const path of ["app/api/bwslab/edit/route.ts", "app/api/bwslab/transform/route.ts"]) {
    const source = await readFile(new URL(path, root), "utf8");
    const failure = source.indexOf("} catch (error)");

    assert.ok(failure > 0, `${path}: manca il ramo di errore`);
    assert.ok(
      source.indexOf("reservation.refund()", failure) > failure,
      `${path}: una generazione fallita resta conteggiata e costa`,
    );
  }
});

test("reuses a repeated request before spending a generation", async () => {
  for (const path of ["app/api/bwslab/edit/route.ts", "app/api/bwslab/transform/route.ts"]) {
    const source = await readFile(new URL(path, root), "utf8");
    const claim = source.indexOf("claimRequest(requestId)");

    assert.ok(claim > 0, `${path}: non legge l'identificativo della richiesta`);
    assert.ok(claim < source.indexOf("takeToken("), `${path}: il riuso arriva dopo il rate limit`);
    assert.ok(
      claim < source.indexOf("reserveGeneration("),
      `${path}: il riuso arriva dopo la prenotazione, quindi costa un gettone`,
    );
    assert.ok(source.indexOf("completeRequest(") > claim, `${path}: non conserva il risultato per il retry`);
    assert.ok(source.indexOf("failRequest(requestId)") > claim, `${path}: un errore non libera l'identificativo`);
  }
});

test("charges each press page to its own counter and prints both versions", async () => {
  const [transform, edit, status, studio] = await Promise.all([
    readFile(new URL("app/api/bwslab/transform/route.ts", root), "utf8"),
    readFile(new URL("app/api/bwslab/edit/route.ts", root), "utf8"),
    readFile(new URL("app/api/bwslab/status/route.ts", root), "utf8"),
    readFile(new URL("app/bwslab/Studio.tsx", root), "utf8"),
  ]);

  assert.match(transform, /reserveGeneration\("lab"\)/, "il laboratorio attinge al contatore della pressa");
  assert.match(edit, /reserveGeneration\("prompt"\)/, "la pressa attinge al contatore del laboratorio");
  assert.match(status, /searchParams\.get\("scope"\)/, "lo stato non distingue le due pagine");

  /* Una sola chiamata al modello, la versione cartoon la stampa il motore locale. */
  assert.match(studio, /style: "cartoon"/, "il laboratorio non produce la seconda versione");
  assert.match(studio, /Scarica cartoon/, "la seconda versione non è scaricabile");
  assert.equal(
    (studio.match(/fetch\("\/api\/bwslab\/transform"/g) ?? []).length,
    1,
    "il laboratorio fa più di una chiamata al modello",
  );
});
