import { DEFAULT_ACCOUNTS } from "./accounts";
import { addDays } from "./period";
import type { AccountingSettings, AcctExpense, ExpenseCategory, Owner, OwnerAgreement } from "./types";

/** Kommunenummer for demo-eiendommene (2024-inndeling). */
export const DEMO_MUNICIPALITIES: Record<string, { code: string; name: string }> = {
  Balestrand: { code: "4640", name: "Sogndal" },
  Bergen: { code: "4601", name: "Bergen" },
  Oslo: { code: "0301", name: "Oslo" },
  Trysil: { code: "3421", name: "Trysil" },
  Reine: { code: "1874", name: "Moskenes" },
  Tromsø: { code: "5501", name: "Tromsø" },
  Øyer: { code: "3440", name: "Øyer" },
  Svolvær: { code: "1865", name: "Vågan" },
  Geiranger: { code: "1525", name: "Stranda" },
};

const base: OwnerAgreement = {
  commissionPercent: 20,
  commissionBase: "accommodation",
  cleaningFeeTo: "manager",
  channelFeesBorneBy: "owner",
  expenseMarkupPercent: 0,
  monthlyFee: 0,
  recognition: "checkout",
  payoutDay: 10,
  validFrom: "2025-01-01",
  model: "agent",
};

export function demoOwners(): Owner[] {
  return [
    {
      id: "o1",
      name: "Sarah Mitchell",
      kind: "person",
      email: "sarah.mitchell@example.com",
      phone: "+47 900 11 222",
      orgNumber: null,
      bankAccount: "1503.12.34567",
      address: "Sjøvegen 4, 6899 Balestrand",
      portalAccess: true,
      vatRegistered: false,
      agreement: { ...base, commissionPercent: 20, expenseMarkupPercent: 10, notes: "Eier bruker hytta i påsken hvert år." },
      createdAt: "2025-02-01",
    },
    {
      id: "o2",
      name: "Daniel Weber",
      kind: "person",
      email: "daniel.weber@example.com",
      phone: "+47 900 22 333",
      orgNumber: null,
      bankAccount: "1206.44.55667",
      address: "Thorvald Meyers gate 70, 0552 Oslo",
      portalAccess: true,
      vatRegistered: false,
      agreement: { ...base, commissionPercent: 18, commissionBase: "net_of_channel_fees", recognition: "checkout", payoutDay: 15, validFrom: "2025-06-01" },
      createdAt: "2025-05-20",
    },
    {
      id: "o3",
      name: "Alpine Homes AS",
      kind: "company",
      email: "post@alpinehomes.example.com",
      phone: "+47 62 00 11 22",
      orgNumber: "912 345 678",
      bankAccount: "9710.05.12345",
      address: "Storvegen 12, 2420 Trysil",
      portalAccess: false,
      vatRegistered: true,
      agreement: { ...base, commissionPercent: 15, commissionBase: "gross", monthlyFee: 49_900, expenseMarkupPercent: 5, payoutDay: 5 },
      createdAt: "2024-11-01",
    },
    {
      id: "o4",
      name: "Arctic Stays AS",
      kind: "company",
      email: "regnskap@arcticstays.example.no",
      phone: "+47 77 00 99 88",
      orgNumber: "923 456 789",
      bankAccount: "4750.22.98765",
      address: "Storgata 88, 9008 Tromsø",
      portalAccess: true,
      vatRegistered: true,
      agreement: { ...base, commissionPercent: 22, commissionBase: "accommodation_cleaning", cleaningFeeTo: "owner", channelFeesBorneBy: "manager", recognition: "nights", payoutDay: 10 },
      createdAt: "2025-09-15",
    },
    {
      id: "o5",
      name: "Laura Bennett",
      kind: "person",
      email: "laura.bennett@example.com",
      phone: "+47 900 55 666",
      orgNumber: null,
      bankAccount: "3000.11.22334",
      address: "Hafjellvegen 3, 2636 Øyer",
      portalAccess: false,
      vatRegistered: false,
      agreement: { ...base, commissionPercent: 20, payoutDay: 10 },
      createdAt: "2025-10-01",
    },
  ];
}

/** Eiernavn i demo-eiendommene → eier-id. */
export const DEMO_OWNER_BY_NAME: Record<string, string> = {
  "Sarah Mitchell": "o1",
  "Daniel Weber": "o2",
  "Alpine Homes": "o3",
  "Alpine Homes AS": "o3",
  "Arctic Stays AS": "o4",
  "Laura Bennett": "o5",
};

export const DEMO_SETTINGS: AccountingSettings = {
  orgName: "Nordic Hosts AS",
  orgNumber: "999 888 777",
  country: "NO",
  currency: "NOK",
  vatRegistered: true,
  pricesIncludeVat: true,
  accounts: DEFAULT_ACCOUNTS,
};

/** Kategorinavn i dashboardets demo-utgifter → regnskapskategori. */
export const CATEGORY_FROM_LABEL: Record<string, ExpenseCategory> = {
  Renhold: "cleaning",
  Linservice: "cleaning",
  Strøm: "utilities",
  Vedlikehold: "maintenance",
  Brøyting: "maintenance",
  Forbruksvarer: "supplies",
  Fellesutgifter: "other",
  Forsikring: "insurance",
  Programvare: "software",
};

/** Ekstra utgifter tilbake i tid, så oppgjør og mva-rapport har noe å vise. */
export function demoHistoricExpenses(today: string, propertyIds: string[]): AcctExpense[] {
  const out: AcctExpense[] = [];
  const vat = (amount: number) => Math.round(amount - amount / 1.25);
  let n = 0;
  // Demo-bookingene starter fire uker tilbake, så utgiftene holdes innenfor samme vindu.
  for (let back = 1; back <= 1; back++) {
    const monthStart = addDays(today, -27);
    propertyIds.forEach((pid, i) => {
      const strom = 180_000 + ((i * 37_000 + back * 21_000) % 260_000);
      out.push({ id: `dx${++n}`, date: addDays(monthStart, 3 + i), propertyId: pid, category: "utilities", description: "Strøm og nettleie", vendor: "Tibber", amount: strom, vatAmount: vat(strom), billableToOwner: true, hasReceipt: true });
      if ((i + back) % 3 === 0) {
        const amt = 240_000 + i * 45_000;
        out.push({ id: `dx${++n}`, date: addDays(monthStart, 9 + i), propertyId: pid, category: "maintenance", description: ["Bytte av blandebatteri", "Service varmepumpe", "Ny oppvaskmaskin, montering", "Maling av terrasse"][(i + back) % 4], vendor: "Lokal håndverker", amount: amt, vatAmount: vat(amt), billableToOwner: true, hasReceipt: (i + back) % 2 === 0 });
      }
    });
    const sw = 149_000;
    out.push({ id: `dx${++n}`, date: addDays(monthStart, 1), propertyId: null, category: "software", description: "Northyhost Pro abonnement", vendor: "Northyhost", amount: sw, vatAmount: vat(sw), billableToOwner: false, hasReceipt: true });
    const ins = 320_000;
    out.push({ id: `dx${++n}`, date: addDays(monthStart, 12), propertyId: null, category: "insurance", description: "Ansvarsforsikring utleie", vendor: "Gjensidige", amount: ins, vatAmount: 0, billableToOwner: false, hasReceipt: true });
  }
  return out;
}
