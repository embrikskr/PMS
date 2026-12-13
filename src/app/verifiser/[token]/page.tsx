import { CheckCircle2, ShieldAlert } from "lucide-react";
import { IdentityError, isIdentityDemo, publicVerification } from "@/lib/identity/service";
import { MethodButtons } from "./MethodButtons";

export const dynamic = "force-dynamic";

const fmt = (iso: string) => new Date(iso).toLocaleDateString("nb-NO", { weekday: "long", day: "numeric", month: "long" });

export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let v: Awaited<ReturnType<typeof publicVerification>>;
  try {
    v = await publicVerification(token);
  } catch (e) {
    return <Message title="Lenken virker ikke" text={e instanceof IdentityError ? e.message : "Noe gikk galt."} />;
  }
  const done = v.status === "verified" || v.status === "manual";
  return (
    <div className="mx-auto max-w-md">
      {v.property?.image && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={v.property.image} alt="" className="mb-6 h-40 w-full rounded-2xl bg-[linear-gradient(135deg,#c1d3eb,#22426d)] object-cover" />
      )}
      {done ? (
        <div className="rounded-2xl bg-white p-6 text-center ring-1 ring-sand-200">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <h1 className="mt-3 font-display text-2xl font-semibold text-fjord-900">Takk, {v.firstName}!</h1>
          <p className="mt-2 text-sm text-muted">Identiteten din er bekreftet. Du får dørkoden og veibeskrivelsen før ankomst.</p>
        </div>
      ) : (
        <>
          <h1 className="font-display text-2xl font-semibold text-fjord-900">Hei {v.firstName}, bekreft hvem du er</h1>
          <p className="mt-2 text-sm text-muted">
            {v.property ? `Utleier av ${v.property.name}` : "Utleier"} ber alle gjester bekrefte identiteten sin før innsjekk
            {v.checkIn ? ` ${fmt(v.checkIn)}` : ""}. Det tar under ett minutt med BankID.
          </p>
          {v.error && (
            <p className="mt-4 flex items-start gap-2 rounded-xl bg-sol-50 p-3 text-sm text-sol-600">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              {v.error}
            </p>
          )}
          <MethodButtons token={token} preferred={v.property?.country ?? "NO"} demo={isIdentityDemo()} />
          <p className="mt-6 text-xs text-muted">Har du ikke nordisk BankID eller MitID? Svar på meldingen fra utleier, så sjekker de legitimasjonen ved ankomst.</p>
        </>
      )}
    </div>
  );
}

function Message({ title, text }: { title: string; text: string }) {
  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center ring-1 ring-sand-200">
      <h1 className="font-display text-xl font-semibold text-fjord-900">{title}</h1>
      <p className="mt-2 text-sm text-muted">{text}</p>
    </div>
  );
}
