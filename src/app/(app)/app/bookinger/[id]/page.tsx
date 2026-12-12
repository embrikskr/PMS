import { notFound } from "next/navigation";
import { getBooking } from "@/lib/app/data";
import { BookingDetail } from "./BookingDetail";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getBooking(id)) notFound();
  return <BookingDetail id={id} />;
}
