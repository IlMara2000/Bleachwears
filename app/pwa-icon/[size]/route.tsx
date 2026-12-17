import { ImageResponse } from "next/og";

/*
 * Icone PWA generate dal codice (192 / 512 / maskable): stesso sigillo B in
 * osso su nero del resto del marchio BLEACHWEAR, senza PNG da mantenere.
 * La variante maskable tiene il sigillo dentro la zona sicura centrale.
 */
const SIZES = { "192": 192, "512": 512, maskable: 512 } as const;

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string }> },
) {
  const { size } = await params;
  const pixels = SIZES[size as keyof typeof SIZES];
  if (!pixels) return new Response("Not found", { status: 404 });

  const scale = size === "maskable" ? 0.56 : 0.72;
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
          fontSize: Math.round(pixels * scale),
          fontWeight: 900,
        }}
      >
        B
      </div>
    ),
    { width: pixels, height: pixels },
  );
}
