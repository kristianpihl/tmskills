import "server-only";

import { isScalar, parseDocument, type Document } from "yaml";
import { getProject, gitlabProjectApiFetch, gitlabProjectApiPost } from "@/lib/gitlab";
import type { Skill, SkillForEdit, SkillUpdate } from "@/types/skill";
import { DESCRIPTION_MAX, SKILL_NAME_MAX, SKILL_NAME_PATTERN } from "@/lib/skill-template";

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

async function getDefaultBranch(): Promise<string> {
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
    department: optionalText("department") ?? path.split("/")[1],
    content: markdown.slice(frontmatterMatch[0].length).replace(/^\r?\n/, ""),
    path,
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

export async function getSkillsByDepartment(
  department: string
): Promise<Skill[]> {
  const departmentName = validatePathSegment(department, "Avdelingen");
  const ref = await getDefaultBranch();
  const departmentPath = `skills/${departmentName}`;
  const entries = await listRepositoryTree(departmentPath, ref, true);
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
  const departmentName = validatePathSegment(department, "Avdelingen");
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");
  const ref = await getDefaultBranch();

  return getSkillAtPath(`skills/${departmentName}/${name}/SKILL.md`, ref);
}

export async function getSkillForEdit(
  department: string,
  skillName: string
): Promise<SkillForEdit> {
  const departmentName = validatePathSegment(department, "Avdelingen");
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");
  const ref = await getDefaultBranch();
  const path = `skills/${departmentName}/${name}/SKILL.md`;
  const { markdown, lastCommitId } = await readSkillFile(path, ref);

  return { skill: parseSkill(markdown, path), lastCommitId };
}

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

function gitlabMessage(data: unknown): string {
  if (typeof data === "string") return data;
  if (typeof data === "object" && data !== null) {
    const record = data as Record<string, unknown>;
    const message = record.message ?? record.error_description ?? record.error;
    if (typeof message === "string") return message;
  }
  return "";
}

export async function updateSkill(
  department: string,
  skillName: string,
  update: SkillUpdate,
  user: { name: string; role: string }
): Promise<{ changed: boolean }> {
  const departmentName = validatePathSegment(department, "Avdelingen");
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");

  const description = update.description.replace(/\r\n/g, "\n").trim();
  const content = update.content.replace(/\r\n/g, "\n").trim();

  if (!description) throw new Error("Beskrivelsen kan ikke være tom.");
  if (description.length > 1024) {
    throw new Error("Beskrivelsen kan være maks 1024 tegn.");
  }
  if (!content) throw new Error("Instruksjonene kan ikke være tomme.");
  if (!update.lastCommitId) {
    throw new Error("Mangler versjonsinformasjon. Åpne redigeringen på nytt.");
  }

  const ref = await getDefaultBranch();
  const path = `skills/${departmentName}/${name}/SKILL.md`;
  const current = await readSkillFile(path, ref);
  const currentMarkdown = current.markdown.replace(/\r\n/g, "\n");

  const frontmatterMatch = currentMarkdown.match(FRONTMATTER_PATTERN);
  if (!frontmatterMatch) {
    throw new Error(`Filen «${path}» mangler YAML-frontmatter.`);
  }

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

  if (newMarkdown === currentMarkdown) {
    return { changed: false };
  }

  const result = await gitlabProjectApiPost("/repository/commits", {
    branch: ref,
    commit_message: `Oppdatert skill: ${name} (${user.name}, ${user.role})`,
    author_name: user.name,
    actions: [
      {
        action: "update",
        file_path: path,
        content: newMarkdown,
        last_commit_id: update.lastCommitId,
      },
    ],
  });

  if (result.status === 201) {
    return { changed: true };
  }

  const message = gitlabMessage(result.data);

  if (result.status === 400 && /changed since/i.test(message)) {
    throw new Error(
      "Noen andre har lagret en ny versjon av skillen mens du redigerte. Kopier teksten din, åpne redigeringen på nytt og legg inn endringene dine der."
    );
  }

  if (result.status === 401 || result.status === 403) {
    throw new Error(
      "GitLab tillot ikke lagringen. Tokenet må ha rettighet til å lage commits (Commit: Create og Code: Push)."
    );
  }

  throw new Error(
    message
      ? `GitLab kunne ikke lagre endringen: ${message}`
      : "GitLab kunne ikke lagre endringen. Prøv igjen senere."
  );
}
/** Finnes det allerede en skill med dette navnet, i en hvilken som helst avdeling? */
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

export async function createSkill(
  department: string,
  markdown: string,
  user: { name: string; role: string }
): Promise<{ department: string; name: string }> {
  const departmentName = department.trim();
  if (!SKILL_NAME_PATTERN.test(departmentName) || departmentName.length > SKILL_NAME_MAX) {
    throw new Error("Avdelingen kan bare inneholde små bokstaver, tall og bindestrek.");
  }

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

  const ref = await getDefaultBranch();
  const existing = await findExistingSkill(name, ref);
  if (existing) {
    throw new Error(`Det finnes allerede en skill som heter «${name}» (${existing}). Velg et annet navn.`);
  }

  const path = `skills/${departmentName}/${name}/SKILL.md`;
  const result = await gitlabProjectApiPost("/repository/commits", {
    branch: ref,
    commit_message: `Ny skill: ${name} (${user.name}, ${user.role})`,
    author_name: user.name,
    actions: [{ action: "create", file_path: path, content }],
  });

  if (result.status === 201) return { department: departmentName, name };

  const message = gitlabMessage(result.data);
  if (result.status === 400 && /already exists/i.test(message)) {
    throw new Error(`Det finnes allerede en skill på «${path}». Velg et annet navn.`);
  }
  if (result.status === 401 || result.status === 403) {
    throw new Error(
      "GitLab tillot ikke opprettelsen. Tokenet må ha rettighet til å lage commits (Commit: Create og Code: Push)."
    );
  }
  throw new Error(
    message ? `GitLab kunne ikke opprette skillen: ${message}` : "GitLab kunne ikke opprette skillen. Prøv igjen senere."
  );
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
  const departmentName = validatePathSegment(department, "Avdelingen");
  const name = validatePathSegment(skillName, "Ferdighetsnavnet");
  const ref = await getDefaultBranch();
  const path = `skills/${departmentName}/${name}/SKILL.md`;

  const [skill, file, files] = await Promise.all([
    getSkillAtPath(path, ref),
    readSkillFile(path, ref),
    listSkillFiles(skillFolderOf(path), ref),
  ]);

  return { skill, files, lastCommitId: file.lastCommitId };
}

export async function deleteSkill(
  department: string,
  skillName: string,
  confirmation: { typedName: string; understood: boolean; lastCommitId: string },
  user: { name: string; role: string }
): Promise<void> {
  const departmentName = validatePathSegment(department, "Avdelingen");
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
  const path = `skills/${departmentName}/${name}/SKILL.md`;
  const current = await readSkillFile(path, ref);

  if (current.lastCommitId !== confirmation.lastCommitId) {
    throw new Error(
      "Skillen er endret siden du åpnet slettesiden. Se gjennom den nye versjonen før du eventuelt sletter."
    );
  }

  const files = await listSkillFiles(skillFolderOf(path), ref);
  if (!files.includes(path)) throw new Error("Fant ikke skillen i Innersource.");

  const result = await gitlabProjectApiPost("/repository/commits", {
    branch: ref,
    commit_message: `Slettet skill: ${name} (${user.name}, ${user.role})`,
    author_name: user.name,
    actions: files.map((filePath) =>
      filePath === path
        ? { action: "delete", file_path: filePath, last_commit_id: confirmation.lastCommitId }
        : { action: "delete", file_path: filePath }
    ),
  });

  if (result.status === 201) return;

  const message = gitlabMessage(result.data);
  if (result.status === 400 && /changed since/i.test(message)) {
    throw new Error("Noen har endret skillen akkurat nå. Åpne slettesiden på nytt og se over endringen.");
  }
  if (result.status === 401 || result.status === 403) {
    throw new Error(
      "GitLab tillot ikke slettingen. Tokenet må ha rettighet til å lage commits (Commit: Create og Code: Push)."
    );
  }
  throw new Error(
    message ? `GitLab kunne ikke slette skillen: ${message}` : "GitLab kunne ikke slette skillen. Prøv igjen senere."
  );
}
