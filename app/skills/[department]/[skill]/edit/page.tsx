import Link from "next/link";
import { logout, requireUser } from "@/lib/auth";
import { findOpenChangeSafe } from "@/lib/approvals";
import { getSkillForEdit } from "@/lib/skills";
import type { SkillForEdit } from "@/types/skill";
import SkillEditor from "./skill-editor";

export const instant = false;

export default async function EditSkillPage({
  params,
}: PageProps<"/skills/[department]/[skill]/edit">) {
  const user = await requireUser();
  const { department, skill } = await params;
  const detailHref = `/skills/${encodeURIComponent(department)}/${encodeURIComponent(skill)}`;

  let data: SkillForEdit | null = null;
  let errorMessage: string | null = null;
  const pending = await findOpenChangeSafe(department, skill);

  try {
    data = await getSkillForEdit(department, skill);
  } catch (error) {
    errorMessage =
      error instanceof Error ? error.message : "Vi fikk ikke hentet skillen fra GitLab.";
  }

  return (
    <main className="page-wrap skills-page">
      <header className="page-heading">
        <div className="status-topbar">
          <Link className="back-link" href={detailHref}>
            <span aria-hidden="true">←</span> Tilbake til skillen
          </Link>
          <div className="status-session">
            <span className="session-user">{user.name} <span>/ {user.role}</span></span>
            <form action={logout}>
              <button className="logout-button" type="submit">Logg ut</button>
            </form>
          </div>
        </div>
        <p className="eyebrow">{department} / REDIGER</p>
        <h1>{data?.skill.name ?? skill}</h1>
        <p className="page-intro">
          Endringen sendes til godkjenning. En annen person tester og godkjenner den før den blir publisert.
        </p>
      </header>

      {pending ? (
        <section className="notice" role="status">
          <span className="notice-mark" aria-hidden="true">i</span>
          <div>
            <h2>En endring venter allerede på godkjenning</h2>
            <p>
              {pending.meta.authorName} har sendt en endring av denne skillen. Den må godkjennes eller
              avvises før du kan gjøre nye endringer.{" "}
              <Link href={`/godkjenning/${pending.iid}`}>Se endringen</Link>
            </p>
          </div>
        </section>
      ) : errorMessage || !data ? (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Kunne ikke åpne skillen for redigering</h2>
            <p>{errorMessage}</p>
          </div>
        </section>
      ) : (
        <SkillEditor
          department={department}
          skill={skill}
          cancelHref={detailHref}
          lastCommitId={data.lastCommitId}
          initialTests={data.tests}
          initial={{
            description: data.skill.description,
            version: data.skill.version ?? "",
            compatibility: data.skill.compatibility ?? "",
            content: data.skill.content,
          }}
        />
      )}
    </main>
  );
}
