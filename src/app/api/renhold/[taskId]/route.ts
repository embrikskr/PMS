import { staffRoute } from "@/lib/staff/http";
import { applyStaffAction, StaffError, type StaffAction } from "@/lib/staff/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
/** Spørsmål kan vente på et AI-svar. */
export const maxDuration = 60;

/**
 * Vaskeappen: handlinger på én oppgave (start, sjekkliste, bilde, avvik, spørsmål, ferdig).
 * Tilgang med vaskerens personlige lenke (cookie). Oppgaven må være tildelt vaskeren.
 */
export async function POST(req: Request, { params }: { params: Promise<{ taskId: string }> }) {
  return staffRoute(req, {}, async (s) => {
    const { taskId } = await params;
    let action: StaffAction;
    try {
      action = ((await req.json()) as { action: StaffAction }).action;
    } catch {
      throw new StaffError("Ugyldig forespørsel");
    }
    return applyStaffAction(s, taskId, action);
  });
}
