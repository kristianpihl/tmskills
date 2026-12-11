// Testtilfeller for skills. Lagres som evals/evals.json i skill-mappen, samme format som
// Anthropics skill-creator bruker, slik at de også kan brukes av andre verktøy senere.

export const TESTS_FILE = "evals/evals.json";
export const MIN_TESTS = 1;
export const MAX_TESTS = 20;

export type TestCase = {
  prompt: string;
  expected: string;
};

export type TestResult = {
  index: number;
  passed: boolean;
  comment: string;
};

export type TestRun = {
  sha: string;
  testerId: string;
  testerName: string;
  at: string;
  results: TestResult[];
};

function clean(value: unknown): string {
  return typeof value === "string" ? value.replace(/\r\n/g, "\n").trim() : "";
}

export function normalizeTests(tests: TestCase[]): TestCase[] {
  return tests
    .map((test) => ({ prompt: clean(test.prompt), expected: clean(test.expected) }))
    .filter((test) => test.prompt || test.expected);
}

export function validateTests(tests: TestCase[]): string | null {
  const normalized = normalizeTests(tests);
  if (normalized.length < MIN_TESTS) return "Legg inn minst ett testtilfelle.";
  if (normalized.length > MAX_TESTS) return `Maks ${MAX_TESTS} testtilfeller.`;
  const incomplete = normalized.findIndex((test) => !test.prompt || !test.expected);
  if (incomplete >= 0) {
    return `Testtilfelle ${incomplete + 1} må ha både oppgave og forventet resultat.`;
  }
  return null;
}

export function parseTests(json: string): TestCase[] {
  try {
    const data = JSON.parse(json) as { evals?: unknown };
    if (!Array.isArray(data.evals)) return [];
    return data.evals
      .filter((item): item is Record<string, unknown> => typeof item === "object" && item !== null)
      .map((item) => ({ prompt: clean(item.prompt), expected: clean(item.expected_output) }))
      .filter((test) => test.prompt);
  } catch {
    return [];
  }
}

export function serializeTests(skillName: string, tests: TestCase[]): string {
  const evals = normalizeTests(tests).map((test, index) => ({
    id: index + 1,
    prompt: test.prompt,
    expected_output: test.expected,
    files: [],
  }));
  return `${JSON.stringify({ skill_name: skillName, evals }, null, 2)}\n`;
}

/** Teksten testeren limer inn i Copilot: hele skillen etterfulgt av testoppgaven. */
export function buildTestPrompt(skillMarkdown: string, prompt: string): string {
  return [
    "Følg instruksjonene i skillen under når du løser oppgaven nederst.",
    "",
    "=== SKILL ===",
    skillMarkdown.trim(),
    "=== SLUTT PÅ SKILL ===",
    "",
    "Oppgave:",
    prompt.trim(),
  ].join("\n");
}
