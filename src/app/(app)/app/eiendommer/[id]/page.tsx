import { notFound } from "next/navigation";
import { properties } from "@/lib/app/data";
import { PropertyDetail } from "./PropertyDetail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!properties.some((p) => p.id === id)) notFound();
  return <PropertyDetail id={id} />;
}
