import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { findOpenChangeSafe } from "@/lib/approvals";
import { canModify, getSkillForDelete, type SkillForDelete } from "@/lib/skills";
import DeleteForm from "./delete-form";
import SiteHeader from "@/components/site-header";

export const instant = false;

function formatDate(value?: string) {
  if (!value) return "Ikke oppgitt";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ukjent";
  return new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium" }).format(date);
}

export default async function DeleteSkillPage({
  params,
}: PageProps<"/skills/[department]/[skill]/delete">) {
  const user = await requireUser();
  const rawParams = await params;
  // Eiernøkkelen kan være «@person» og komme URL-kodet.
  const department = decodeURIComponent(rawParams.department);
  const skill = decodeURIComponent(rawParams.skill);
  const mayModify = canModify(department, user);
  const detailHref = `/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}`;

  let data: SkillForDelete | null = null;
  let errorMessage: string | null = null;
  const pending = await findOpenChangeSafe(department, skill);
  try {
    data = await getSkillForDelete(department, skill);
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Vi fikk ikke hentet skillen fra GitLab.";
  }

  // GitLab-navnet kan ha en annen rekkefølge («PIHL GRAVDAL Kristian»), så sammenlign ordene.
  const nameKey = (value: string) => value.toLowerCase().split(/\s+/).filter(Boolean).sort().join(" ");
  const isOwnSkill = data?.skill.originalAuthor
    ? nameKey(data.skill.originalAuthor) === nameKey(user.name)
    : false;

  return (
    <div className="home-shell">
      <SiteHeader user={user} current="/skills" />
      <main className="page-wrap skills-page">
        <header className="page-heading">
          <div className="status-topbar">
            <Link className="back-link" href={detailHref}>
              <span aria-hidden="true">←</span> Tilbake til skillen
            </Link>
          </div>
          <p className="eyebrow">{department} / SLETT</p>
          <h1>Slette {data?.skill.name ?? skill}?</h1>
          <p className="page-intro">
            Slettingen sendes til godkjenning. Når en annen person har godkjent den, fjernes skillen fra Innersource for alle.
          </p>
        </header>

        {!mayModify ? (
          <section className="notice notice-error" role="alert">
            <span className="notice-mark" aria-hidden="true">!</span>
            <div>
              <h2>Dette er en personlig skill</h2>
              <p>Bare eieren kan endre eller slette den. Du kan laste den ned og lage din egen variant.</p>
            </div>
          </section>
        ) : pending ? (
          <section className="notice" role="status">
            <span className="notice-mark" aria-hidden="true">i</span>
            <div>
              <h2>En endring venter allerede på godkjenning</h2>
              <p>
                Den må godkjennes eller avvises før skillen kan slettes.{" "}
                <Link href={`/godkjenning/${pending.iid}`}>Se endringen</Link>
              </p>
            </div>
          </section>
        ) : errorMessage || !data ? (
          <section className="notice notice-error" role="alert">
            <span className="notice-mark" aria-hidden="true">!</span>
            <div>
              <h2>Kunne ikke åpne skillen</h2>
              <p>{errorMessage}</p>
            </div>
          </section>
        ) : (
          <div className="delete-layout">
            <section className="notice delete-warning">
              <span className="notice-mark" aria-hidden="true">!</span>
              <div>
                <h2>Dette skjer når du sletter</h2>
                <ul>
                  <li>Slettingen må godkjennes av en annen person før den gjennomføres.</li>
                  <li>Etter godkjenning forsvinner skillen fra katalogen og kan ikke lastes ned fra portalen.</li>
                  <li>Alle som har lenket til den, får en side som ikke finnes.</li>
                  <li>
                    Kopier som allerede er lastet ned og lagt inn i Claude, Copilot eller andre verktøy,
                    blir ikke berørt.
                  </li>
                  <li>Slettingen blir en commit med navnet ditt, så det er synlig hvem som slettet den.</li>
                </ul>
                {!isOwnSkill && data.skill.originalAuthor && (
                  <p className="delete-owner">
                    Du er ikke opprinnelig forfatter. Snakk gjerne med {data.skill.originalAuthor} før du sletter.
                  </p>
                )}
              </div>
            </section>

            <dl className="skill-detail-metadata">
              <div><dt>Avdeling</dt><dd>{department}</dd></div>
              <div><dt>Opprinnelig forfatter</dt><dd>{data.skill.originalAuthor ?? "Ikke oppgitt"}</dd></div>
              <div><dt>Sist oppdatert</dt><dd>{formatDate(data.skill.updatedAt)} av {data.skill.updatedBy ?? "ukjent"}</dd></div>
              <div className="delete-files">
                <dt>Filer som slettes ({data.files.length})</dt>
                <dd>
                  <ul>
                    {data.files.map((file) => (
                      <li key={file}><code>{file}</code></li>
                    ))}
                  </ul>
                </dd>
              </div>
            </dl>

            <DeleteForm
              department={department}
              skill={skill}
              lastCommitId={data.lastCommitId}
              fileCount={data.files.length}
              cancelHref={detailHref}
            />
          </div>
        )}
      </main>
    </div>
  );
}
