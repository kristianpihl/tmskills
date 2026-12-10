export const users = [
  { id: "kristian-pihl-gravdal", name: "Kristian Pihl Gravdal", role: "arkitektur" },
  { id: "kari-hansen", name: "Kari Hansen", role: "produktledelse" },
  { id: "ole-olsen", name: "Ole Olsen", role: "data-ai" },
  { id: "anna-nilsen", name: "Anna Nilsen", role: "sikkerhet" },
  { id: "lars-johansen", name: "Lars Johansen", role: "teamledelse" },
] as const;

export type PortalUser = (typeof users)[number];

export function getUserById(id: string): PortalUser | null {
  return users.find((user) => user.id === id) ?? null;
}