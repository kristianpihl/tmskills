import Link from "next/link";
import { getProject } from "@/lib/gitlab";
import { logout, requireUser } from "@/lib/auth";

export const instant = false;

function formatLastActivity(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ukjent";

  return new Intl.DateTimeFormat("nb-NO", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

export default async function StatusPage() {
  const user = await requireUser();
  let project;
  let errorMessage: string | null = null;

  try {
    project = await getProject();
  } catch (error) {
    errorMessage =
      error instanceof Error
        ? error.message
        : "Noe gikk galt da prosjektstatusen skulle hentes.";
  }

  return (
    <main className="page-wrap">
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
        <p className="eyebrow">TM SKILLS / PROSJEKT</p>
        <h1>Prosjektstatus</h1>
        <p className="page-intro">Oppdatert informasjon direkte fra GitLab.</p>
      </header>
      {errorMessage ? (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Kunne ikke hente prosjektstatus</h2>
            <p>{errorMessage}</p>
          </div>
        </section>
      ) : project ? (
        <section className="project-panel" aria-labelledby="project-name">
          <div className="project-panel-heading">
            <div>
              <p className="eyebrow">GITLAB-PROSJEKT</p>
              <h2 id="project-name">{project.name}</h2>
              <p className="project-path">{project.path_with_namespace}</p>
            </div>
            <a
              className="text-link"
              href={project.web_url}
              target="_blank"
              rel="noreferrer"
            >
              Åpne i GitLab <span aria-hidden="true">↗</span>
            </a>
          </div>

          {project.description && (
            <p className="project-description">{project.description}</p>
          )}

          <dl className="project-stats">
            <div>
              <dt>Synlighet</dt>
              <dd>
                {project.visibility === "private"
                  ? "Privat"
                  : project.visibility === "internal"
                    ? "Intern"
                    : "Offentlig"}
              </dd>
            </div>
            <div>
              <dt>Standardgren</dt>
              <dd>{project.default_branch ?? "Ikke angitt"}</dd>
            </div>
            <div>
              <dt>Åpne saker</dt>
              <dd>{project.open_issues_count}</dd>
            </div>
            <div>
              <dt>Sist aktiv</dt>
              <dd>{formatLastActivity(project.last_activity_at)}</dd>
            </div>
          </dl>
        </section>
      ) : (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Kunne ikke hente prosjektstatus</h2>
            <p>Noe gikk galt da prosjektstatusen skulle hentes.</p>
          </div>
        </section>
      )}
    </main>
  );
}
