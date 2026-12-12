import { addonShop, CabinError } from "@/lib/cabin/service";
import { Shop } from "./Shop";

export const dynamic = "force-dynamic";

export default async function AddonShopPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  try {
    const shop = await addonShop(token);
    return <Shop token={token} {...shop} />;
  } catch (e) {
    return (
      <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center ring-1 ring-sand-200">
        <h1 className="font-display text-xl font-semibold text-fjord-900">Lenken virker ikke</h1>
        <p className="mt-2 text-sm text-muted">{e instanceof CabinError ? e.message : "Noe gikk galt."} Spør utleier om en ny lenke.</p>
      </div>
    );
  }
}
