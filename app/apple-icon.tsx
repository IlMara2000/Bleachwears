import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/* Icona Apple generata: sigillo B in osso su nero candeggio, come il sito. */
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#090909",
          color: "#f3eee3",
          fontFamily: "Helvetica, Arial, sans-serif",
          fontSize: 132,
          fontWeight: 900,
        }}
      >
        B
      </div>
    ),
    size,
  );
}
