import "server-only";

import { isScalar, parseDocument, type Document } from "yaml";
import { getProject, gitlabProjectApiFetch } from "@/lib/gitlab";
import { TESTS_FILE, parseTests, serializeTests, validateTests, type TestCase } from "@/lib/skill-tests";
import type { Skill, SkillForEdit, SkillUpdate } from "@/types/skill";
import { DESCRIPTION_MAX, SKILL_NAME_MAX, SKILL_NAME_PATTERN } from "@/lib/skill-template";
import { ownerFolder, ownerFromPath, ownerKey, parseOwnerKey, PERSON_ROOT, type Owner } from "@/lib/owners";
import { getPerson } from "@/config/people";

const FRONTMATTER_PATTERN = /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

type RepositoryTreeEntry = {
  name: string;
  path: string;
  type: "tree" | "blob";
};

function isRepositoryTreeEntry(value: unknown): value is RepositoryTreeEntry {
  if (typeof value !== "object" || value === null) return false;

  const entry = value as Record<string, unknown>;
  return (
    typeof entry.name === "string" &&
    typeof entry.path === "string" &&
    (entry.type === "tree" || entry.type === "blob")
  );
}

function validatePathSegment(value: string, label: string): string {
  if (
    !value.trim() ||
    value !== value.trim() ||
    value === "." ||
    value === ".." ||
    /[\/\\\0]/.test(value)
  ) {
    throw new Error(`${label} er ugyldig.`);
  }

  return value;
}

export async function getDefaultBranch(): Promise<string> {
  const project = await getProject();

  if (!project.default_branch) {
    throw new Error("GitLab-prosjektet har ingen standardgren konfigurert.");
  }

  return project.default_branch;
}

async function listRepositoryTree(
  path: string,
  ref: string,
  recursive = false
): Promise<RepositoryTreeEntry[]> {
  const entries: RepositoryTreeEntry[] = [];
  let page = 1;

  while (true) {
    const query = new URLSearchParams({
      path,
      ref,
      per_page: "100",
      page: String(page),
    });

    if (recursive) query.set("recursive", "true");

    const response = await gitlabProjectApiFetch(
      `/repository/tree?${query.toString()}`
    );

    let data: unknown;
    try {
      data = await response.json();
    } catch {
      throw new Error("GitLab sendte en ugyldig mappeliste.");
    }

    if (!Array.isArray(data) || !data.every(isRepositoryTreeEntry)) {
      throw new Error("GitLab sendte en mappeliste i et ukjent format.");
    }

    entries.push(...data);

    const nextPage = response.headers.get("x-next-page");
    if (!nextPage) break;

    const parsedPage = Number(nextPage);
    if (!Number.isInteger(parsedPage) || parsedPage <= page) break;
    page = parsedPage;
  }

  return entries;
}

/** Avdelingen skillen hører til. For personlige skills er det avdelingen til personen. */
function departmentOfPath(path: string, fromFrontmatter?: string): string {
  const owner = ownerFromPath(path);
  if (owner.kind === "person") return getPerson(owner.id)?.department ?? owner.id;
  return fromFrontmatter ?? owner.id;
}

type ResolvedOwner = { owner: Owner; key: string; folder: string };

/** Tolker eiernøkkelen fra lenken (avdeling eller «@person») og finner mappen i repoet. */
export function resolveOwner(raw: string): ResolvedOwner {
  const owner = parseOwnerKey(raw);
  validatePathSegment(owner.id, owner.kind === "person" ? "Personen" : "Avdelingen");
  if (owner.kind === "person" && !getPerson(owner.id)) {
    throw new Error("Fant ikke personen.");
  }
  return { owner, key: ownerKey(owner), folder: ownerFolder(owner) };
}

/** Personlige skills kan bare endres av personen selv. Felles skills kan alle sende endringer til. */
export function canModify(rawOwner: string, user: { id: string }): boolean {
  const owner = parseOwnerKey(rawOwner);
  return owner.kind === "avdeling" || owner.id === user.id;
}

function assertCanModify(rawOwner: string, user: { id: string }) {
  if (!canModify(rawOwner, user)) {
    throw new Error("Dette er en personlig skill. Bare eieren kan endre eller slette den.");
  }
}

function parseSkill(markdown: string, path: string): Skill {
  const frontmatterMatch = markdown.match(FRONTMATTER_PATTERN);

  if (!frontmatterMatch) {
    throw new Error(`Filen «${path}» mangler YAML-frontmatter.`);
  }

  const document = parseDocument(frontmatterMatch[1], { uniqueKeys: true });
  if (document.errors.length > 0) {
    throw new Error(`Filen «${path}» inneholder ugyldig YAML-frontmatter.`);
  }

  const frontmatter: unknown = document.toJSON();
  if (
    typeof frontmatter !== "object" ||
    frontmatter === null ||
    Array.isArray(frontmatter)
  ) {
    throw new Error(`Filen «${path}» har ugyldige metadata.`);
  }

  const metadata = frontmatter as Record<string, unknown>;
  const requiredText = (key: string): string => {
    const value = metadata[key];
    if (typeof value !== "string" || !value.trim()) {
      throw new Error(`Filen «${path}» mangler feltet «${key}».`);
    }
    return value.trim();
  };
  const optionalText = (key: string): string | undefined => {
    const value = metadata[key];
    if (typeof value === "string" || typeof value === "number") {
      return String(value).trim() || undefined;
    }
    if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
      return value.join(", ").trim() || undefined;
    }
    return undefined;
  };
  const optionalList = (key: string): string[] | undefined => {
    const value = metadata[key];
    if (typeof value === "string") {
      return value.trim() ? [value.trim()] : undefined;
    }
    if (Array.isArray(value) && value.every((item) => typeof item === "string")) {
      const values = value.map((item) => item.trim()).filter(Boolean);
      return values.length > 0 ? values : undefined;
    }
    return undefined;
  };

  return {
    name: requiredText("name"),
    version: optionalText("version"),
    description: requiredText("description"),
    compatibility: optionalText("compatibility"),
    allowedTools: optionalList("allowed-tools"),
    author: optionalText("author"),
    department: departmentOfPath(path, optionalText("department")),
    content: markdown.slice(frontmatterMatch[0].length).replace(/^\r?\n/, ""),
    path,
    slug: path.split("/")[2] ?? "",
    ownerKey: ownerKey(ownerFromPath(path)),
    ownerKind: ownerFromPath(path).kind,
  };
}

async function getSkillAtPath(path: string, ref: string): Promise<Skill> {
  const response = await gitlabProjectApiFetch(
    `/repository/files/${encodeURIComponent(path)}/raw?ref=${encodeURIComponent(ref)}`
  );

  let markdown: string;
  try {
    markdown = await response.text();
  } catch {
    throw new Error(`Kunne ikke lese ferdighetsfilen «${path}».`);
  }

  const skill = parseSkill(markdown, path);
  const history = await getSkillHistory(skillFolderOf(path), ref);

  return {
    ...skill,
    ...history,
    originalAuthor: skill.author ?? history.createdBy,
  };
}

function skillFolderOf(path: string): string {
  return path.slice(0, path.lastIndexOf("/"));
}

function readCommit(value: unknown): { date?: string; author?: string } {
  if (typeof value !== "object" || value === null) return {};
  const commit = value as Record<string, unknown>;
  return {
    date: typeof commit.committed_date === "string" ? commit.committed_date : undefined,
    author: typeof commit.author_name === "string" ? commit.author_name : undefined,
  };
}

// Historikken til skill-mappen (SKILL.md og eventuelle vedlegg). GitLab lister nyeste commit
// først, så første element er siste endring og siste element er den som opprettet skillen.
// Feiler oppslaget, vises skillen likevel, bare uten dato og navn.
async function getSkillHistory(
  folderPath: string,
  ref: string
): Promise<Pick<Skill, "updatedAt" | "updatedBy" | "createdAt" | "createdBy">> {
  try {
    let page = 1;
    let newest: unknown;
    let oldest: unknown;

    for (let requests = 0; requests < 10; requests++) {
      const query = new URLSearchParams({
        ref_name: ref,
        path: folderPath,
        per_page: "100",
        page: String(page),
      });
      const response = await gitlabProjectApiFetch(`/repository/commits?${query.toString()}`);
      const data: unknown = await response.json();
      if (!Array.isArray(data) || data.length === 0) break;

      newest ??= data[0];
      oldest = data[data.length - 1];

      const nextPage = Number(response.headers.get("x-next-page"));
      if (!Number.isInteger(nextPage) || nextPage <= page) break;
      page = nextPage;
    }

    const last = readCommit(newest);
    const first = readCommit(oldest);
    return {
      updatedAt: last.date,
      updatedBy: last.author,
      createdAt: first.date,
      createdBy: first.author,
    };
  } catch (error) {
    console.error(
      `[GitLab] Fant ikke historikken for «${folderPath}»: ${
        error instanceof Error ? error.message : "Ukjent feil"
      }`
    );
    return {};
  }
}

// Leser SKILL.md med metadata, inkludert id-en til siste commit som endret filen.
// Id-en brukes ved lagring slik at vi ikke overskriver endringer andre har gjort i mellomtiden.
async function readSkillFile(
  path: string,
  ref: string
): Promise<{ markdown: string; lastCommitId: string }> {
  const response = await gitlabProjectApiFetch(
    `/repository/files/${encodeURIComponent(path)}?ref=${encodeURIComponent(ref)}`
  );

  let data: Record<string, unknown>;
  try {
    data = (await response.json()) as Record<string, unknown>;
  } catch {
    throw new Error(`Kunne ikke lese ferdighetsfilen «${path}».`);
  }

  if (typeof data.content !== "string" || typeof data.last_commit_id !== "string") {
    throw new Error(`GitLab sendte filen «${path}» i et ukjent format.`);
  }

  return {
    markdown: Buffer.from(data.content, "base64").toString("utf8"),
    lastCommitId: data.last_commit_id,
  };
}

export async function getDepartments(): Promise<string[]> {
  const ref = await getDefaultBranch();
  let entries: RepositoryTreeEntry[];
  try {
    entries = await listRepositoryTree("skills", ref);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "Fant ikke den forespurte ressursen i GitLab."
    ) {
      return [];
    }
    throw error;
  }

  return entries
    .filter((entry) => entry.type === "tree")
    .map((entry) => entry.name)
    .sort((left, right) => left.localeCompare(right, "nb"));
}

export async function getSkillsByDepartment(department: string): Promise<Skill[]> {
  return getSkillsByOwner(department);
}

/** Alle skills til en eier (avdeling eller «@person»). Tom liste hvis mappen ikke finnes. */
export async function getSkillsByOwner(rawOwner: string): Promise<Skill[]> {
  const { folder } = resolveOwner(rawOwner);
  const ref = await getDefaultBranch();
  const departmentPath = folder;
  let entries: RepositoryTreeEntry[];
  try {
    entries = await listRepositoryTree(departmentPath, ref, true);
  } catch (error) {
    if (error instanceof Error && error.message === "Fant ikke den forespurte ressursen i GitLab.") return [];
    throw error;
  }
  const skillPaths = entries
    .filter((entry) => {
      if (entry.type !== "blob" || entry.name !== "SKILL.md") return false;

      const relativePath = entry.path.slice(`${departmentPath}/`.length);
      return relativePath.split("/").length === 2;
    })
    .map((entry) => entry.path)
    .sort((left, right) => left.localeCompare(right, "nb"));

  return Promise.all(skillPaths.map((path) => getSkillAtPath(path, ref)));
}

export async function getSkill(
  department: string,
  skillName: string
): Promise<Skill> {
  const { folder: ownerDir } = resolveOwner(department);
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");
  const ref = await getDefaultBranch();

  return getSkillAtPath(`${ownerDir}/${name}/SKILL.md`, ref);
}

export async function getSkillForEdit(
  department: string,
  skillName: string
): Promise<SkillForEdit> {
  const { folder: ownerDir } = resolveOwner(department);
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");
  const ref = await getDefaultBranch();
  const path = `${ownerDir}/${name}/SKILL.md`;
  const [{ markdown, lastCommitId }, tests] = await Promise.all([
    readSkillFile(path, ref),
    readTests(skillFolderOf(path), ref),
  ]);

  return { skill: parseSkill(markdown, path), lastCommitId, tests };
}

/** Leser en fil fra repoet. Gir null hvis filen ikke finnes. */
export async function readRepositoryFile(path: string, ref: string): Promise<string | null> {
  try {
    const response = await gitlabProjectApiFetch(
      `/repository/files/${encodeURIComponent(path)}/raw?ref=${encodeURIComponent(ref)}`
    );
    return await response.text();
  } catch (error) {
    if (error instanceof Error && error.message === "Fant ikke den forespurte ressursen i GitLab.") {
      return null;
    }
    throw error;
  }
}

async function readTests(folder: string, ref: string): Promise<TestCase[]> {
  const json = await readRepositoryFile(`${folder}/${TESTS_FILE}`, ref);
  return json ? parseTests(json) : [];
}

export async function getSkillTests(department: string, skillName: string): Promise<TestCase[]> {
  const { folder: ownerDir } = resolveOwner(department);
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");
  const ref = await getDefaultBranch();
  return readTests(`${ownerDir}/${name}`, ref);
}

export type FileAction = {
  action: "create" | "update" | "delete";
  file_path: string;
  content?: string;
  last_commit_id?: string;
};

export type ChangeKind = "opprett" | "endre" | "slett";

/** En endring som er klar til å sendes til godkjenning som merge request. */
export type PreparedChange = {
  kind: ChangeKind;
  department: string;
  skill: string;
  actions: FileAction[];
};


function setFrontmatterValue(document: Document, key: string, value: string) {
  if (!value) {
    document.delete(key);
    return;
  }

  // Behold eksisterende stil (for eksempel blokktekst med «|») når feltet finnes fra før.
  const node = document.get(key, true);
  if (isScalar(node)) {
    node.value = value;
  } else {
    document.set(key, value);
  }
}

async function readTestsFileState(
  folder: string,
  ref: string
): Promise<{ json: string | null; lastCommitId: string | null }> {
  const path = `${folder}/${TESTS_FILE}`;
  try {
    const response = await gitlabProjectApiFetch(
      `/repository/files/${encodeURIComponent(path)}?ref=${encodeURIComponent(ref)}`
    );
    const data = (await response.json()) as Record<string, unknown>;
    return {
      json: typeof data.content === "string" ? Buffer.from(data.content, "base64").toString("utf8") : null,
      lastCommitId: typeof data.last_commit_id === "string" ? data.last_commit_id : null,
    };
  } catch (error) {
    if (error instanceof Error && error.message === "Fant ikke den forespurte ressursen i GitLab.") {
      return { json: null, lastCommitId: null };
    }
    throw error;
  }
}

/** Lager endringen for en redigert skill. Gir null hvis ingenting er endret. */
export async function prepareSkillUpdate(
  department: string,
  skillName: string,
  update: SkillUpdate,
  user: { id: string }
): Promise<PreparedChange | null> {
  const { folder: ownerDir, key: departmentName } = resolveOwner(department);
  assertCanModify(departmentName, user);
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");

  const description = update.description.replace(/\r\n/g, "\n").trim();
  const content = update.content.replace(/\r\n/g, "\n").trim();

  if (!description) throw new Error("Beskrivelsen kan ikke være tom.");
  if (description.length > DESCRIPTION_MAX) {
    throw new Error(`Beskrivelsen kan være maks ${DESCRIPTION_MAX} tegn.`);
  }
  if (!content) throw new Error("Instruksjonene kan ikke være tomme.");
  const testError = validateTests(update.tests);
  if (testError) throw new Error(testError);
  if (!update.lastCommitId) {
    throw new Error("Mangler versjonsinformasjon. Åpne redigeringen på nytt.");
  }

  const ref = await getDefaultBranch();
  const folder = `${ownerDir}/${name}`;
  const path = `${folder}/SKILL.md`;
  const [current, testsFile] = await Promise.all([readSkillFile(path, ref), readTestsFileState(folder, ref)]);

  if (current.lastCommitId !== update.lastCommitId) {
    throw new Error(
      "Noen andre har lagret en ny versjon av skillen mens du redigerte. Kopier teksten din, åpne redigeringen på nytt og legg inn endringene dine der."
    );
  }

  const currentMarkdown = current.markdown.replace(/\r\n/g, "\n");
  const frontmatterMatch = currentMarkdown.match(FRONTMATTER_PATTERN);
  if (!frontmatterMatch) throw new Error(`Filen «${path}» mangler YAML-frontmatter.`);

  const document = parseDocument(frontmatterMatch[1], { uniqueKeys: true });
  if (document.errors.length > 0) {
    throw new Error(`Filen «${path}» inneholder ugyldig YAML-frontmatter.`);
  }

  // Bare feltene i skjemaet endres. Andre felt (name, license, allowed-tools osv.) beholdes.
  setFrontmatterValue(document, "description", description);
  setFrontmatterValue(document, "version", update.version.trim());
  setFrontmatterValue(document, "compatibility", update.compatibility.trim());

  const frontmatter = document.toString({ lineWidth: 0 }).trimEnd();
  const newMarkdown = `---\n${frontmatter}\n---\n\n${content}\n`;
  const newTests = serializeTests(name, update.tests);

  const actions: FileAction[] = [];
  if (newMarkdown !== currentMarkdown) {
    actions.push({ action: "update", file_path: path, content: newMarkdown, last_commit_id: current.lastCommitId });
  }
  if (testsFile.json === null) {
    actions.push({ action: "create", file_path: `${folder}/${TESTS_FILE}`, content: newTests });
  } else if (testsFile.json.replace(/\r\n/g, "\n") !== newTests) {
    actions.push({
      action: "update",
      file_path: `${folder}/${TESTS_FILE}`,
      content: newTests,
      ...(testsFile.lastCommitId ? { last_commit_id: testsFile.lastCommitId } : {}),
    });
  }

  if (actions.length === 0) return null;
  return { kind: "endre", department: departmentName, skill: name, actions };
}

/** Finnes det allerede en skill med dette navnet, i en hvilken som helst avdeling? */
/** Finnes det en mappe med dette navnet direkte under mappen? */
async function findInFolder(folder: string, name: string, ref: string): Promise<string | null> {
  try {
    const entries = await listRepositoryTree(folder, ref);
    return entries.some((entry) => entry.type === "tree" && entry.name === name) ? `${folder}/${name}` : null;
  } catch (error) {
    if (error instanceof Error && error.message === "Fant ikke den forespurte ressursen i GitLab.") return null;
    throw error;
  }
}

async function findExistingSkill(name: string, ref: string): Promise<string | null> {
  let entries: RepositoryTreeEntry[];
  try {
    entries = await listRepositoryTree("skills", ref, true);
  } catch (error) {
    if (error instanceof Error && error.message === "Fant ikke den forespurte ressursen i GitLab.") {
      return null;
    }
    throw error;
  }

  const match = entries.find(
    (entry) => entry.type === "tree" && entry.name === name && entry.path.split("/").length === 3
  );
  return match ? match.path : null;
}

export async function prepareSkillCreate(
  department: string,
  markdown: string,
  tests: TestCase[],
  user: { id: string }
): Promise<PreparedChange> {
  const owner = parseOwnerKey(department.trim());
  if (!SKILL_NAME_PATTERN.test(owner.id) || owner.id.length > SKILL_NAME_MAX) {
    throw new Error(
      owner.kind === "person" ? "Ugyldig person." : "Avdelingen kan bare inneholde små bokstaver, tall og bindestrek."
    );
  }
  const { folder: ownerDir, key: departmentName } = resolveOwner(department.trim());
  assertCanModify(departmentName, user);

  const content = markdown.replace(/\r\n/g, "\n");
  const frontmatterMatch = content.match(FRONTMATTER_PATTERN);
  if (!frontmatterMatch) throw new Error("Skillen mangler frontmatter.");

  const document = parseDocument(frontmatterMatch[1], { uniqueKeys: true });
  if (document.errors.length > 0) throw new Error("Frontmatter i skillen er ugyldig.");

  const data = document.toJSON() as Record<string, unknown>;
  const name = typeof data.name === "string" ? data.name.trim() : "";
  const description = typeof data.description === "string" ? data.description.trim() : "";

  if (!SKILL_NAME_PATTERN.test(name) || name.length > SKILL_NAME_MAX) {
    throw new Error(
      `Navnet må være små bokstaver, tall og bindestrek, maks ${SKILL_NAME_MAX} tegn (for eksempel «adr-skriving»).`
    );
  }
  if (!description) throw new Error("Skillen mangler beskrivelse.");
  if (description.length > DESCRIPTION_MAX) {
    throw new Error(`Beskrivelsen er lengre enn ${DESCRIPTION_MAX} tegn.`);
  }
  if (!content.slice(frontmatterMatch[0].length).trim()) {
    throw new Error("Skillen mangler instruksjoner.");
  }
  const testError = validateTests(tests);
  if (testError) throw new Error(testError);

  const ref = await getDefaultBranch();
  // Felles skills må ha unike navn på tvers av avdelinger. Personlige skills må være unike for personen.
  const existing =
    owner.kind === "person" ? await findInFolder(ownerDir, name, ref) : await findExistingSkill(name, ref);
  if (existing) {
    throw new Error(`Det finnes allerede en skill som heter «${name}» (${existing}). Velg et annet navn.`);
  }

  const folder = `${ownerDir}/${name}`;
  return {
    kind: "opprett",
    department: departmentName,
    skill: name,
    actions: [
      { action: "create", file_path: `${folder}/SKILL.md`, content },
      { action: "create", file_path: `${folder}/${TESTS_FILE}`, content: serializeTests(name, tests) },
    ],
  };
}

export type SkillForDelete = {
  skill: Skill;
  files: string[];
  lastCommitId: string;
};

async function listSkillFiles(folder: string, ref: string): Promise<string[]> {
  const entries = await listRepositoryTree(folder, ref, true);
  return entries
    .filter((entry) => entry.type === "blob")
    .map((entry) => entry.path)
    .sort((left, right) => left.localeCompare(right, "nb"));
}

/** Alt som trengs for å vise hva som blir slettet: skillen, alle filene i mappen og versjonen. */
export async function getSkillForDelete(department: string, skillName: string): Promise<SkillForDelete> {
  const { folder: ownerDir } = resolveOwner(department);
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");
  const ref = await getDefaultBranch();
  const path = `${ownerDir}/${name}/SKILL.md`;

  const [skill, file, files] = await Promise.all([
    getSkillAtPath(path, ref),
    readSkillFile(path, ref),
    listSkillFiles(skillFolderOf(path), ref),
  ]);

  return { skill, files, lastCommitId: file.lastCommitId };
}

export async function prepareSkillDelete(
  department: string,
  skillName: string,
  confirmation: { typedName: string; understood: boolean; lastCommitId: string },
  user: { id: string }
): Promise<PreparedChange> {
  const { folder: ownerDir, key: departmentName } = resolveOwner(department);
  assertCanModify(departmentName, user);
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");

  // Sperrene sjekkes også på serveren, så de ikke kan omgås i nettleseren.
  if (!confirmation.understood) {
    throw new Error("Du må bekrefte at du forstår at skillen blir fjernet for alle.");
  }
  if (confirmation.typedName.trim() !== name) {
    throw new Error(`Navnet du skrev stemmer ikke. Skriv «${name}» nøyaktig for å slette.`);
  }
  if (!confirmation.lastCommitId) {
    throw new Error("Mangler versjonsinformasjon. Åpne slettesiden på nytt.");
  }

  const ref = await getDefaultBranch();
  const path = `${ownerDir}/${name}/SKILL.md`;
  const current = await readSkillFile(path, ref);

  if (current.lastCommitId !== confirmation.lastCommitId) {
    throw new Error(
      "Skillen er endret siden du åpnet slettesiden. Se gjennom den nye versjonen før du eventuelt sletter."
    );
  }

  const files = await listSkillFiles(skillFolderOf(path), ref);
  if (!files.includes(path)) throw new Error("Fant ikke skillen i Innersource.");

  return {
    kind: "slett",
    department: departmentName,
    skill: name,
    actions: files.map((filePath) =>
      filePath === path
        ? { action: "delete", file_path: filePath, last_commit_id: confirmation.lastCommitId }
        : { action: "delete", file_path: filePath }
    ),
  };
}

export type PersonSkillStats = { count: number; updatedAt?: string };

/** Antall personlige skills og siste endring per person, hentet med få kall mot GitLab. */
export async function getPeopleSkillStats(personIds: string[]): Promise<Record<string, PersonSkillStats>> {
  const ref = await getDefaultBranch();
  let entries: RepositoryTreeEntry[] = [];
  try {
    entries = await listRepositoryTree(PERSON_ROOT, ref, true);
  } catch (error) {
    if (!(error instanceof Error && error.message === "Fant ikke den forespurte ressursen i GitLab.")) throw error;
  }

  const counts: Record<string, number> = {};
  for (const entry of entries) {
    const parts = entry.path.split("/");
    if (entry.type === "blob" && parts.length === 4 && parts[3] === "SKILL.md") {
      counts[parts[1]] = (counts[parts[1]] ?? 0) + 1;
    }
  }

  const stats: Record<string, PersonSkillStats> = {};
  await Promise.all(
    personIds.map(async (id) => {
      const count = counts[id] ?? 0;
      if (count === 0) {
        stats[id] = { count };
        return;
      }
      const history = await getSkillHistory(`${PERSON_ROOT}/${id}`, ref);
      stats[id] = { count, updatedAt: history.updatedAt };
    })
  );
  return stats;
}
