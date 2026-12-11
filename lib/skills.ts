import "server-only";

import { parseDocument } from "yaml";
import { getProject, gitlabProjectApiFetch } from "@/lib/gitlab";
import type { Skill } from "@/types/skill";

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
  const frontmatterMatch = markdown.match(
    /^---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/
  );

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
  const skillFolder = path.slice(0, path.lastIndexOf("/"));
  const lastChange = await getLastChange(skillFolder, ref);

  return { ...skill, ...lastChange };
}

// Siste endring i skill-mappen (SKILL.md og eventuelle vedlegg), hentet fra commit-historikken.
// Feiler oppslaget, vises skillen likevel, bare uten dato og navn.
async function getLastChange(
  folderPath: string,
  ref: string
): Promise<Pick<Skill, "updatedAt" | "updatedBy">> {
  const query = new URLSearchParams({ ref_name: ref, path: folderPath, per_page: "1" });

  try {
    const response = await gitlabProjectApiFetch(`/repository/commits?${query.toString()}`);
    const data: unknown = await response.json();
    if (!Array.isArray(data) || data.length === 0) return {};

    const commit = data[0] as Record<string, unknown>;
    return {
      updatedAt: typeof commit.committed_date === "string" ? commit.committed_date : undefined,
      updatedBy: typeof commit.author_name === "string" ? commit.author_name : undefined,
    };
  } catch (error) {
    console.error(
      `[GitLab] Fant ikke siste endring for «${folderPath}»: ${
        error instanceof Error ? error.message : "Ukjent feil"
      }`
    );
    return {};
  }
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