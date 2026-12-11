"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { submitChange } from "@/lib/approvals";
import { prepareSkillCreate } from "@/lib/skills";
import { buildSkillMarkdown, emptyDraft, type SkillDraft } from "@/lib/skill-template";

export type CreateSkillState = {
  error: string | null;
  created?: { iid: number };
};

// Henter utkastet fra skjemaet og bruker bare feltene malen kjenner, med riktige typer.
function readDraft(raw: string): SkillDraft {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Skjemaet kunne ikke leses. Last siden på nytt og prøv igjen.");
  }
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("Skjemaet kunne ikke leses. Last siden på nytt og prøv igjen.");
  }

  const input = parsed as Record<string, unknown>;
  const draft = emptyDraft("");
  const str = (value: unknown) => (typeof value === "string" ? value.slice(0, 20_000) : "");
  const list = <T,>(value: unknown, map: (item: Record<string, unknown>) => T): T[] =>
    Array.isArray(value)
      ? value
          .slice(0, 30)
          .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
          .map(map)
      : [];

  for (const key of Object.keys(draft) as (keyof SkillDraft)[]) {
    const current = draft[key];
    if (typeof current === "string") (draft as Record<string, unknown>)[key] = str(input[key]);
  }
  draft.readOnly = input.readOnly === true;
  draft.rules = list(input.rules, (r) => ({
    title: str(r.title),
    text: str(r.text),
    before: str(r.before),
    after: str(r.after),
  }));
  draft.areas = list(input.areas, (a) => ({ title: str(a.title), text: str(a.text) }));
  draft.dimensions = list(input.dimensions, (d) => ({ name: str(d.name), question: str(d.question) }));
  draft.tests = list(input.tests, (t) => ({ prompt: str(t.prompt), expected: str(t.expected) }));

  return draft;
}

export async function createSkillAction(
  _previousState: CreateSkillState,
  formData: FormData
): Promise<CreateSkillState> {
  const user = await requireUser();
  const raw = formData.get("draft");

  try {
    const draft = readDraft(typeof raw === "string" ? raw : "");
    if (!draft.title.trim() || !draft.whatItDoes.trim() || !draft.role.trim()) {
      return { error: "Tittel, hva skillen gjør og rolle må fylles ut." };
    }

    // Markdown bygges på serveren fra samme mal, slik at strukturen alltid blir lik.
    const change = await prepareSkillCreate(draft.department, buildSkillMarkdown(draft), draft.tests, user);
    const iid = await submitChange(change, user);
    revalidatePath("/godkjenning");
    return { error: null, created: { iid } };
  } catch (error) {
    return {
      error: error instanceof Error ? error.message : "Skillen ble ikke opprettet. Prøv igjen.",
    };
  }
}
