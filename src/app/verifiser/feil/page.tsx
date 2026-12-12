export default function VerifyError() {
  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center ring-1 ring-sand-200">
      <h1 className="font-display text-xl font-semibold text-fjord-900">Innloggingen ble ikke fullført</h1>
      <p className="mt-2 text-sm text-muted">Gå tilbake til lenken du fikk fra utleier og prøv igjen. Lenken virker til den er brukt.</p>
    </div>
  );
}
