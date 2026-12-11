import Link from "next/link";
import { notFound } from "next/navigation";
import SiteHeader from "@/components/site-header";
import PeopleGrid from "@/components/people-grid";
import SkillCard from "@/components/skill-card";
import { departmentsUnder, findUnit, isDepartment, unitPath, departmentName, type OrgUnit } from "@/config/organization";
import { people, peopleIn } from "@/config/people";
import type { PortalUser } from "@/config/users";
import { getPeopleSkillStats, getSkillsByOwner } from "@/lib/skills";
import type { PersonCardData } from "@/components/person-card";
import type { Skill } from "@/types/skill";

function unitHref(unit: OrgUnit, root: OrgUnit) {
  return unit.id === root.id ? "/organisasjon" : `/organisasjon/${encodeURIComponent(unit.id)}`;
}

function Breadcrumbs({ trail }: { trail: OrgUnit[] }) {
  return (
    <nav className="breadcrumbs" aria-label="Plassering i organisasjonen">
      <ol>
        {trail.map((unit, index) => (
          <li key={unit.id}>
            {index < trail.length - 1 ? (
              <Link href={unitHref(unit, trail[0])}>{unit.name}</Link>
            ) : (
              <span aria-current="page">{unit.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

function UnitCard({ unit, root }: { unit: OrgUnit; root: OrgUnit }) {
  const departments = departmentsUnder(unit);
  const count = departments.reduce((sum, department) => sum + peopleIn(department.id).length, 0);
  const leaf = isDepartment(unit);
  return (
    <Link href={unitHref(unit, root)} className="unit-card">
      <span className="unit-card-kind">{leaf ? "Avdeling" : "Område"}</span>
      <span className="unit-card-name">{unit.name}</span>
      {unit.description && <span className="unit-card-description">{unit.description}</span>}
      <span className="unit-card-meta">
        {leaf ? "" : `${departments.length} avdelinger · `}
        {count} {count === 1 ? "person" : "personer"}
        <span aria-hidden="true" className="unit-card-arrow">→</span>
      </span>
    </Link>
  );
}

export default async function UnitView({
  unitId,
  user,
  tab,
}: {
  unitId: string;
  user: PortalUser;
  tab: "personer" | "felles";
}) {
  const unit = findUnit(unitId);
  if (!unit) notFound();
  const trail = unitPath(unitId);
  const root = trail[0];
  const leaf = isDepartment(unit);
  const parent = trail.length > 1 ? trail[trail.length - 2] : null;

  // Personer under enheten. I avdelinger henter vi også antall skills og siste endring per person.
  const unitPeople = departmentsUnder(unit).flatMap((department) => peopleIn(department.id));
  let cards: PersonCardData[] = unitPeople.map((person) => ({
    ...person,
    departmentName: departmentName(person.department),
    isMe: person.id === user.id,
  }));

  let sharedSkills: Skill[] = [];
  let errorMessage: string | null = null;
  if (leaf) {
    try {
      const [stats, skills] = await Promise.all([
        getPeopleSkillStats(unitPeople.map((person) => person.id)),
        getSkillsByOwner(unit.id),
      ]);
      sharedSkills = skills;
      cards = cards.map((card) => ({ ...card, skillCount: stats[card.id]?.count ?? 0, updatedAt: stats[card.id]?.updatedAt }));
    } catch (error) {
      errorMessage = error instanceof Error ? error.message : "Vi fikk ikke hentet skills fra GitLab.";
    }
  }

  const allPeople: PersonCardData[] = people.map((person) => ({
    ...person,
    departmentName: departmentName(person.department),
    isMe: person.id === user.id,
  }));

  return (
    <div className="home-shell">
      <SiteHeader user={user} current="/organisasjon" />
      <main className="page-wrap skills-page">
        <header className="page-heading">
          <div className="status-topbar">
            {parent ? (
              <Link className="back-link" href={unitHref(parent, root)}>
                <span aria-hidden="true">←</span> {parent.name}
              </Link>
            ) : null}
          </div>
          <Breadcrumbs trail={trail} />
          <p className="eyebrow">{leaf ? "AVDELING" : trail.length === 1 ? "ORGANISASJON" : "OMRÅDE"}</p>
          <h1>{unit.name}</h1>
          {unit.description && <p className="page-intro">{unit.description}</p>}
        </header>

        {!leaf ? (
          <div className="review-layout">
            <section className="review-section">
              <h2>{trail.length === 1 ? "Forretningsområder" : "Avdelinger"}</h2>
              <div className="unit-grid">
                {(unit.children ?? []).map((child) => (
                  <UnitCard key={child.id} unit={child} root={root} />
                ))}
              </div>
            </section>
            <section className="review-section">
              <h2>Finn en person</h2>
              <PeopleGrid
                people={trail.length === 1 ? allPeople : cards}
                showAllWhenEmpty={false}
                placeholder="Søk etter navn på person"
              />
            </section>
          </div>
        ) : (
          <div className="review-layout">
            <div className="unit-tabs" role="tablist" aria-label="Innhold i avdelingen">
              <span className="unit-tabs-label">Jeg vil se:</span>
              <Link
                role="tab"
                aria-selected={tab === "personer"}
                className={tab === "personer" ? "unit-tab active" : "unit-tab"}
                href={`/organisasjon/${encodeURIComponent(unit.id)}`}
              >
                Personer
                <span>{unitPeople.length}</span>
              </Link>
              <Link
                role="tab"
                aria-selected={tab === "felles"}
                className={tab === "felles" ? "unit-tab active" : "unit-tab"}
                href={`/organisasjon/${encodeURIComponent(unit.id)}?vis=felles`}
              >
                Felles skills
                <span>{errorMessage ? "–" : sharedSkills.length}</span>
              </Link>
            </div>

            {errorMessage && (
              <section className="notice notice-error" role="alert">
                <span className="notice-mark" aria-hidden="true">!</span>
                <div>
                  <h2>Kunne ikke hente skills</h2>
                  <p>{errorMessage}</p>
                </div>
              </section>
            )}

            {tab === "personer" ? (
              <PeopleGrid people={cards} placeholder="Søk etter navn på person" />
            ) : (
              <section className="review-section">
                <div className="section-heading-row">
                  <p className="editor-help">
                    Felles skills er laget av avdelingen og representerer hvordan hele {unit.name.toLowerCase()} jobber.
                  </p>
                  <Link className="primary-link" href={`/skills/new?eier=${encodeURIComponent(unit.id)}`}>
                    Lag felles skill <span aria-hidden="true">+</span>
                  </Link>
                </div>
                {sharedSkills.length ? (
                  <div className="skill-card-grid">
                    {sharedSkills.map((skill) => (
                      <SkillCard key={skill.path} skill={skill} />
                    ))}
                  </div>
                ) : (
                  !errorMessage && <p className="skills-empty">Avdelingen har ingen felles skills ennå.</p>
                )}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
