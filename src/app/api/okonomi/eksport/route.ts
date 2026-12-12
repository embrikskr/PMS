import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { exportJournal, type ExportFormat } from "@/lib/accounting/export";
import { buildJournal, unbalanced } from "@/lib/accounting/ledger";
import { loadAccounting } from "@/lib/accounting/source";
import { canManage, getCurrentOrg } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const FORMATS: ExportFormat[] = ["tripletex", "fiken", "hovedbok"];
const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** GET /api/okonomi/eksport?format=tripletex&fra=2026-11-01&til=2026-12-01[&bilag=1] → CSV */
export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const format = sp.get("format") as ExportFormat;
  const from = sp.get("fra") ?? "";
  const to = sp.get("til") ?? "";
  const start = Math.max(1, Math.min(10_000_000, Number(sp.get("bilag") ?? 1) || 1));
  if (!FORMATS.includes(format) || !ISO.test(from) || !ISO.test(to) || to <= from) {
    return NextResponse.json({ error: "Ugyldig format eller periode" }, { status: 400 });
  }

  let orgId: string | null = null;
  if (isSupabaseConfigured) {
    const org = await getCurrentOrg();
    if (!org) return NextResponse.json({ error: "Ikke innlogget" }, { status: 401 });
    if (!canManage(org.role)) return NextResponse.json({ error: "Mangler tilgang" }, { status: 403 });
    orgId = org.organization.id;
  }

  const data = await loadAccounting();
  // Fiken og Tripletex er norske regnskapssystemer med norske mva-koder.
  if (data.settings.country !== "NO" && format !== "hovedbok") {
    return NextResponse.json({ error: "Eksport til Fiken og Tripletex gjelder bare norske organisasjoner. Bruk hovedbok-formatet." }, { status: 400 });
  }
  const entries = buildJournal(data, { from, to, label: `${from}–${to}` }, start);
  const bad = unbalanced(entries);
  if (bad.length) return NextResponse.json({ error: `Bilag i ubalanse: ${bad.map((b) => b.voucher).join(", ")}` }, { status: 500 });
  const csv = exportJournal(entries, format, data.settings.accounts);

  if (orgId) {
    const db = (await createClient()) as unknown as SupabaseClient;
    const user = (await getCurrentOrg())?.user.id ?? null;
    await db.from("accounting_exports").insert({
      organization_id: orgId,
      format,
      period_start: from,
      period_end: to,
      voucher_from: entries[0]?.voucher ?? null,
      voucher_to: entries.at(-1)?.voucher ?? null,
      entries: entries.length,
      created_by: user,
    });
  }

  return new NextResponse(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="fjordly-${format}-${from}-${to}.csv"`,
      "cache-control": "no-store",
    },
  });
}
