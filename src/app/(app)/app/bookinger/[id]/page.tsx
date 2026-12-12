import { notFound } from "next/navigation";
import { getRepo } from "@/lib/data";
import { BookingDetail } from "./BookingDetail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await (await getRepo()).getBooking(id))) notFound();
  return <BookingDetail id={id} />;
}
