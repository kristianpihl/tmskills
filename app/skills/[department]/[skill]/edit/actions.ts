"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { updateSkill } from "@/lib/skills";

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

  let changed: boolean;
  try {
    ({ changed } = await updateSkill(
      department,
      skill,
      {
        description: text(formData, "description"),
        version: text(formData, "version"),
        compatibility: text(formData, "compatibility"),
        content: text(formData, "content"),
        lastCommitId: text(formData, "lastCommitId"),
      },
      user
    ));
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Endringen ble ikke lagret. Prøv igjen.",
    };
  }

  const detailPath = `/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}`;
  revalidatePath("/skills");
  revalidatePath(detailPath);
  redirect(`${detailPath}?${changed ? "lagret=1" : "uendret=1"}`);
}
