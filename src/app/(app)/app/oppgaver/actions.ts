"use server";
/**
 * Server actions for renhold i /app/oppgaver: vaskere og lenker, avvik, vaskerapporter og utbetaling.
 * Organisasjonen hentes fra innloggingen (bare ledere). Demo: demo-organisasjonen.
 */
import { revalidatePath } from "next/cache";
import { reportError } from "@/lib/observability";
import { requireOpsOrg } from "@/lib/ops/auth";
import * as host from "@/lib/staff/host";
import * as coordination from "@/lib/staff/coordination";
import { ensureAssignments, notifyCleaners } from "@/lib/staff/notify";
import type { PropertyCleaning } from "@/lib/staff/store";
import { StaffError } from "@/lib/staff/service";
import { UnauthorizedError } from "@/lib/payments/auth";
import { isLocale } from "@/i18n/config";
import { tasksText } from "@/i18n/messages/app/tasks";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

async function run<T>(fn: (orgId: string) => Promise<T>, refresh = false): Promise<Result<T>> {
  try {
    const { orgId } = await requireOpsOrg();
    const data = await fn(orgId);
    if (refresh) revalidatePath("/app", "layout");
    return { ok: true, data };
  } catch (err) {
    if (err instanceof StaffError || err instanceof UnauthorizedError) return { ok: false, error: err.message };
    await reportError(err, { area: "other" });
    return { ok: false, error: "Noe gikk galt. Prøv igjen." };
  }
}

/** Alt fanene Vaskere, Avvik og Rapporter trenger. */
export async function loadCleaningAction() {
  return run(async (orgId) => {
    const [admin, issues, proofs, messages] = await Promise.all([host.cleanerAdmin(orgId), host.listIssues(orgId), host.recentProofs(orgId), coordination.listCleaningMessages(orgId)]);
    return { ...admin, issues, proofs, messages };
  });
}

/** Svar på spørsmål fra vaskeren. Uten tekst brukes forslaget fra AI. */
export async function answerCleanerAction(id: string, text?: string) {
  return run((orgId) => coordination.answerQuestion(orgId, id, typeof text === "string" ? text : undefined));
}

export async function dismissCleaningMessageAction(id: string) {
  return run((orgId) => coordination.dismissCleaningMessage(orgId, id));
}

export async function approveReminderAction(id: string) {
  return run((orgId) => coordination.approveReminder(orgId, id));
}

export async function saveCleanerAction(input: host.CleanerInput) {
  return run((orgId) => host.saveCleaner(orgId, input), true);
}

export async function removeCleanerAction(cleanerId: string) {
  return run((orgId) => host.removeCleaner(orgId, cleanerId));
}

export async function newCleanerLinkAction(cleanerId: string) {
  return run((orgId) => host.newCleanerLink(orgId, cleanerId));
}

export async function revokeCleanerLinkAction(cleanerId: string) {
  return run((orgId) => host.revokeCleanerLink(orgId, cleanerId));
}

export async function emailCleanerLinkAction(cleanerId: string) {
  return run((orgId) => host.emailCleanerLink(orgId, cleanerId));
}

export async function savePropertyCleaningAction(propertyId: string, patch: Partial<Pick<PropertyCleaning, "cleanerId" | "ratePerClean" | "cleanerNote" | "doorCode">>) {
  return run(async (orgId) => {
    const saved = await host.savePropertyCleaning(orgId, propertyId, patch);
    // Ny fast vasker: gi ventende vaskeoppgaver uten vasker til hen med en gang.
    const assigned = patch.cleanerId ? await ensureAssignments(orgId) : 0;
    return { saved, assigned };
  }, Boolean(patch.cleanerId));
}

export async function setIssueResolvedAction(issueId: string, resolved: boolean) {
  return run((orgId) => host.setIssueResolved(orgId, issueId, resolved));
}

export async function createFollowupTaskAction(issueId: string, input: { assignee?: string; due?: string } = {}) {
  return run((orgId) => host.createFollowupTask(orgId, issueId, input), true);
}

export async function taskProofAction(taskId: string) {
  return run((orgId) => host.taskProof(orgId, taskId));
}

export async function bookingProofAction(bookingId: string) {
  return run((orgId) => host.cleaningProofForBooking(orgId, bookingId));
}

/** `locale` og `currency` gjelder bare tekstene i CSV-filen (kolonneoverskrifter på språket til den som laster ned). */
export async function payoutsAction(month: string, locale?: string, currency?: string) {
  const labels = isLocale(locale) ? tasksText[locale].payouts.csv : undefined;
  return run((orgId) => host.payoutOverview(orgId, month, { labels, currency: currency?.slice(0, 8) }));
}

/** Kalles litt etter at verten har flyttet eller tildelt oppgaver, så vaskeren får beskjed uten å vente på cron. */
export async function notifyCleanersNowAction() {
  return run((orgId) => notifyCleaners(orgId));
}
