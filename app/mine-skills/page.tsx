import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";

export const instant = false;

export default async function MySkillsPage() {
  const user = await requireUser();
  redirect(`/personer/${encodeURIComponent(user.id)}`);
}
