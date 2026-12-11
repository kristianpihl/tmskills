import Link from "next/link";
import Markdown from "react-markdown";
import { getProject } from "@/lib/gitlab";
import { getSkill } from "@/lib/skills";
import { logout, requireUser } from "@/lib/auth";
import CopyLinkButton from "./copy-link-button";

export const instant = false;

export default async function SkillDetailPage({
  params,
}: PageProps<"/skills/[department]/[skill]">) {
  const user = await requireUser();
  const { department, skill } = await params;
  let detail;
  let project;
  let errorMessage: string | null = null;

  try {
    [detail, project] = await Promise.all([
      getSkill(department, skill),
      getProject(),
    ]);
  } catch (error) {
    errorMessage =
      error instanceof Error
        ? error.message
        : "Vi fikk ikke hentet denne skillen fra GitLab.";
  }

  const sourceUrl = detail && project
    ? `${project.web_url.replace(/\/+$/, "")}/-/blob/${encodeURIComponent(project.default_branch ?? "HEAD")}/${detail.path.split("/").map(encodeURIComponent).join("/")}`
    : null;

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

        {detail ? (
          <>
            <p className="eyebrow">{detail.department}</p>
            <h1>{detail.name}</h1>
            <p className="page-intro">{detail.description}</p>
          </>
        ) : (
          <>
            <p className="eyebrow">TM SKILLS / KUNNSKAP</p>
            <h1>Skill-detaljer</h1>
          </>
        )}
      </header>

      {errorMessage ? (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Kunne ikke åpne skillen</h2>
            <p>{errorMessage}</p>
          </div>
        </section>
      ) : detail && project ? (
        <>
          <div className="skill-actions">
            <a
              className="primary-link"
              href={`/api/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}/download`}
            >
              Last ned ZIP <span aria-hidden="true">↓</span>
            </a>
            <CopyLinkButton />
            {sourceUrl && (
              <a className="secondary-link" href={sourceUrl} target="_blank" rel="noreferrer">
                Åpne i Innersource <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>

          <dl className="skill-detail-metadata">
            <div>
              <dt>Versjon</dt>
              <dd>{detail.version ?? "Ikke oppgitt"}</dd>
            </div>
            <div>
              <dt>Kompatibilitet</dt>
              <dd>{detail.compatibility ?? "Ikke oppgitt"}</dd>
            </div>
            <div>
              <dt>Tillatte verktøy</dt>
              <dd>
                {detail.allowedTools?.length
                  ? detail.allowedTools.join(", ")
                  : "Ikke oppgitt"}
              </dd>
            </div>
            <div>
              <dt>Sist oppdatert</dt>
              <dd>
                {detail.updatedAt
                  ? new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium" }).format(
                      new Date(detail.updatedAt)
                    )
                  : "Ikke oppgitt"}
              </dd>
            </div>
            <div>
              <dt>Sist oppdatert av</dt>
              <dd>{detail.updatedBy ?? "Ikke oppgitt"}</dd>
            </div>
          </dl>
          <article className="markdown-content">
            <Markdown>{detail.content}</Markdown>
          </article>
        </>
      ) : null}
    </main>
  );
}