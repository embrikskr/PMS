import { notFound } from "next/navigation";
import { staffSession, taskDetail, StaffError } from "@/lib/staff/service";
import { TaskScreen } from "./TaskScreen";

export const dynamic = "force-dynamic";

export default async function StaffTask({ params, searchParams }: { params: Promise<{ taskId: string }>; searchParams: Promise<{ t?: string }> }) {
  const [{ taskId }, { t }] = await Promise.all([params, searchParams]);
  const s = staffSession(t);
  if (!s || !t) notFound();
  try {
    const d = await taskDetail(s, taskId);
    return <TaskScreen token={t} detail={JSON.parse(JSON.stringify(d))} />;
  } catch (e) {
    if (e instanceof StaffError) notFound();
    throw e;
  }
}
