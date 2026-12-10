import "server-only";

export type GitLabProject = {
  id: number;
  name: string;
  path_with_namespace: string;
  description: string | null;
  web_url: string;
  default_branch: string | null;
  visibility: "private" | "internal" | "public";
  last_activity_at: string;
  open_issues_count: number;
  star_count: number;
};

function getConfiguration() {
  const url = process.env.GITLAB_URL?.trim().replace(/\/+$/, "");
  const projectId = process.env.GITLAB_PROJECT_ID?.trim();
  const token = process.env.GITLAB_TOKEN?.trim();

  if (!url || !projectId || !token) {
    throw new Error(
      "GitLab er ikke konfigurert ennå. Be portalansvarlig om å sette opp tilkoblingen."
    );
  }

  try {
    new URL(url);
  } catch {
    throw new Error("GitLab-adressen er ugyldig. Be portalansvarlig kontrollere oppsettet.");
  }

  return { url, projectId, token };
}

async function requestGitLab(
  endpoint: string,
  configuration = getConfiguration()
): Promise<Response> {
  const { url, token } = configuration;
  let response: Response;

  try {
    response = await fetch(`${url}/api/v4${endpoint}`, {
      headers: { "PRIVATE-TOKEN": token },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error("Fikk ikke kontakt med GitLab. Prøv igjen om litt.");
  }

  if (response.status === 401 || response.status === 403) {
    throw new Error("GitLab avviste tilgangen. Be portalansvarlig kontrollere tilkoblingen.");
  }

  if (response.status === 404) {
    throw new Error("Fant ikke den forespurte ressursen i GitLab.");
  }

  if (!response.ok) {
    throw new Error("GitLab kunne ikke hente data akkurat nå. Prøv igjen senere.");
  }

  return response;
}

export async function gitlabProjectApiFetch(endpoint: string): Promise<Response> {
  const configuration = getConfiguration();
  const projectPath = `/projects/${encodeURIComponent(configuration.projectId)}`;

  return requestGitLab(`${projectPath}${endpoint}`, configuration);
}

export async function getProject(): Promise<GitLabProject> {
  const response = await gitlabProjectApiFetch("");

  try {
    return (await response.json()) as GitLabProject;
  } catch {
    throw new Error("GitLab sendte et uventet svar. Prøv igjen senere.");
  }
}