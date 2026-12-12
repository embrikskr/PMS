import { notFound, redirect } from "next/navigation";
import { StaffError, taskDetail } from "@/lib/staff/service";
import { currentStaff } from "@/lib/staff/session";
import { TaskScreen } from "./TaskScreen";

export const dynamic = "force-dynamic";

export default async function StaffTask({ params }: { params: Promise<{ taskId: string }> }) {
  const { taskId } = await params;
  const { session, lang } = await currentStaff();
  if (!session) redirect("/renhold");
  try {
    const d = await taskDetail(session, taskId);
    return <TaskScreen lang={lang} detail={JSON.parse(JSON.stringify(d))} />;
  } catch (e) {
    if (e instanceof StaffError) notFound();
    throw e;
  }
}
