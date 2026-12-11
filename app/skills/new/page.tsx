import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { departmentsUnder, organization } from "@/config/organization";
import { personKey } from "@/lib/owners";
import SkillWizard from "./skill-wizard";
import SiteHeader from "@/components/site-header";

export const instant = false;

export default async function NewSkillPage({ searchParams }: PageProps<"/skills/new">) {
  const user = await requireUser();
  const query = await searchParams;

  const departments = departmentsUnder(organization).map((unit) => ({ id: unit.id, name: unit.name }));
  const myKey = personKey(user.id);

  // ?eier=@meg eller ?eier=<avdeling> forhåndsvelger hvem skillen skal tilhøre.
  const requested = typeof query.eier === "string" ? decodeURIComponent(query.eier) : null;
  const forcedOwner =
    requested === myKey ? myKey : requested && departments.some((d) => d.id === requested) ? requested : null;

  const backHref = forcedOwner && !forcedOwner.startsWith("@")
    ? `/organisasjon/${encodeURIComponent(forcedOwner)}?vis=felles`
    : "/mine-skills";

  return (
    <div className="home-shell">
      <SiteHeader user={user} />
      <main className="page-wrap skills-page">
        <header className="page-heading">
          <div className="status-topbar">
            <Link className="back-link" href={backHref}>
              <span aria-hidden="true">←</span> Tilbake
            </Link>
          </div>
          <p className="eyebrow">TM SKILLS / NY SKILL</p>
          <h1>Lag en ny skill</h1>
          <p className="page-intro">
            Svar på spørsmålene steg for steg. Portalen setter sammen svarene til en skill med samme
            oppsett som de andre, og du ser resultatet før den sendes til godkjenning.
          </p>
        </header>

        <SkillWizard
          departments={departments}
          defaultDepartment={departments.some((d) => d.id === user.role) ? user.role : departments[0].id}
          personalKey={myKey}
          forcedOwner={forcedOwner}
        />
      </main>
    </div>
  );
}
