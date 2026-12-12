import { NextResponse, type NextRequest } from "next/server";
import { financeAccess } from "@/lib/accounting/access";
import { annualReportCsv, computeAnnualReport } from "@/lib/accounting/annual";
import { loadAccounting } from "@/lib/accounting/source";
import { getLocale } from "@/i18n/server";

export const dynamic = "force-dynamic";

/** GET /api/okonomi/aarsrapport?aar=2026[&eier=<id>|own] → CSV (semikolon + BOM), titler på dashbordets språk. */
export async function GET(req: NextRequest) {
  const access = await financeAccess();
  if (access === "unauthenticated") return NextResponse.json({ error: "Ikke innlogget" }, { status: 401 });
  if (access === "forbidden") return NextResponse.json({ error: "Mangler tilgang" }, { status: 403 });
  const year = Number(req.nextUrl.searchParams.get("aar"));
  if (!Number.isInteger(year) || year < 2015 || year > 2100) return NextResponse.json({ error: "Ugyldig år" }, { status: 400 });
  const ownerId = req.nextUrl.searchParams.get("eier") || null;

  const data = await loadAccounting();
  if (ownerId && ownerId !== "own" && !data.owners.some((o) => o.id === ownerId)) return NextResponse.json({ error: "Fant ikke eier" }, { status: 404 });
  const report = computeAnnualReport(data, year, { ownerId });
  return new NextResponse(annualReportCsv(report, data.settings.currency, await getLocale()), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="aarsoppsummering-${year}.csv"`,
      "cache-control": "no-store",
    },
  });
}
