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

async function requestGitLab(requestUrl: string, token: string): Promise<Response> {
  try {
    return await fetch(requestUrl, {
      headers: { "PRIVATE-TOKEN": token },
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch {
    throw new Error("Fikk ikke kontakt med GitLab. Prøv igjen om litt.");
  }
}

export async function gitlabProjectApiFetch(endpoint: string): Promise<Response> {
  const configuration = getConfiguration();
  const projectPath = `/projects/${encodeURIComponent(configuration.projectId)}`;
  const requestUrl = `${configuration.url}/api/v4${projectPath}${endpoint}`;
  console.info(`[GitLab] GET ${requestUrl}`);

  let response: Response;
  try {
    response = await requestGitLab(requestUrl, configuration.token);
  } catch (error) {
    console.error(
      `[GitLab] Request failed: ${error instanceof Error ? error.message : "Ukjent feil"}`
    );
    throw error;
  }

  console.info(`[GitLab] Status: ${response.status}`);

  if (response.status >= 400) {
    let responseBody: string;
    try {
      const bodyText = await response.clone().text();
      try {
        responseBody = JSON.stringify(JSON.parse(bodyText), null, 2);
      } catch {
        responseBody = bodyText;
      }
    } catch {
      responseBody = "Kunne ikke lese svarinnholdet fra GitLab.";
    }

    // 404 er ofte forventet (for eksempel en mappe som ikke finnes ennå), så den logges ikke som feil.
    (response.status === 404 ? console.info : console.error)(`[GitLab] Response:\n${responseBody}`);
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

export async function getProject(): Promise<GitLabProject> {
  const response = await gitlabProjectApiFetch("");

  try {
    return (await response.json()) as GitLabProject;
  } catch {
    throw new Error("GitLab sendte et uventet svar. Prøv igjen senere.");
  }
}

export type GitLabWriteResult = {
  status: number;
  data: unknown;
};

/**
 * Sender en skriveforespørsel (POST) til prosjektet. Kaster bare ved nettverksfeil;
 * statuskoder som 400 og 403 returneres slik at kalleren kan gi en presis melding.
 */
export type GitLabMethod = "GET" | "POST" | "PUT" | "DELETE";

/**
 * Sender en skriveforespørsel til prosjektet. Kaster bare ved nettverksfeil;
 * statuskoder som 400 og 403 returneres slik at kalleren kan gi en presis melding.
 */
export async function gitlabProjectApiSend(
  method: GitLabMethod,
  endpoint: string,
  body?: unknown
): Promise<GitLabWriteResult> {
  const configuration = getConfiguration();
  const projectPath = `/projects/${encodeURIComponent(configuration.projectId)}`;
  const requestUrl = `${configuration.url}/api/v4${projectPath}${endpoint}`;
  console.info(`[GitLab] ${method} ${requestUrl}`);

  let response: Response;
  try {
    response = await fetch(requestUrl, {
      method,
      headers: {
        "PRIVATE-TOKEN": configuration.token,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    throw new Error("Fikk ikke kontakt med GitLab. Endringen er ikke lagret.");
  }

  console.info(`[GitLab] Status: ${response.status}`);

  const text = await response.text().catch(() => "");
  let data: unknown = text;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    // Behold teksten som den er.
  }

  if (response.status >= 400) {
    console.error(`[GitLab] Response:\n${typeof data === "string" ? data : JSON.stringify(data, null, 2)}`);
  }

  return { status: response.status, data };
}

export function gitlabProjectApiPost(endpoint: string, body: unknown): Promise<GitLabWriteResult> {
  return gitlabProjectApiSend("POST", endpoint, body);
}

/** Henter feilmeldingen GitLab sendte, hvis den finnes. */
export function gitlabMessage(data: unknown): string {
  if (typeof data === "string") return data;
  if (typeof data === "object" && data !== null) {
    const record = data as Record<string, unknown>;
    const message = record.message ?? record.error_description ?? record.error;
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(" ");
    if (typeof message === "object" && message !== null) return JSON.stringify(message);
  }
  return "";
}
