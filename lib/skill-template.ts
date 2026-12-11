// Felles mal for nye skills. Brukes både i veiviseren (forhåndsvisning) og på serveren,
// slik at alle nye skills får samme oppsett som de eksisterende.

import type { TestCase } from "@/lib/skill-tests";

export type SkillRule = { title: string; text: string; before: string; after: string };
export type SkillArea = { title: string; text: string };
export type SkillDimension = { name: string; question: string };

export type SkillDraft = {
  department: string;
  name: string;
  title: string;
  subtitle: string;
  whatItDoes: string;
  whenToUse: string;
  role: string;
  audience: string;
  alwaysDeliver: string;
  readOnly: boolean;
  rules: SkillRule[];
  clarifications: string;
  areasHeading: string;
  areas: SkillArea[];
  processSteps: string;
  selfCheck: string;
  outputTemplate: string;
  checklist: string;
  dimensions: SkillDimension[];
  exampleInput: string;
  exampleWeaknesses: string;
  exampleOutput: string;
  tests: TestCase[];
};

export const SKILL_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const SKILL_NAME_MAX = 64;
export const DESCRIPTION_MAX = 1024;

export const STANDARD_RULES_MARKDOWN = `### Ingen tankestrek og ingen kolon i overskrifter
Teksten skal aldri inneholde tankestrek (–) eller em-strek (—).

### Sopra Steria skrives alltid fullt ut`;

export const STANDARD_CHECK = "Ingen tankestrek, ingen kolon i overskrifter, Sopra Steria skrevet fullt ut?";

export function emptyDraft(department: string): SkillDraft {
  return {
    department,
    name: "",
    title: "",
    subtitle: "",
    whatItDoes: "",
    whenToUse: "",
    role: "",
    audience: "",
    alwaysDeliver: "",
    readOnly: false,
    rules: [
      {
        title: "Ikke finn opp fakta",
        text: "Bruk bare informasjon som står i grunnlaget. Mangler noe, skriv «Ikke oppgitt» og spør brukeren.",
        before: "",
        after: "",
      },
    ],
    clarifications: "",
    areasHeading: "Vurderingsområder",
    areas: [{ title: "", text: "" }],
    processSteps: "Les grunnlaget og avklar det som mangler.\nLag første utkast.",
    selfCheck: "",
    outputTemplate: "",
    checklist: "",
    dimensions: [
      { name: "Presisjon", question: "Er innholdet konkret og entydig?" },
      { name: "Fullstendighet", question: "Er alle nødvendige deler med?" },
      { name: "Etterprøvbarhet", question: "Bygger alt på grunnlaget, uten oppdiktede fakta?" },
      { name: "Nytte", question: "Kan mottakeren handle på dette?" },
      { name: "Korthet", question: "Er teksten så kort som mulig uten å miste innhold?" },
    ],
    exampleInput: "",
    exampleWeaknesses: "",
    exampleOutput: "",
    tests: [{ prompt: "", expected: "" }],
  };
}

/** Lager et gyldig skill-navn (små bokstaver og bindestrek) fra en tittel. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/æ/g, "ae")
    .replace(/ø/g, "o")
    .replace(/å/g, "a")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SKILL_NAME_MAX)
    .replace(/-+$/g, "");
}

function clean(value: string): string {
  return value.replace(/\r\n/g, "\n").trim();
}

/** Fjerner punktum på slutten, slik at svaret kan settes inn i en setning. */
function phrase(value: string): string {
  return clean(value).replace(/[.\s]+$/, "");
}

/** Liten forbokstav når svaret skal stå midt i en setning («En erfaren ...» blir «en erfaren ...»). */
function midSentence(value: string): string {
  const text = phrase(value);
  if (/^[A-ZÆØÅ][a-zæøå]/.test(text)) return text[0].toLowerCase() + text.slice(1);
  return text;
}

export function lines(value: string): string[] {
  return value
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trim().replace(/^(?:[-*•]|\d+[.)])\s+/, "").replace(/^\[ \]\s*/, ""))
    .filter(Boolean);
}

export function buildDescription(draft: SkillDraft): string {
  const title = clean(draft.title);
  const parts = [`${title} ${midSentence(draft.whatItDoes)}.`];
  if (clean(draft.whenToUse)) parts.push(`Bruk den når ${midSentence(draft.whenToUse)}.`);
  parts.push("Tilpasset Sopra Steria.");
  return parts.join(" ");
}

function wrap(text: string, width = 80): string[] {
  const result: string[] = [];
  let current = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    if (current && current.length + word.length + 1 > width) {
      result.push(current);
      current = word;
    } else {
      current = current ? `${current} ${word}` : word;
    }
  }
  if (current) result.push(current);
  return result;
}

function fence(content: string): string {
  const marker = content.includes("```") ? "~~~~" : "```";
  return `${marker}\n${content}\n${marker}`;
}

export function buildSkillMarkdown(draft: SkillDraft): string {
  const name = clean(draft.name);
  const title = clean(draft.title);
  const subtitle = phrase(draft.subtitle);
  const description = buildDescription(draft);
  const tools = draft.readOnly
    ? "Read Grep Glob AskUserQuestion"
    : "Read Write Edit Grep Glob AskUserQuestion";

  const out: string[] = [];

  out.push(
    "---",
    `name: ${name}`,
    "version: 1.0.0",
    "description: |",
    ...wrap(description).map((line) => `  ${line}`),
    "license: MIT",
    "compatibility: claude-code opencode github-copilot",
    `allowed-tools: ${tools}`,
    "---",
    "",
    `# ${subtitle ? `${title}: ${subtitle}` : title}`,
    ""
  );

  // Rolle og leveranse
  const intro = [`Du er ${midSentence(draft.role)}.`];
  if (clean(draft.audience)) intro.push(`Du skriver for ${midSentence(draft.audience)}.`);
  out.push(intro.join(" "), "");
  if (clean(draft.alwaysDeliver)) {
    out.push(`Lever alltid ${midSentence(draft.alwaysDeliver)}. Ikke forklar hva du skal gjøre, gjør det.`, "");
  }

  // Absolutte regler
  out.push("## Absolutte regler", "");
  for (const rule of draft.rules.filter((item) => clean(item.title))) {
    out.push(`### ${phrase(rule.title)}`);
    if (clean(rule.text)) out.push(clean(rule.text));
    if (clean(rule.before) && clean(rule.after)) {
      out.push("", `**Før:** ${clean(rule.before)}`, `**Etter:** ${clean(rule.after)}`);
    }
    out.push("");
  }
  out.push(STANDARD_RULES_MARKDOWN, "");

  // Grunnlag og avklaringer
  out.push("## Grunnlag og avklaringer", "Spør med AskUserQuestion hvis du ikke vet:");
  const clarifications = lines(draft.clarifications);
  out.push(...(clarifications.length ? clarifications : ["Hva brukeren ønsker å oppnå"]).map((item) => `- ${item}`), "");

  // Vurderingsområder
  const areas = draft.areas.filter((area) => clean(area.title));
  if (areas.length) {
    out.push(`## ${phrase(draft.areasHeading) || "Vurderingsområder"}`, "");
    areas.forEach((area, index) => {
      out.push(`### ${index + 1}. ${phrase(area.title)}`);
      if (clean(area.text)) out.push(clean(area.text));
      out.push("");
    });
  }

  // Prosess og output
  out.push("## Prosess og output");
  const steps = lines(draft.processSteps);
  const questions = lines(draft.selfCheck).map((question) => `**«${question.replace(/[«»]/g, "")}»**`);
  if (questions.length) {
    const joined =
      questions.length === 1
        ? questions[0]
        : `${questions.slice(0, -1).join(", ")} og ${questions[questions.length - 1]}`;
    steps.push(`Still ${questions.length === 1 ? "spørsmålet" : "spørsmålene"} ${joined} Rett opp.`);
  }
  const template = clean(draft.outputTemplate);
  steps.push(template ? "Lever ferdig versjon i dette formatet:" : "Lever ferdig versjon.");
  steps.forEach((step, index) => out.push(`${index + 1}. ${step}`));
  if (template) out.push("", fence(template));
  out.push("");

  // Hurtigsjekk
  out.push("## Hurtigsjekk før levering");
  for (const item of lines(draft.checklist)) {
    out.push(`- [ ] ${/[?.!]$/.test(item) ? item : `${item}?`}`);
  }
  out.push(`- [ ] ${STANDARD_CHECK}`, "");

  // Karaktersetting
  out.push("## Karaktersetting", "| Dimensjon | Spørsmål |", "|---|---|");
  for (const dimension of draft.dimensions.filter((item) => clean(item.name))) {
    out.push(`| ${phrase(dimension.name).replace(/\|/g, "/")} | ${clean(dimension.question).replace(/\|/g, "/")} |`);
  }
  out.push("", "Under 35 av 50: revider.", "");

  // Eksempel
  out.push("## Eksempel", "**Før (innspill fra bruker):**", clean(draft.exampleInput) || "Ikke oppgitt", "");
  const weaknesses = lines(draft.exampleWeaknesses);
  if (weaknesses.length) {
    out.push("**Fortsatt svakt i utkastet?**", ...weaknesses.map((item) => `- ${item}`), "");
  }
  out.push("**Ferdig versjon:**", clean(draft.exampleOutput) || "Ikke oppgitt", "");

  return out.join("\n").replace(/\n{3,}/g, "\n\n");
}

export type DraftWarning = { field: string; message: string };

/** Sjekker husreglene. Gir advarsler, men stopper ikke opprettelsen. */
export function draftWarnings(draft: SkillDraft): DraftWarning[] {
  const warnings: DraftWarning[] = [];
  const texts: [string, string][] = [
    ["Tittel", draft.title],
    ["Undertittel", draft.subtitle],
    ["Hva skillen gjør", draft.whatItDoes],
    ["Når den brukes", draft.whenToUse],
    ["Rolle", draft.role],
    ["Leveranse", draft.alwaysDeliver],
    ["Avklaringer", draft.clarifications],
    ["Prosess", draft.processSteps],
    ["Hurtigsjekk", draft.checklist],
    ["Eksempel", `${draft.exampleInput}\n${draft.exampleWeaknesses}\n${draft.exampleOutput}`],
    ...draft.rules.map((rule, i): [string, string] => [`Regel ${i + 1}`, Object.values(rule).join("\n")]),
    ...draft.areas.map((area, i): [string, string] => [`Område ${i + 1}`, `${area.title}\n${area.text}`]),
  ];

  for (const [field, text] of texts) {
    if (/[–—]/.test(text)) {
      warnings.push({ field, message: "inneholder tankestrek (– eller —). Bruk komma, punktum eller kolon i stedet." });
    }
  }

  const headings: [string, string][] = [
    ...draft.rules.map((rule, i): [string, string] => [`Regel ${i + 1}`, rule.title]),
    ...draft.areas.map((area, i): [string, string] => [`Område ${i + 1}`, area.title]),
    ["Overskrift for områdene", draft.areasHeading],
  ];
  for (const [field, heading] of headings) {
    if (heading.includes(":")) warnings.push({ field, message: "har kolon i overskriften." });
  }

  const allText = texts.map(([, text]) => text).join("\n");
  if (/\bSopra\b(?!\s+Steria)|\bSSG\b/.test(allText)) {
    warnings.push({ field: "Teksten", message: "nevner selskapet uten å skrive Sopra Steria fullt ut." });
  }

  if (buildDescription(draft).length > DESCRIPTION_MAX) {
    warnings.push({ field: "Beskrivelse", message: `er lengre enn ${DESCRIPTION_MAX} tegn. Korte ned svarene i steg 2.` });
  }

  return warnings;
}
