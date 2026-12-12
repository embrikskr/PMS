import { SwishClient, swishConfig } from "@/lib/payments/swish";

export const runtime = "nodejs";

/** QR-kode for Swish-betaling fra PC. Tokenet er engangs og kommer fra Swish. */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!swishConfig().enabled) return Response.json({ error: "Swish er ikke satt opp" }, { status: 503 });
  if (!token || !/^[A-Za-z0-9_-]{8,64}$/.test(token)) return Response.json({ error: "Ugyldig token" }, { status: 400 });
  try {
    const png = Buffer.from(await new SwishClient().qrCode(token, 300), "base64");
    return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png", "Cache-Control": "private, max-age=300" } });
  } catch (err) {
    console.error("[swish-qr]", err);
    return Response.json({ error: "Kunne ikke lage QR-kode" }, { status: 502 });
  }
}
