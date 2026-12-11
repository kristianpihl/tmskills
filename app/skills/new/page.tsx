import Link from "next/link";
import { logout, requireUser } from "@/lib/auth";
import { getDepartments } from "@/lib/skills";
import SkillWizard from "./skill-wizard";

export const instant = false;

export default async function NewSkillPage() {
  const user = await requireUser();

  let departments: string[] = [];
  let errorMessage: string | null = null;
  try {
    departments = await getDepartments();
  } catch (error) {
    errorMessage =
      error instanceof Error ? error.message : "Vi fikk ikke hentet avdelingene fra GitLab.";
  }

  return (
    <main className="page-wrap skills-page">
      <header className="page-heading">
        <div className="status-topbar">
          <Link className="back-link" href="/skills">
            <span aria-hidden="true">←</span> Til katalogen
          </Link>
          <div className="status-session">
            <span className="session-user">{user.name} <span>/ {user.role}</span></span>
            <form action={logout}>
              <button className="logout-button" type="submit">Logg ut</button>
            </form>
          </div>
        </div>
        <p className="eyebrow">TM SKILLS / NY SKILL</p>
        <h1>Lag en ny skill</h1>
        <p className="page-intro">
          Svar på spørsmålene steg for steg. Portalen setter sammen svarene til en skill med samme
          oppsett som de andre, og du ser resultatet før den lagres i Innersource.
        </p>
      </header>

      {errorMessage ? (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Kunne ikke starte veiviseren</h2>
            <p>{errorMessage}</p>
          </div>
        </section>
      ) : (
        <SkillWizard
          departments={departments}
          defaultDepartment={departments.includes(user.role) ? user.role : departments[0] ?? user.role}
        />
      )}
    </main>
  );
}
