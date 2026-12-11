import Link from "next/link";
import { getDepartments, getSkillsByDepartment } from "@/lib/skills";
import { logout, requireUser } from "@/lib/auth";
import { listChanges } from "@/lib/approvals";
import type { Skill } from "@/types/skill";

export const instant = false;

type DepartmentSkills = {
  department: string;
  skills: Skill[];
};

function formatUpdatedAt(value?: string) {
  if (!value) return "Ikke oppgitt";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ukjent";

  return new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium" }).format(date);
}

function getSkillHref(skill: Skill) {
  const [, department, skillName] = skill.path.split("/");
  return `/skills/${encodeURIComponent(department)}/${encodeURIComponent(skillName)}`;
}

function SkillCard({ skill }: { skill: Skill }) {
  return (
    <article className="catalog-skill">
      <div className="catalog-skill-copy">
        <h3>
          <Link href={getSkillHref(skill)}>{skill.name}</Link>
        </h3>
        <p>{skill.description}</p>
        <Link className="catalog-skill-link" href={getSkillHref(skill)}>
          Les skill <span aria-hidden="true">→</span>
        </Link>
      </div>
      <dl className="catalog-skill-details">
        <div>
          <dt>Versjon</dt>
          <dd>{skill.version ?? "Ikke oppgitt"}</dd>
        </div>
        <div>
          <dt>Kompatibilitet</dt>
          <dd>{skill.compatibility ?? "Ikke oppgitt"}</dd>
        </div>
        <div>
          <dt>Opprinnelig forfatter</dt>
          <dd>{skill.originalAuthor ?? "Ikke oppgitt"}</dd>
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
    </article>
  );
}

export default async function SkillsPage({ searchParams }: PageProps<"/skills">) {
  const user = await requireUser();
  const query = await searchParams;
  const deletedSkill = typeof query.slettet === "string" ? query.slettet : null;
  const pendingForMe = await listChanges()
    .then(({ open }) => open.filter((change) => change.meta.authorId !== user.id).length)
    .catch(() => null);
  let departmentSkills: DepartmentSkills[] = [];
  let errorMessage: string | null = null;

  try {
    const departments = await getDepartments();
    departmentSkills = await Promise.all(
      departments.map(async (department) => ({
        department,
        skills: await getSkillsByDepartment(department),
      }))
    );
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
        <h1>Skill-katalog</h1>
        <p className="page-intro">Skills fra alle avdelinger, hentet direkte fra GitLab.</p>
        <div className="skill-actions catalog-actions">
          <Link className="primary-link" href="/skills/new">
            Lag ny skill <span aria-hidden="true">+</span>
          </Link>
          <Link className="secondary-link" href="/godkjenning">
            Til godkjenning
            {pendingForMe ? <span className="count-badge">{pendingForMe}</span> : null}
          </Link>
        </div>
      </header>

      {deletedSkill && (
        <section className="notice notice-success" role="status">
          <span className="notice-mark" aria-hidden="true">✓</span>
          <div>
            <h2>Skillen «{deletedSkill}» er slettet</h2>
            <p>Den er fjernet fra Innersource. Ved behov kan den hentes tilbake fra historikken i GitLab.</p>
          </div>
        </section>
      )}

      {errorMessage ? (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Kunne ikke hente katalogen</h2>
            <p>{errorMessage}</p>
          </div>
        </section>
      ) : departmentSkills.length === 0 ? (
        <p className="skills-empty">Ingen avdelinger eller skills er publisert ennå.</p>
      ) : (
        <div className="catalog-departments">
          {departmentSkills.map(({ department, skills }) => (
            <section
              className="catalog-department"
              key={department}
              aria-labelledby={`department-${department}`}
            >
              <header className="catalog-department-heading">
                <div>
                  <p className="eyebrow">AVDELING</p>
                  <h2 id={`department-${department}`}>{department}</h2>
                </div>
                <span className="skills-count">{skills.length}</span>
              </header>
              {skills.length > 0 ? (
                <div className="catalog-skill-list">
                  {skills.map((skill) => (
                    <SkillCard key={skill.path} skill={skill} />
                  ))}
                </div>
              ) : (
                <p className="skills-empty">
                  Denne avdelingen har ingen publiserte skills ennå.
                </p>
              )}
            </section>
          ))}
        </div>
      )}
    </main>
  );
}