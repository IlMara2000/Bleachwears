import { ImageResponse } from "next/og";

export const alt = "BLEACHWEAR — Custom streetwear";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/*
 * Card social generata dal codice: il nome visibile è BLEACHWEAR e la palette
 * è la stessa del sito (nero candeggio, osso), senza un PNG da rigenerare a mano.
 */
export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#090909",
          color: "#f3eee3",
          padding: "56px 64px",
          fontFamily: "Helvetica, Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 24, letterSpacing: 8, color: "#9a968c" }}>
          <span>DROP 01 / 2026</span>
          <span>ITALIA</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 118, fontWeight: 900, letterSpacing: -2, lineHeight: 0.95 }}>BLEACHWEAR</div>
          <div style={{ width: 120, height: 8, background: "#e7dcc4", margin: "28px 0" }} />
          <div style={{ fontSize: 34, color: "#cfc9ba", lineHeight: 1.35 }}>
            Candeggina su cotone, un pezzo alla volta.
          </div>
          <div style={{ fontSize: 34, color: "#cfc9ba", lineHeight: 1.35 }}>
            Fatto a mano in Italia, nessun reprint.
          </div>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 22, letterSpacing: 5, color: "#9a968c" }}>
          <span>CUSTOM STREETWEAR</span>
          <span>1 / 1</span>
        </div>
      </div>
    ),
    size,
  );
}
