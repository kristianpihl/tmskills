import Link from "next/link";
import SkillMarkdown from "@/components/skill-markdown";
import { requireUser } from "@/lib/auth";
import {
  KIND_LABEL,
  approvalBlocker,
  currentTestRun,
  getChange,
  type ChangeDetail,
  type DiffFile,
} from "@/lib/approvals";
import TestRunner from "./test-runner";
import DecisionPanel from "./decision-panel";
import SiteHeader from "@/components/site-header";

export const instant = false;

function formatDateTime(value?: string) {
  if (!value) return "Ukjent";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Ukjent";
  return new Intl.DateTimeFormat("nb-NO", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

function DiffView({ file }: { file: DiffFile }) {
  const lines = file.diff.replace(/\n$/, "").split("\n");
  return (
    <details className="diff-file" open={file.path.endsWith("SKILL.md")}>
      <summary>
        <span className={`diff-badge diff-badge-${file.status}`}>{file.status}</span>
        <code>{file.path}</code>
      </summary>
      {file.diff ? (
        <pre className="diff-body">
          {lines.map((line, index) => {
            const type = line.startsWith("@@")
              ? "hunk"
              : line.startsWith("+")
                ? "add"
                : line.startsWith("-")
                  ? "del"
                  : "ctx";
            return (
              <span key={index} className={`diff-line diff-${type}`}>
                {line || " "}
                {"\n"}
              </span>
            );
          })}
        </pre>
      ) : (
        <p className="editor-help diff-empty">
          GitLab har ikke laget sammenligningen ennå, eller filen er for stor. Last siden på nytt om litt.
        </p>
      )}
    </details>
  );
}

function Progress({ change }: { change: ChangeDetail }) {
  const run = currentTestRun(change);
  const failed = run ? run.results.some((result) => !result.passed) : false;
  const decided = change.decisions[change.decisions.length - 1];

  const steps: { label: string; status: "done" | "current" | "todo" | "failed" | "skip"; note: string }[] = [
    { label: "Sendt", status: "done", note: `${change.meta.authorName}, ${formatDateTime(change.createdAt)}` },
    change.meta.kind === "slett"
      ? { label: "Testet", status: "skip", note: "Sletting testes ikke" }
      : run
        ? {
            label: "Testet",
            status: failed ? "failed" : "done",
            note: `${run.testerName}: ${run.results.filter((r) => r.passed).length} av ${run.results.length} bestått`,
          }
        : { label: "Testet", status: change.state === "opened" ? "current" : "todo", note: "Venter på test" },
    change.state === "merged"
      ? { label: "Godkjent", status: "done", note: decided ? `${decided.byName}, ${formatDateTime(decided.at)}` : "Publisert" }
      : change.state === "closed"
        ? {
            label: decided?.decision === "trukket" ? "Trukket tilbake" : "Avvist",
            status: "failed",
            note: decided ? decided.byName : "Lukket",
          }
        : { label: "Godkjent", status: "todo", note: "Venter på en annen person" },
  ];

  return (
    <ol className="review-progress">
      {steps.map((step, index) => (
        <li key={step.label} className={`review-step review-step-${step.status}`}>
          <span className="review-step-mark" aria-hidden="true">
            {step.status === "done" ? "✓" : step.status === "failed" ? "!" : step.status === "skip" ? "–" : index + 1}
          </span>
          <span>
            <strong>{step.label}</strong>
            <span className="review-step-note">{step.note}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

export default async function ChangePage({ params, searchParams }: PageProps<"/godkjenning/[iid]">) {
  const user = await requireUser();
  const { iid: rawIid } = await params;
  const query = await searchParams;
  const iid = Number(rawIid);

  let change: ChangeDetail | null = null;
  let errorMessage: string | null = null;
  try {
    change = await getChange(iid);
  } catch (error) {
    errorMessage = error instanceof Error ? error.message : "Vi fikk ikke hentet endringen fra GitLab.";
  }

  const skillHref = change
    ? `/skills/${encodeURIComponent(change.meta.department)}/${encodeURIComponent(change.meta.skill)}`
    : "/skills";
  const isAuthor = change?.meta.authorId === user.id;
  const run = change ? currentTestRun(change) : null;
  const olderRuns = change ? change.testRuns.filter((item) => item !== run).reverse() : [];
  const lastDecision = change?.decisions[change.decisions.length - 1];

  return (
    <div className="home-shell">
      <SiteHeader user={user} current="/godkjenning" />
      <main className="page-wrap skills-page">
        <header className="page-heading">
          <div className="status-topbar">
            <Link className="back-link" href="/godkjenning">
              <span aria-hidden="true">←</span> Til godkjenning
            </Link>
          </div>
          <p className="eyebrow">GODKJENNING / NR. {rawIid}</p>
          <h1>{change ? `${KIND_LABEL[change.meta.kind]}: ${change.meta.skill}` : "Endring"}</h1>
          {change && (
            <p className="page-intro">
              {change.meta.department} · sendt av {change.meta.authorName} ({change.meta.authorRole}) ·{" "}
              {formatDateTime(change.createdAt)}
              {change.webUrl && (
                <>
                  {" · "}
                  <a href={change.webUrl} target="_blank" rel="noreferrer">
                    Se i Innersource ↗
                  </a>
                </>
              )}
            </p>
          )}
        </header>

        {errorMessage || !change ? (
          <section className="notice notice-error" role="alert">
            <span className="notice-mark" aria-hidden="true">!</span>
            <div>
              <h2>Kunne ikke hente endringen</h2>
              <p>{errorMessage}</p>
            </div>
          </section>
        ) : (
          <div className="review-layout">
            {query.sendt === "1" && change.state === "opened" && (
              <section className="notice notice-success" role="status">
                <span className="notice-mark" aria-hidden="true">✓</span>
                <div>
                  <h2>Sendt til godkjenning</h2>
                  <p>
                    {change.meta.kind === "slett"
                      ? "En annen person må godkjenne slettingen før skillen fjernes."
                      : "En annen person må teste og godkjenne endringen før den blir publisert. Del gjerne lenken til denne siden."}
                  </p>
                </div>
              </section>
            )}
            {change.state === "merged" && (
              <section className="notice notice-success" role="status">
                <span className="notice-mark" aria-hidden="true">✓</span>
                <div>
                  <h2>{change.meta.kind === "slett" ? "Slettingen er godkjent" : "Endringen er godkjent og publisert"}</h2>
                  <p>
                    {lastDecision ? `Godkjent av ${lastDecision.byName}, ${formatDateTime(lastDecision.at)}. ` : ""}
                    {change.meta.kind === "slett" ? (
                      "Skillen er fjernet fra katalogen."
                    ) : (
                      <Link href={skillHref}>Gå til skillen</Link>
                    )}
                  </p>
                </div>
              </section>
            )}
            {change.state === "closed" && (
              <section className="notice" role="status">
                <span className="notice-mark" aria-hidden="true">i</span>
                <div>
                  <h2>{lastDecision?.decision === "trukket" ? "Trukket tilbake" : "Avvist"}</h2>
                  <p>
                    {lastDecision ? `${lastDecision.byName}, ${formatDateTime(lastDecision.at)}.` : "Endringen er lukket."}
                    {lastDecision?.reason ? ` Begrunnelse: ${lastDecision.reason}` : ""}
                  </p>
                </div>
              </section>
            )}

            <Progress change={change} />

            <section className="review-section">
              <h2>Hva er endret</h2>
              {change.files.length === 0 ? (
                <p className="editor-help">GitLab har ikke laget sammenligningen ennå. Last siden på nytt om litt.</p>
              ) : (
                change.files.map((file) => <DiffView key={file.path} file={file} />)
              )}
              {change.skillMarkdown && (
                <details className="diff-file">
                  <summary>
                    <span className="diff-badge diff-badge-endret">vis</span>
                    Slik ser skillen ut etter endringen
                  </summary>
                  <article className="markdown-content review-preview">
                    <SkillMarkdown>{change.skillMarkdown.replace(/^---[\s\S]*?\n---\r?\n/, "")}</SkillMarkdown>
                  </article>
                </details>
              )}
            </section>

            {change.meta.kind !== "slett" && (
              <section className="review-section">
                <h2>Test</h2>
                {run && (
                  <div className={run.results.every((r) => r.passed) ? "test-summary test-summary-pass" : "test-summary test-summary-fail"}>
                    <strong>
                      Siste test av denne versjonen: {run.results.filter((r) => r.passed).length} av {run.results.length} bestått
                    </strong>
                    <span>
                      {" "}
                      ({run.testerName}, {formatDateTime(run.at)})
                    </span>
                    <ul>
                      {run.results.map((result) => (
                        <li key={result.index}>
                          Test {result.index + 1}: {result.passed ? "Bestått" : "Ikke bestått"}
                          {result.comment ? `. ${result.comment}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {change.state === "opened" &&
                  (change.tests.length === 0 || !change.skillMarkdown ? (
                    <p className="decision-blocker">
                      Skillen har ingen testtilfeller. Forfatteren må trekke tilbake endringen og legge inn testtilfeller.
                    </p>
                  ) : (
                    <details className="test-details" open={!run}>
                      <summary>{run ? "Test på nytt" : "Kjør testene"}</summary>
                      <TestRunner iid={change.iid} sha={change.sha} tests={change.tests} skillMarkdown={change.skillMarkdown} />
                    </details>
                  ))}
                {olderRuns.length > 0 && (
                  <details className="test-history">
                    <summary>Tidligere tester ({olderRuns.length})</summary>
                    <ul>
                      {olderRuns.map((item) => (
                        <li key={item.at}>
                          {formatDateTime(item.at)}, {item.testerName}: {item.results.filter((r) => r.passed).length} av{" "}
                          {item.results.length} bestått{item.sha !== change.sha ? " (eldre versjon)" : ""}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}
              </section>
            )}

            {change.state === "opened" && (
              <section className="review-section">
                <h2>Beslutning</h2>
                <DecisionPanel
                  iid={change.iid}
                  sha={change.sha}
                  isAuthor={isAuthor}
                  blocker={approvalBlocker(change, user)}
                  kindLabel={KIND_LABEL[change.meta.kind]}
                />
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
