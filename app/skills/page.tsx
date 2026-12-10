import Link from "next/link";
import { getSkillsByDepartment, getDepartments } from "@/lib/skills";
import { logout, requireUser } from "@/lib/auth";
import type { Skill } from "@/types/skill";

export const instant = false;

function formatUpdatedAt(value?: string) {
  if (!value) return "Ikke oppgitt";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ukjent";

  return new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium" }).format(date);
}

function SkillList({ skills }: { skills: Skill[] }) {
  return (
    <ul className="skill-list">
      {skills.map((skill) => (
        <li className="skill-item" key={skill.path}>
          <div className="skill-item-main">
            <h3>{skill.name}</h3>
            <p>{skill.description}</p>
          </div>
          <dl className="skill-metadata">
            <div>
              <dt>Forfatter</dt>
              <dd>{skill.author}</dd>
            </div>
            <div>
              <dt>Sist oppdatert</dt>
              <dd>{formatUpdatedAt(skill.updatedAt)}</dd>
            </div>
            <div>
              <dt>Sist oppdatert av</dt>
              <dd>{skill.updatedBy ?? "Ikke oppgitt"}</dd>
            </div>
          </dl>
        </li>
      ))}
    </ul>
  );
}

export default async function SkillsPage() {
  const user = await requireUser();
  let mySkills: Skill[] = [];
  let departmentSkills: Skill[] = [];
  let errorMessage: string | null = null;

  try {
    const departments = await getDepartments();
    const departmentResults = await Promise.all(
      departments.map(async (department) => ({
        department,
        skills: await getSkillsByDepartment(department),
      }))
    );

    departmentSkills =
      departmentResults.find((result) => result.department === user.role)?.skills ?? [];

    const normalizedName = user.name.trim().toLocaleLowerCase("nb-NO");
    mySkills = departmentResults
      .flatMap((result) => result.skills)
      .filter((skill) => skill.author.trim().toLocaleLowerCase("nb-NO") === normalizedName)
      .sort((left, right) => left.name.localeCompare(right.name, "nb"));
  } catch (error) {
    errorMessage =
      error instanceof Error
        ? error.message
        : "Vi fikk ikke hentet ferdighetene fra GitLab. Prøv igjen litt senere.";
  }

  return (
    <main className="page-wrap skills-page">
      <header className="page-heading">
        <div className="status-topbar">
          <Link className="back-link" href="/">
            <span aria-hidden="true">←</span> Til forsiden
          </Link>
          <div className="status-session">
            <span className="session-user">{user.name} <span>/ {user.role}</span></span>
            <form action={logout}>
              <button className="logout-button" type="submit">Logg ut</button>
            </form>
          </div>
        </div>
        <p className="eyebrow">TM SKILLS / KUNNSKAP</p>
        <h1>Skills</h1>
        <p className="page-intro">Ferdigheter og arbeidsmåter fra GitLab.</p>
      </header>

      {errorMessage ? (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Kunne ikke hente skills</h2>
            <p>{errorMessage}</p>
          </div>
        </section>
      ) : (
        <div className="skill-sections">
          <section className="skills-section" aria-labelledby="my-skills-title">
            <div className="skills-section-heading">
              <div>
                <p className="eyebrow">DINE BIDRAG</p>
                <h2 id="my-skills-title">Mine skills</h2>
              </div>
              <span className="skills-count">{mySkills.length}</span>
            </div>
            {mySkills.length > 0 ? (
              <SkillList skills={mySkills} />
            ) : (
              <p className="skills-empty">Du har ikke publisert noen skills ennå.</p>
            )}
          </section>

          <section className="skills-section" aria-labelledby="department-skills-title">
            <div className="skills-section-heading">
              <div>
                <p className="eyebrow">{user.role.toLocaleUpperCase("nb-NO")}</p>
                <h2 id="department-skills-title">Skills i min avdeling</h2>
              </div>
              <span className="skills-count">{departmentSkills.length}</span>
            </div>
            {departmentSkills.length > 0 ? (
              <SkillList skills={departmentSkills} />
            ) : (
              <p className="skills-empty">
                Det er ingen skills publisert i avdelingen ennå.
              </p>
            )}
          </section>
        </div>
      )}
    </main>
  );
}