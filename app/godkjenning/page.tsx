import Link from "next/link";
import { logout, requireUser } from "@/lib/auth";
import { KIND_LABEL, listChanges, type ChangeSummary } from "@/lib/approvals";

export const instant = false;

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ukjent";
  return new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function ChangeRow({ change, userId }: { change: ChangeSummary; userId: string }) {
  const own = change.meta.authorId === userId;
  return (
    <li className="change-row">
      <Link href={`/godkjenning/${change.iid}`} className="change-link">
        <span className={`change-kind change-kind-${change.meta.kind}`}>{KIND_LABEL[change.meta.kind]}</span>
        <span className="change-name">{change.meta.skill}</span>
        <span className="change-meta">
          {change.meta.department} · {change.meta.authorName}
          {own ? " (deg)" : ""} · {formatDate(change.state === "opened" ? change.createdAt : change.updatedAt)}
        </span>
        <span className="change-state">
          {change.state === "opened"
            ? own
              ? "Venter på andre"
              : "Kan behandles av deg"
            : change.state === "merged"
              ? "Godkjent"
              : "Avvist eller trukket"}
        </span>
      </Link>
    </li>
  );
}

export default async function ApprovalsPage() {
  const user = await requireUser();

  let open: ChangeSummary[] = [];
  let recent: ChangeSummary[] = [];
  let errorMessage: string | null = null;
  try {
    ({ open, recent } = await listChanges());
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Vi fikk ikke hentet endringene fra GitLab.";
  }

  const forMe = open.filter((change) => change.meta.authorId !== user.id);
  const mine = open.filter((change) => change.meta.authorId === user.id);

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
        <p className="eyebrow">TM SKILLS / GODKJENNING</p>
        <h1>Til godkjenning</h1>
        <p className="page-intro">
          Nye skills, endringer og slettinger blir publisert først når en annen person har testet og godkjent dem.
        </p>
      </header>

      {errorMessage ? (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Kunne ikke hente endringene</h2>
            <p>{errorMessage}</p>
          </div>
        </section>
      ) : (
        <div className="review-layout">
          <section className="review-section">
            <h2>Venter på deg ({forMe.length})</h2>
            {forMe.length ? (
              <ul className="change-list">
                {forMe.map((change) => (
                  <ChangeRow key={change.iid} change={change} userId={user.id} />
                ))}
              </ul>
            ) : (
              <p className="skills-empty">Ingen endringer venter på deg.</p>
            )}
          </section>

          <section className="review-section">
            <h2>Dine endringer som venter ({mine.length})</h2>
            {mine.length ? (
              <ul className="change-list">
                {mine.map((change) => (
                  <ChangeRow key={change.iid} change={change} userId={user.id} />
                ))}
              </ul>
            ) : (
              <p className="skills-empty">Du har ingen endringer som venter.</p>
            )}
          </section>

          {recent.length > 0 && (
            <section className="review-section">
              <h2>Nylig behandlet</h2>
              <ul className="change-list change-list-muted">
                {recent.map((change) => (
                  <ChangeRow key={change.iid} change={change} userId={user.id} />
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </main>
  );
}
