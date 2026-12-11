// En skill eies enten av en avdeling (felles skill) eller av en person (personlig skill).
// I lenker og skjemaer brukes en eiernøkkel: avdelingens id, eller «@» + personens id.
//
//   Felles skill:     skills/<avdeling>/<skill>/SKILL.md     nøkkel: arkitektur
//   Personlig skill:  personer/<person>/<skill>/SKILL.md     nøkkel: @kari-hansen

export type Owner = { kind: "avdeling"; id: string } | { kind: "person"; id: string };

export const DEPARTMENT_ROOT = "skills";
export const PERSON_ROOT = "personer";

export function parseOwnerKey(raw: string): Owner {
  let key = raw;
  try {
    key = decodeURIComponent(raw);
  } catch {
    // Behold verdien som den er.
  }
  return key.startsWith("@") ? { kind: "person", id: key.slice(1) } : { kind: "avdeling", id: key };
}

export function ownerKey(owner: Owner): string {
  return owner.kind === "person" ? `@${owner.id}` : owner.id;
}

export function personKey(personId: string): string {
  return `@${personId}`;
}

export function ownerFolder(owner: Owner): string {
  return owner.kind === "person" ? `${PERSON_ROOT}/${owner.id}` : `${DEPARTMENT_ROOT}/${owner.id}`;
}

/** Eieren ut fra filstien, for eksempel «personer/kari-hansen/x/SKILL.md». */
export function ownerFromPath(path: string): Owner {
  const [root, id] = path.split("/");
  return root === PERSON_ROOT ? { kind: "person", id } : { kind: "avdeling", id };
}

export function skillHref(key: string, skill: string): string {
  return `/skills/${encodeURIComponent(key)}/${encodeURIComponent(skill)}`;
}
