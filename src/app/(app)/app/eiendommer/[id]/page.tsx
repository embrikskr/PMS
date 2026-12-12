import { notFound } from "next/navigation";
import { getRepo } from "@/lib/data";
import { PropertyDetail } from "./PropertyDetail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await (await getRepo()).getProperty(id))) notFound();
  return <PropertyDetail id={id} />;
}
