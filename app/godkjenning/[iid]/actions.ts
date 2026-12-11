"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { approveChange, recordTestRun, rejectChange } from "@/lib/approvals";
import type { TestResult } from "@/lib/skill-tests";

export type ReviewState = { error: string | null; done?: boolean };

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function errorState(error: unknown, fallback: string): ReviewState {
  return { error: error instanceof Error ? error.message : fallback };
}

export async function recordTestAction(_previous: ReviewState, formData: FormData): Promise<ReviewState> {
  const user = await requireUser();
  const iid = Number(text(formData, "iid"));
  const count = Number(text(formData, "count"));

  const results: TestResult[] = [];
  for (let index = 0; index < count && index < 50; index++) {
    const outcome = text(formData, `result-${index}`);
    if (outcome !== "bestatt" && outcome !== "ikke-bestatt") {
      return { error: `Velg Bestått eller Ikke bestått for testtilfelle ${index + 1}.` };
    }
    results.push({ index, passed: outcome === "bestatt", comment: text(formData, `comment-${index}`) });
  }

  try {
    await recordTestRun(iid, text(formData, "sha"), results, user);
  } catch (error) {
    return errorState(error, "Testresultatet ble ikke lagret.");
  }

  revalidatePath(`/godkjenning/${iid}`);
  return { error: null, done: true };
}

export async function approveAction(_previous: ReviewState, formData: FormData): Promise<ReviewState> {
  const user = await requireUser();
  const iid = Number(text(formData, "iid"));

  try {
    await approveChange(iid, text(formData, "sha"), user);
  } catch (error) {
    return errorState(error, "Endringen ble ikke godkjent.");
  }

  revalidatePath("/skills");
  revalidatePath("/godkjenning");
  redirect(`/godkjenning/${iid}?godkjent=1`);
}

export async function rejectAction(_previous: ReviewState, formData: FormData): Promise<ReviewState> {
  const user = await requireUser();
  const iid = Number(text(formData, "iid"));

  try {
    await rejectChange(iid, text(formData, "reason"), user);
  } catch (error) {
    return errorState(error, "Endringen ble ikke avvist.");
  }

  revalidatePath("/godkjenning");
  redirect(`/godkjenning/${iid}?avvist=1`);
}
