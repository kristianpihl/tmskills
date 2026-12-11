import { requireUser } from "@/lib/auth";
import UnitView from "../unit-view";

export const instant = false;

export default async function UnitPage({ params, searchParams }: PageProps<"/organisasjon/[unit]">) {
  const user = await requireUser();
  const { unit } = await params;
  const query = await searchParams;
  return <UnitView unitId={decodeURIComponent(unit)} user={user} tab={query.vis === "felles" ? "felles" : "personer"} />;
}
