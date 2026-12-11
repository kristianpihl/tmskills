"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { submitChange } from "@/lib/approvals";
import { prepareSkillUpdate } from "@/lib/skills";
import type { TestCase } from "@/lib/skill-tests";

export type SaveSkillState = {
  error: string | null;
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function saveSkill(
  _previousState: SaveSkillState,
  formData: FormData
): Promise<SaveSkillState> {
  const user = await requireUser();
  const department = text(formData, "department");
  const skill = text(formData, "skill");

  let iid: number | null = null;
  try {
    let tests: TestCase[] = [];
    try {
      const parsed: unknown = JSON.parse(text(formData, "tests") || "[]");
      if (Array.isArray(parsed)) {
        tests = parsed.slice(0, 30).map((item) => ({
          prompt: typeof item?.prompt === "string" ? item.prompt : "",
          expected: typeof item?.expected === "string" ? item.expected : "",
        }));
      }
    } catch {
      throw new Error("Testtilfellene kunne ikke leses. Last siden på nytt.");
    }

    const change = await prepareSkillUpdate(department, skill, {
      description: text(formData, "description"),
      version: text(formData, "version"),
      compatibility: text(formData, "compatibility"),
      content: text(formData, "content"),
      lastCommitId: text(formData, "lastCommitId"),
      tests,
    }, user);
    if (change) iid = await submitChange(change, user);
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Endringen ble ikke lagret. Prøv igjen.",
    };
  }

  const detailPath = `/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}`;
  if (iid === null) redirect(`${detailPath}?uendret=1`);
  revalidatePath("/godkjenning");
  revalidatePath(detailPath);
  redirect(`/godkjenning/${iid}?sendt=1`);
}
