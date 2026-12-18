import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";

export const alt = "BLEACHWEAR — Capi dipinti a mano";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/*
 * Card social con il marchio vero: BW arancione con colata di candeggina
 * sulla B e schizzi sulla W (public/logo.png, da logo-bw-square.png),
 * nel cerchio scuro, accanto al nome BLEACHWEAR.
 */
export default async function OpenGraphImage() {
  const logo = await readFile(path.join(process.cwd(), "public", "logo.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          background: "#090909",
          color: "#f3eee3",
          padding: "56px 64px",
          fontFamily: "Helvetica, Arial, sans-serif",
        }}
      >
        <div
          style={{
            width: 340,
            height: 340,
            flexShrink: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            borderRadius: "50%",
            background: "#211d1a",
            border: "2px solid rgba(243,238,227,0.22)",
          }}
        >
          <img src={logoSrc} alt="" width={300} height={300} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginLeft: 56 }}>
          <div style={{ fontSize: 24, letterSpacing: 8, color: "#a49e92" }}>DROP 01 / 2026</div>
          <div style={{ fontSize: 92, fontWeight: 900, letterSpacing: -2, lineHeight: 0.95, marginTop: 18 }}>BLEACHWEAR</div>
          <div style={{ width: 120, height: 8, background: "#e7dcc4", margin: "28px 0" }} />
          <div style={{ fontSize: 32, color: "#cfc9ba", lineHeight: 1.35 }}>
            Candeggina su cotone, un pezzo alla volta.
          </div>
          <div style={{ fontSize: 32, color: "#cfc9ba", lineHeight: 1.35 }}>
            Fatto a mano in Italia, nessun reprint.
          </div>
        </div>
      </div>
    ),
    size,
  );
}
