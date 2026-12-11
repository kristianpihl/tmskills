import "server-only";

import { gitlabMessage, gitlabProjectApiFetch, gitlabProjectApiSend } from "@/lib/gitlab";
import { getDefaultBranch, readRepositoryFile, type ChangeKind, type PreparedChange } from "@/lib/skills";
import { ownerFolder, parseOwnerKey } from "@/lib/owners";
import { TESTS_FILE, parseTests, type TestCase, type TestResult, type TestRun } from "@/lib/skill-tests";

// Alle endringer fra portalen blir en merge request i GitLab, merket med en skjult markør i beskrivelsen.
// Først når den godkjennes, flettes den inn i hovedgrenen og blir synlig i katalogen.
const META_MARKER = "tm-skills-portal";
const TEST_MARKER = "tm-skills-test";
const DECISION_MARKER = "tm-skills-decision";

export type PortalUserRef = { id: string; name: string; role: string };

export type ChangeMeta = {
  kind: ChangeKind;
  department: string;
  skill: string;
  authorId: string;
  authorName: string;
  authorRole: string;
};

export type Decision = {
  decision: "godkjent" | "avvist" | "trukket";
  byId: string;
  byName: string;
  reason: string;
  at: string;
};

export type ChangeState = "opened" | "merged" | "closed";

export type ChangeSummary = {
  iid: number;
  title: string;
  state: ChangeState;
  meta: ChangeMeta;
  createdAt: string;
  updatedAt: string;
  webUrl: string;
};

export type DiffFile = {
  path: string;
  status: "ny" | "endret" | "slettet";
  diff: string;
};

export type ChangeDetail = ChangeSummary & {
  sha: string;
  sourceBranch: string;
  hasConflicts: boolean;
  files: DiffFile[];
  skillMarkdown: string | null;
  tests: TestCase[];
  testRuns: TestRun[];
  decisions: Decision[];
};

export const KIND_LABEL: Record<ChangeKind, string> = {
  opprett: "Ny skill",
  endre: "Endring",
  slett: "Sletting",
};

// ---------- Hjelpere ----------

function embed(marker: string, value: unknown): string {
  // JSON kan ikke inneholde «-->», men vi gardérer oss likevel.
  return `<!-- ${marker} ${JSON.stringify(value).replace(/-->/g, "--\\u003e")} -->`;
}

function extract<T>(marker: string, text: unknown): T | null {
  if (typeof text !== "string") return null;
  const match = text.match(new RegExp(`<!-- ${marker} (\\{[\\s\\S]*?\\}) -->`));
  if (!match) return null;
  try {
    return JSON.parse(match[1]) as T;
  } catch {
    return null;
  }
}

function isMeta(value: ChangeMeta | null): value is ChangeMeta {
  return Boolean(
    value &&
      ["opprett", "endre", "slett"].includes(value.kind) &&
      typeof value.department === "string" &&
      typeof value.skill === "string" &&
      typeof value.authorId === "string"
  );
}

type RawMergeRequest = Record<string, unknown>;

function toSummary(mr: RawMergeRequest): ChangeSummary | null {
  const meta = extract<ChangeMeta>(META_MARKER, mr.description);
  if (!isMeta(meta)) return null;
  const state = mr.state === "merged" || mr.state === "closed" ? mr.state : "opened";
  return {
    iid: Number(mr.iid),
    title: String(mr.title ?? ""),
    state,
    meta,
    createdAt: String(mr.created_at ?? ""),
    updatedAt: String(mr.updated_at ?? mr.created_at ?? ""),
    webUrl: String(mr.web_url ?? ""),
  };
}

function permissionHint(what: string, data?: unknown): Error {
  const detail = gitlabMessage(data);
  return new Error(
    `GitLab tillot ikke ${what}.${detail ? ` GitLab sier: «${detail}»` : " Tokenet mangler rettigheter til grener, commits eller merge requests."}`
  );
}

/** Leser fra GitLab og gir en presis melding hvis tokenet mangler en rettighet. */
async function readJson(endpoint: string, what: string): Promise<unknown> {
  const result = await gitlabProjectApiSend("GET", endpoint);
  if (result.status === 401 || result.status === 403) throw permissionHint(what, result.data);
  if (result.status === 404) throw new Error("Fant ikke endringen i GitLab.");
  if (result.status !== 200) throw new Error("GitLab kunne ikke hente endringene akkurat nå. Prøv igjen senere.");
  return result.data;
}

async function deleteBranch(branch: string) {
  await gitlabProjectApiSend("DELETE", `/repository/branches/${encodeURIComponent(branch)}`).catch(() => undefined);
}

// ---------- Opprette endring ----------

export async function listChanges(): Promise<{ open: ChangeSummary[]; recent: ChangeSummary[] }> {
  const query = new URLSearchParams({
    state: "all",
    per_page: "100",
    order_by: "updated_at",
    sort: "desc",
  });
  const data = await readJson(`/merge_requests?${query.toString()}`, "å lese merge requests");
  const all = (Array.isArray(data) ? data : [])
    .map((mr) => toSummary(mr as RawMergeRequest))
    .filter((mr): mr is ChangeSummary => mr !== null);

  return {
    open: all.filter((mr) => mr.state === "opened").sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    recent: all.filter((mr) => mr.state !== "opened").slice(0, 10),
  };
}

export async function findOpenChange(department: string, skill: string): Promise<ChangeSummary | null> {
  const { open } = await listChanges();
  return open.find((mr) => mr.meta.department === department && mr.meta.skill === skill) ?? null;
}

/** Finner ventende endringer for en skill uten å stoppe siden hvis GitLab ikke svarer. */
export async function findOpenChangeSafe(department: string, skill: string): Promise<ChangeSummary | null> {
  try {
    return await findOpenChange(department, skill);
  } catch (error) {
    console.error(`[Godkjenning] Fant ikke ventende endringer: ${error instanceof Error ? error.message : error}`);
    return null;
  }
}

export async function submitChange(change: PreparedChange, user: PortalUserRef): Promise<number> {
  const pending = await findOpenChange(change.department, change.skill);
  if (pending) {
    throw new Error(
      `Det finnes allerede en endring av «${change.skill}» som venter på godkjenning (nr. ${pending.iid}). Den må godkjennes eller avvises først.`
    );
  }

  const ref = await getDefaultBranch();
  const branch = `portal/${change.kind}-${change.skill}-${Date.now().toString(36)}`;
  const title = `${KIND_LABEL[change.kind]}: ${change.skill}`;

  const commit = await gitlabProjectApiSend("POST", "/repository/commits", {
    branch,
    start_branch: ref,
    commit_message: `${title} (${user.name}, ${user.role})`,
    author_name: user.name,
    actions: change.actions,
  });

  if (commit.status !== 201) {
    const message = gitlabMessage(commit.data);
    if (commit.status === 400 && /changed since/i.test(message)) {
      throw new Error("Skillen er endret av noen andre i mellomtiden. Åpne den på nytt og gjør endringen der.");
    }
    if (commit.status === 400 && /already exists/i.test(message)) {
      throw new Error("Det finnes allerede en fil med dette navnet. Velg et annet navn.");
    }
    if (commit.status === 401 || commit.status === 403) throw permissionHint("å lagre endringen", commit.data);
    throw new Error(message ? `GitLab kunne ikke lagre endringen: ${message}` : "GitLab kunne ikke lagre endringen.");
  }

  const meta: ChangeMeta = {
    kind: change.kind,
    department: change.department,
    skill: change.skill,
    authorId: user.id,
    authorName: user.name,
    authorRole: user.role,
  };

  const description = [
    `**${KIND_LABEL[change.kind]}** av \`${change.department}/${change.skill}\`, sendt fra TM Skills-portalen av ${user.name} (${user.role}).`,
    "",
    change.kind === "slett"
      ? "Sletting må godkjennes av en annen person enn den som sendte den."
      : "Endringen må testes og godkjennes av en annen person i portalen før den blir publisert.",
    "",
    embed(META_MARKER, meta),
  ].join("\n");

  const mr = await gitlabProjectApiSend("POST", "/merge_requests", {
    source_branch: branch,
    target_branch: ref,
    title,
    description,
    remove_source_branch: true,
  });

  if (mr.status !== 201) {
    await deleteBranch(branch);
    if (mr.status === 401 || mr.status === 403) throw permissionHint("å lage merge request", mr.data);
    const message = gitlabMessage(mr.data);
    throw new Error(
      message ? `GitLab kunne ikke sende endringen til godkjenning: ${message}` : "GitLab kunne ikke sende endringen til godkjenning."
    );
  }

  return Number((mr.data as RawMergeRequest).iid);
}

// ---------- Lese én endring ----------

async function getRawMergeRequest(iid: number): Promise<RawMergeRequest> {
  if (!Number.isInteger(iid) || iid <= 0) throw new Error("Ugyldig endringsnummer.");
  return (await readJson(`/merge_requests/${iid}`, "å lese endringen")) as RawMergeRequest;
}

async function getDiffs(iid: number): Promise<DiffFile[]> {
  type RawDiff = { new_path?: string; old_path?: string; diff?: string; new_file?: boolean; deleted_file?: boolean };
  let raw: RawDiff[] = [];
  try {
    const response = await gitlabProjectApiFetch(`/merge_requests/${iid}/diffs?per_page=100`);
    const data: unknown = await response.json();
    raw = Array.isArray(data) ? (data as RawDiff[]) : [];
  } catch {
    // Eldre GitLab-versjoner har bare /changes.
    const response = await gitlabProjectApiFetch(`/merge_requests/${iid}/changes`);
    const data = (await response.json()) as { changes?: RawDiff[] };
    raw = Array.isArray(data.changes) ? data.changes : [];
  }

  return raw.map((file) => ({
    path: String(file.new_path ?? file.old_path ?? ""),
    status: file.new_file ? "ny" : file.deleted_file ? "slettet" : "endret",
    diff: String(file.diff ?? ""),
  }));
}

async function getNotes(iid: number): Promise<{ testRuns: TestRun[]; decisions: Decision[] }> {
  const query = new URLSearchParams({ sort: "asc", order_by: "created_at", per_page: "100" });
  const data = await readJson(`/merge_requests/${iid}/notes?${query.toString()}`, "å lese kommentarer");
  const notes = Array.isArray(data) ? (data as Record<string, unknown>[]) : [];

  const testRuns: TestRun[] = [];
  const decisions: Decision[] = [];
  for (const note of notes) {
    const run = extract<TestRun>(TEST_MARKER, note.body);
    if (run && Array.isArray(run.results) && typeof run.sha === "string") testRuns.push(run);
    const decision = extract<Decision>(DECISION_MARKER, note.body);
    if (decision && typeof decision.decision === "string") decisions.push(decision);
  }
  return { testRuns, decisions };
}

export async function getChange(iid: number): Promise<ChangeDetail> {
  const mr = await getRawMergeRequest(iid);
  const summary = toSummary(mr);
  if (!summary) throw new Error("Denne merge requesten er ikke laget av portalen.");

  const sha = String(mr.sha ?? "");
  const folder = `${ownerFolder(parseOwnerKey(summary.meta.department))}/${summary.meta.skill}`;
  const readAt = summary.meta.kind === "slett" ? null : sha;

  const [files, notes, skillMarkdown, testsJson] = await Promise.all([
    getDiffs(iid),
    getNotes(iid),
    readAt ? readRepositoryFile(`${folder}/SKILL.md`, readAt) : Promise.resolve(null),
    readAt ? readRepositoryFile(`${folder}/${TESTS_FILE}`, readAt) : Promise.resolve(null),
  ]);

  return {
    ...summary,
    sha,
    sourceBranch: String(mr.source_branch ?? ""),
    hasConflicts: mr.has_conflicts === true,
    files,
    skillMarkdown,
    tests: testsJson ? parseTests(testsJson) : [],
    testRuns: notes.testRuns,
    decisions: notes.decisions,
  };
}

/** Siste testkjøring for akkurat denne versjonen av endringen. */
export function currentTestRun(change: ChangeDetail): TestRun | null {
  const runs = change.testRuns.filter((run) => run.sha === change.sha);
  return runs.length ? runs[runs.length - 1] : null;
}

/** Hvorfor endringen ikke kan godkjennes ennå, eller null hvis den kan. */
export function approvalBlocker(change: ChangeDetail, user: PortalUserRef): string | null {
  if (change.state !== "opened") return "Endringen er allerede behandlet.";
  if (change.meta.authorId === user.id) return "Du kan ikke godkjenne din egen endring. En annen person må gjøre det.";
  if (change.hasConflicts) return "Endringen er i konflikt med en nyere versjon i Innersource og kan ikke godkjennes.";
  if (change.meta.kind === "slett") return null;
  if (change.tests.length === 0) return "Skillen har ingen testtilfeller. Forfatteren må legge til minst ett.";
  const run = currentTestRun(change);
  if (!run) return "Endringen må testes før den kan godkjennes.";
  const failed = run.results.filter((result) => !result.passed).length;
  if (failed > 0) return `Siste test hadde ${failed} som ikke besto. Rett skillen eller test på nytt.`;
  return null;
}

// ---------- Teste og beslutte ----------

async function postNote(iid: number, body: string) {
  const result = await gitlabProjectApiSend("POST", `/merge_requests/${iid}/notes`, { body });
  if (result.status === 401 || result.status === 403) throw permissionHint("å lagre kommentarer", result.data);
  if (result.status !== 201) throw new Error("GitLab kunne ikke lagre registreringen. Prøv igjen.");
}

export async function recordTestRun(
  iid: number,
  sha: string,
  results: TestResult[],
  user: PortalUserRef
): Promise<void> {
  const change = await getChange(iid);
  if (change.state !== "opened") throw new Error("Endringen er allerede behandlet.");
  if (change.meta.kind === "slett") throw new Error("Sletting testes ikke.");
  if (change.sha !== sha) {
    throw new Error("Endringen er oppdatert siden du åpnet siden. Last siden på nytt og test den nye versjonen.");
  }
  if (results.length !== change.tests.length) {
    throw new Error("Registrer resultat for alle testtilfellene.");
  }
  const missingComment = results.find((result) => !result.passed && !result.comment.trim());
  if (missingComment) {
    throw new Error(`Skriv hva som var galt i testtilfelle ${missingComment.index + 1}.`);
  }

  const run: TestRun = {
    sha,
    testerId: user.id,
    testerName: user.name,
    at: new Date().toISOString(),
    results: results.map((result) => ({
      index: result.index,
      passed: result.passed,
      comment: result.comment.trim().slice(0, 2000),
    })),
  };

  const passed = run.results.filter((result) => result.passed).length;
  const lines = [
    `**Testresultat** fra ${user.name}: ${passed} av ${run.results.length} bestått.`,
    "",
    ...run.results.map(
      (result) =>
        `- Test ${result.index + 1}: ${result.passed ? "Bestått" : "Ikke bestått"}${result.comment ? `. ${result.comment.replace(/\n/g, " ")}` : ""}`
    ),
    "",
    embed(TEST_MARKER, run),
  ];
  await postNote(iid, lines.join("\n"));
}

export async function approveChange(iid: number, sha: string, user: PortalUserRef): Promise<ChangeMeta> {
  const change = await getChange(iid);
  const blocker = approvalBlocker(change, user);
  if (blocker) throw new Error(blocker);
  if (change.sha !== sha) {
    throw new Error("Endringen er oppdatert siden du åpnet siden. Last siden på nytt og se over den nye versjonen.");
  }

  const result = await gitlabProjectApiSend("PUT", `/merge_requests/${iid}/merge`, {
    sha,
    should_remove_source_branch: true,
    merge_commit_message: `${change.title}\n\nForfatter: ${change.meta.authorName}. Godkjent i TM Skills-portalen av ${user.name} (${user.role}).`,
  });

  if (result.status !== 200) {
    const message = gitlabMessage(result.data);
    if (result.status === 401 || result.status === 403) throw permissionHint("å godkjenne endringen", result.data);
    if (result.status === 406 || /conflict/i.test(message)) {
      throw new Error("Endringen er i konflikt med en nyere versjon i Innersource og kan ikke godkjennes. Avvis den og lag en ny.");
    }
    if (result.status === 409) {
      throw new Error("Endringen er oppdatert siden du åpnet siden. Last siden på nytt.");
    }
    if (result.status === 405 || result.status === 422) {
      throw new Error(
        `GitLab er ikke klar til å flette endringen ennå${message ? ` (${message})` : ""}. Vent noen sekunder og prøv igjen. Krever prosjektet at en pipeline er grønn, må den bli ferdig først.`
      );
    }
    throw new Error(message ? `GitLab kunne ikke godkjenne endringen: ${message}` : "GitLab kunne ikke godkjenne endringen.");
  }

  const decision: Decision = { decision: "godkjent", byId: user.id, byName: user.name, reason: "", at: new Date().toISOString() };
  await postNote(iid, `**Godkjent** i portalen av ${user.name}.\n\n${embed(DECISION_MARKER, decision)}`).catch(() => undefined);
  return change.meta;
}

export async function rejectChange(iid: number, reason: string, user: PortalUserRef): Promise<ChangeMeta> {
  const change = await getChange(iid);
  if (change.state !== "opened") throw new Error("Endringen er allerede behandlet.");

  const isAuthor = change.meta.authorId === user.id;
  const text = reason.trim();
  if (!isAuthor && text.length < 10) {
    throw new Error("Skriv en begrunnelse på minst 10 tegn, så forfatteren vet hva som må rettes.");
  }

  const decision: Decision = {
    decision: isAuthor ? "trukket" : "avvist",
    byId: user.id,
    byName: user.name,
    reason: text.slice(0, 2000),
    at: new Date().toISOString(),
  };
  await postNote(
    iid,
    `**${isAuthor ? "Trukket tilbake" : "Avvist"}** i portalen av ${user.name}.${text ? `\n\n${text}` : ""}\n\n${embed(DECISION_MARKER, decision)}`
  );

  const close = await gitlabProjectApiSend("PUT", `/merge_requests/${iid}`, { state_event: "close" });
  if (close.status === 401 || close.status === 403) throw permissionHint("å lukke endringen", close.data);
  if (close.status !== 200) throw new Error("GitLab kunne ikke lukke endringen. Prøv igjen.");

  await deleteBranch(change.sourceBranch);
  return change.meta;
}
