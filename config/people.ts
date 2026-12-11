// Personene i portalen (prototype, fiktive navn utenom demobrukeren). Alle kan logge inn.
// department er id-en til avdelingen i organisasjonshierarkiet.

export type Person = {
  id: string;
  name: string;
  title: string;
  department: string;
};

export const people: Person[] = [
  { id: "kristian-pihl-gravdal", name: "Kristian Pihl Gravdal", title: "Teknologileder", department: "arkitektur" },
  { id: "ingrid-solberg", name: "Ingrid Solberg", title: "Løsningsarkitekt", department: "arkitektur" },
  { id: "martin-haugen", name: "Martin Haugen", title: "Virksomhetsarkitekt", department: "arkitektur" },
  { id: "sofie-lunde", name: "Sofie Lunde", title: "Integrasjonsarkitekt", department: "arkitektur" },
  { id: "jonas-berg", name: "Jonas Berg", title: "Skyarkitekt", department: "arkitektur" },

  { id: "ole-olsen", name: "Ole Olsen", title: "Teknologileder data og AI", department: "data-ai" },
  { id: "emma-bakke", name: "Emma Bakke", title: "Dataingeniør", department: "data-ai" },
  { id: "henrik-moe", name: "Henrik Moe", title: "AI-ingeniør", department: "data-ai" },
  { id: "nora-strand", name: "Nora Strand", title: "Dataforvalter", department: "data-ai" },
  { id: "sander-lie", name: "Sander Lie", title: "Maskinlæringsingeniør", department: "data-ai" },

  { id: "anna-nilsen", name: "Anna Nilsen", title: "Teknologileder sikkerhet", department: "sikkerhet" },
  { id: "thomas-aas", name: "Thomas Aas", title: "Sikkerhetsrådgiver", department: "sikkerhet" },
  { id: "maria-eide", name: "Maria Eide", title: "Sikkerhetsanalytiker", department: "sikkerhet" },
  { id: "eirik-dahl", name: "Eirik Dahl", title: "Penetrasjonstester", department: "sikkerhet" },

  { id: "kari-hansen", name: "Kari Hansen", title: "Produktleder", department: "produktledelse" },
  { id: "silje-vik", name: "Silje Vik", title: "Produkteier", department: "produktledelse" },
  { id: "andreas-holm", name: "Andreas Holm", title: "Tjenestedesigner", department: "produktledelse" },
  { id: "ida-ruud", name: "Ida Ruud", title: "Forretningsanalytiker", department: "produktledelse" },

  { id: "lars-johansen", name: "Lars Johansen", title: "Teamleder", department: "teamledelse" },
  { id: "camilla-naess", name: "Camilla Næss", title: "Smidig coach", department: "teamledelse" },
  { id: "petter-foss", name: "Petter Foss", title: "Leveranseleder", department: "teamledelse" },
  { id: "hanna-lund", name: "Hanna Lund", title: "Prosjektleder", department: "teamledelse" },
];

export function getPerson(id: string): Person | null {
  return people.find((person) => person.id === id) ?? null;
}

export function peopleIn(department: string): Person[] {
  return people
    .filter((person) => person.department === department)
    .sort((a, b) => a.name.localeCompare(b.name, "nb"));
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

const AVATAR_COLORS = ["#e3f3cf", "#e8eef9", "#fbe4ef", "#fff1d6", "#e2f4f1", "#efe7fb"];

export function avatarColor(id: string): string {
  let hash = 0;
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
