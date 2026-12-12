import { NextResponse, type NextRequest } from "next/server";
import { financeAccess } from "@/lib/accounting/access";
import { monthKey, parseMonth } from "@/lib/accounting/period";
import { loadAccounting } from "@/lib/accounting/source";
import { getLocale } from "@/i18n/server";
import { computeLevyMonthReport, levyReportCsv } from "@/lib/accounting/visitor-levy";

export const dynamic = "force-dynamic";

/** GET /api/okonomi/besoksbidrag?maaned=2027-01 → CSV (semikolon + BOM) per kommune og kanal. */
export async function GET(req: NextRequest) {
  const access = await financeAccess();
  if (access === "unauthenticated") return NextResponse.json({ error: "Ikke innlogget" }, { status: 401 });
  if (access === "forbidden") return NextResponse.json({ error: "Mangler tilgang" }, { status: 403 });
  const month = req.nextUrl.searchParams.get("maaned") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) return NextResponse.json({ error: "Ugyldig måned" }, { status: 400 });

  const data = await loadAccounting();
  const period = parseMonth(month, data.today);
  const report = computeLevyMonthReport(
    { properties: data.properties, bookings: data.bookings, owners: data.owners, orgVatRegistered: data.settings.vatRegistered },
    period,
    { customRules: data.compliance.customRules, channelCollects: data.compliance.channelCollects, pricesIncludeVat: data.settings.pricesIncludeVat },
  );
  return new NextResponse(levyReportCsv(report, data.settings.currency, await getLocale()), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="besoksbidrag-${monthKey(period)}.csv"`,
      "cache-control": "no-store",
    },
  });
}
