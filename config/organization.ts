// Organisasjonshierarkiet i portalen (prototype). Enhetene uten underenheter er avdelinger,
// og id-en deres er den samme som mappenavnet for avdelingens felles skills i Innersource.

export type OrgUnit = {
  id: string;
  name: string;
  description?: string;
  children?: OrgUnit[];
};

export const organization: OrgUnit = {
  id: "sopra-steria-norge",
  name: "Sopra Steria Norge",
  description: "Velg et forretningsområde for å finne avdelingene og personene der.",
  children: [
    {
      id: "teknologi",
      name: "Teknologi og arkitektur",
      description: "Arkitektur, data, AI og sikkerhet.",
      children: [
        { id: "arkitektur", name: "Arkitektur", description: "Løsnings-, virksomhets- og integrasjonsarkitektur." },
        { id: "data-ai", name: "Data og AI", description: "Dataplattformer, analyse og kunstig intelligens." },
        { id: "sikkerhet", name: "Sikkerhet", description: "Informasjonssikkerhet, risiko og etterlevelse." },
      ],
    },
    {
      id: "leveranse",
      name: "Leveranse og produkt",
      description: "Produktutvikling, team og prosjektgjennomføring.",
      children: [
        { id: "produktledelse", name: "Produktledelse", description: "Produktstrategi, innsikt og tjenestedesign." },
        { id: "teamledelse", name: "Teamledelse", description: "Teamledelse, smidig praksis og leveranse." },
      ],
    },
  ],
};

export function isDepartment(unit: OrgUnit): boolean {
  return !unit.children || unit.children.length === 0;
}

/** Stien fra toppen ned til enheten, for brødsmuler. Tom liste hvis enheten ikke finnes. */
export function unitPath(id: string, node: OrgUnit = organization, trail: OrgUnit[] = []): OrgUnit[] {
  const here = [...trail, node];
  if (node.id === id) return here;
  for (const child of node.children ?? []) {
    const found = unitPath(id, child, here);
    if (found.length) return found;
  }
  return [];
}

export function findUnit(id: string): OrgUnit | null {
  const path = unitPath(id);
  return path.length ? path[path.length - 1] : null;
}

export function departmentsUnder(unit: OrgUnit): OrgUnit[] {
  if (isDepartment(unit)) return [unit];
  return (unit.children ?? []).flatMap(departmentsUnder);
}

export function departmentName(id: string): string {
  return findUnit(id)?.name ?? id;
}
