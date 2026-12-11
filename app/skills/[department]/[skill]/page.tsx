import Link from "next/link";
import SkillMarkdown from "@/components/skill-markdown";
import { getProject } from "@/lib/gitlab";
import { canModify, getSkill, getSkillTests } from "@/lib/skills";
import { parseOwnerKey } from "@/lib/owners";
import { getPerson } from "@/config/people";
import { departmentName } from "@/config/organization";
import { findOpenChangeSafe, KIND_LABEL } from "@/lib/approvals";
import type { TestCase } from "@/lib/skill-tests";
import { requireUser } from "@/lib/auth";
import CopyLinkButton from "./copy-link-button";
import SiteHeader from "@/components/site-header";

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
  const rawParams = await params;
  // Eiernøkkelen kan være «@person» og komme URL-kodet.
  const department = decodeURIComponent(rawParams.department);
  const skill = decodeURIComponent(rawParams.skill);
  const owner = parseOwnerKey(department);
  const mayModify = canModify(department, user);
  const ownerPerson = owner.kind === "person" ? getPerson(owner.id) : null;
  const backHref = ownerPerson
    ? `/personer/${encodeURIComponent(ownerPerson.id)}`
    : `/organisasjon/${encodeURIComponent(owner.id)}?vis=felles`;
  const backLabel = ownerPerson ? ownerPerson.name : departmentName(owner.id);
  const query = await searchParams;
  const saved = query.lagret === "1";
  const unchanged = query.uendret === "1";
  const created = query.opprettet === "1";
  let detail;
  let project;
  let tests: TestCase[] = [];
  let errorMessage: string | null = null;
  const pending = await findOpenChangeSafe(department, skill);

  try {
    [detail, project, tests] = await Promise.all([
      getSkill(department, skill),
      getProject(),
      getSkillTests(department, skill).catch(() => [] as TestCase[]),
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
    <div className="home-shell">
      <SiteHeader user={user} current="/skills" />
      <main className="page-wrap skills-page">
        <header className="page-heading">
          <div className="status-topbar">
            <Link className="back-link" href={backHref}>
              <span aria-hidden="true">←</span> {backLabel}
            </Link>
          </div>

          {detail ? (
            <>
              <p className="eyebrow">
                {owner.kind === "person"
                  ? `PERSONLIG SKILL / ${getPerson(owner.id)?.name ?? owner.id}`
                  : `FELLES SKILL / ${departmentName(owner.id)}`}
              </p>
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

            {pending && (
              <section className="notice" role="status">
                <span className="notice-mark" aria-hidden="true">i</span>
                <div>
                  <h2>{KIND_LABEL[pending.meta.kind]} venter på godkjenning</h2>
                  <p>
                    {pending.meta.authorName} har sendt en {pending.meta.kind === "slett" ? "sletting" : "endring"} av
                    denne skillen. Versjonen under er den som er publisert nå.{" "}
                    <Link href={`/godkjenning/${pending.iid}`}>Se endringen</Link>
                  </p>
                </div>
              </section>
            )}

            <div className="skill-actions">
              {!mayModify ? null : pending ? (
                <Link className="primary-link" href={`/godkjenning/${pending.iid}`}>
                  Venter på godkjenning <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <Link
                  className="primary-link"
                  href={`/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}/edit`}
                >
                  Rediger <span aria-hidden="true">✎</span>
                </Link>
              )}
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
              {!pending && mayModify && (
                <Link
                  className="danger-link"
                  href={`/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}/delete`}
                >
                  Slett
                </Link>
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
            <details className="skill-tests">
              <summary>
                Testtilfeller ({tests.length})
                {tests.length === 0 && <span className="skill-tests-missing"> Mangler. Legg til ved neste endring.</span>}
              </summary>
              {tests.length > 0 && (
                <ol>
                  {tests.map((test, index) => (
                    <li key={index}>
                      <p><strong>Oppgave:</strong> {test.prompt}</p>
                      <p><strong>Et godt svar må inneholde:</strong> {test.expected}</p>
                    </li>
                  ))}
                </ol>
              )}
            </details>

            <article className="markdown-content">
              <SkillMarkdown>{detail.content}</SkillMarkdown>
            </article>
          </>
        ) : null}
      </main>
    </div>
  );
}