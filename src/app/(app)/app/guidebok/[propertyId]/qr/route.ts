import QRCode from "qrcode";
import { getGuidebookService } from "@/lib/guidebook/service";
import { getLocale } from "@/i18n/server";
import { guidebookText } from "@/i18n/messages/app/guidebook";

export const runtime = "nodejs";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/**
 * Utskriftsvennlig plakat (A5/A4) med QR-kode til gjesteguiden, til å henge opp i hytta eller leiligheten.
 * Viser aldri Wi-Fi-passord eller dørkode.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ propertyId: string }> }) {
  const { propertyId } = await params;
  const svc = await getGuidebookService();
  if (!svc) return new Response("Ikke logget inn", { status: 401 });
  const g = await svc.store.getByProperty(propertyId);
  if (!g) return new Response("Fant ikke guiden", { status: 404 });
  const url = svc.shareUrl(g.shareToken);
  const svg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#0b2e30", light: "#ffffff" } });
  const t = guidebookText[await getLocale()];
  const wifi = g.facts.wifiName ? `<p class="wifi">Wi-Fi: <b>${esc(g.facts.wifiName)}</b></p>` : "";
  const html = `<!doctype html><html lang="${esc(g.language)}"><head><meta charset="utf-8"><title>${esc(g.title)} · QR</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  @page { size: A5; margin: 12mm; }
  * { box-sizing: border-box; }
  body { margin: 0; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; color: #0b2e30; background: #f6f3ee; }
  .sheet { max-width: 520px; margin: 24px auto; background: #fff; border-radius: 24px; padding: 40px 36px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,.08); }
  h1 { font-size: 28px; margin: 0 0 6px; line-height: 1.2; }
  .lead { margin: 0 0 24px; color: #4a5f60; font-size: 16px; }
  .qr svg { width: 280px; height: 280px; }
  .scan { font-weight: 600; font-size: 18px; margin: 18px 0 4px; }
  .url { font-size: 12px; color: #6b7c7d; word-break: break-all; }
  .wifi { margin-top: 18px; font-size: 15px; }
  .print { display: block; margin: 0 auto 24px; padding: 10px 18px; border-radius: 12px; border: 0; background: #0f4c4f; color: #fff; font-weight: 600; cursor: pointer; }
  @media print { body { background: #fff; } .sheet { box-shadow: none; margin: 0 auto; } .print { display: none; } }
</style></head><body>
<div class="sheet">
  <h1>${esc(g.title)}</h1>
  ${g.intro ? `<p class="lead">${esc(g.intro.length > 160 ? `${g.intro.slice(0, 157)}…` : g.intro)}</p>` : ""}
  <div class="qr">${svg}</div>
  <p class="scan">${esc(t.plus.qrScan)}</p>
  <p class="url">${esc(url)}</p>
  ${wifi}
</div>
<button class="print" onclick="window.print()">${esc(t.plus.qrPrint)}</button>
</body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-store" } });
}
