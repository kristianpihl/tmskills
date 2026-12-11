import { people } from "@/config/people";

// Innloggede brukere er personene i organisasjonen. role er avdelingen personen tilhører.
export type PortalUser = {
  id: string;
  name: string;
  role: string;
  title: string;
};

export const users: PortalUser[] = people.map((person) => ({
  id: person.id,
  name: person.name,
  role: person.department,
  title: person.title,
}));

export function getUserById(id: string): PortalUser | null {
  return users.find((user) => user.id === id) ?? null;
}
