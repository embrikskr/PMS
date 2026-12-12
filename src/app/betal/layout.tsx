export const metadata = { robots: { index: false, follow: false } };

/** Rammen (vertens navn i toppen, språk, bunntekst) tegnes av PayShell på hver side, som kjenner betalingen. */
export default function CheckoutLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-sand-50">{children}</div>;
}
