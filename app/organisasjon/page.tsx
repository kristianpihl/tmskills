import { organization } from "@/config/organization";
import { requireUser } from "@/lib/auth";
import UnitView from "./unit-view";

export const instant = false;

export default async function OrganizationPage() {
  const user = await requireUser();
  return <UnitView unitId={organization.id} user={user} tab="personer" />;
}
