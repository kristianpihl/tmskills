"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { submitChange } from "@/lib/approvals";
import { prepareSkillDelete } from "@/lib/skills";

export type DeleteSkillState = {
  error: string | null;
};

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function deleteSkillAction(
  _previousState: DeleteSkillState,
  formData: FormData
): Promise<DeleteSkillState> {
  const user = await requireUser();
  const department = text(formData, "department");
  const skill = text(formData, "skill");

  let iid: number;
  try {
    const change = await prepareSkillDelete(department, skill, {
      typedName: text(formData, "confirmName"),
      understood: formData.get("understood") === "on",
      lastCommitId: text(formData, "lastCommitId"),
    }, user);
    iid = await submitChange(change, user);
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Skillen ble ikke slettet. Prøv igjen." };
  }

  revalidatePath("/godkjenning");
  redirect(`/godkjenning/${iid}?sendt=1`);
}
