import Link from "next/link";
import SkillMarkdown from "@/components/skill-markdown";
import { getProject } from "@/lib/gitlab";
import { getSkill } from "@/lib/skills";
import { logout, requireUser } from "@/lib/auth";
import CopyLinkButton from "./copy-link-button";

export const instant = false;

function formatDate(value?: string) {
  if (!value) return "Ikke oppgitt";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ukjent";
  return new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium" }).format(date);
}

export default async function SkillDetailPage({
  params,
  searchParams,
}: PageProps<"/skills/[department]/[skill]">) {
  const user = await requireUser();
  const { department, skill } = await params;
  const query = await searchParams;
  const saved = query.lagret === "1";
  const unchanged = query.uendret === "1";
  const created = query.opprettet === "1";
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
          {(saved || unchanged || created) && (
            <section className="notice notice-success" role="status">
              <span className="notice-mark" aria-hidden="true">✓</span>
              <div>
                <h2>
                  {created ? "Skillen er opprettet" : saved ? "Endringene er lagret" : "Ingen endringer å lagre"}
                </h2>
                <p>
                  {created
                    ? "Skillen ligger nå i Innersource. Bruk Rediger hvis du vil finpusse teksten."
                    : saved
                      ? "Skillen er oppdatert i Innersource."
                      : "Innholdet var det samme som før, så ingenting ble endret i Innersource."}
                </p>
              </div>
            </section>
          )}

          <div className="skill-actions">
            <Link
              className="primary-link"
              href={`/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}/edit`}
            >
              Rediger <span aria-hidden="true">✎</span>
            </Link>
            <a
              className="secondary-link"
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
            <Link
              className="danger-link"
              href={`/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}/delete`}
            >
              Slett
            </Link>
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
              <dt>Opprinnelig forfatter</dt>
              <dd>{detail.originalAuthor ?? "Ikke oppgitt"}</dd>
            </div>
            <div>
              <dt>Opprettet</dt>
              <dd>{formatDate(detail.createdAt)}</dd>
            </div>
            <div>
              <dt>Sist oppdatert</dt>
              <dd>{formatDate(detail.updatedAt)}</dd>
            </div>
            <div>
              <dt>Sist oppdatert av</dt>
              <dd>{detail.updatedBy ?? "Ikke oppgitt"}</dd>
            </div>
          </dl>
          <article className="markdown-content">
            <SkillMarkdown>{detail.content}</SkillMarkdown>
          </article>
        </>
      ) : null}
    </main>
  );
}