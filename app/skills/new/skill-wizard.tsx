"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import SkillMarkdown from "@/components/skill-markdown";
import TestCasesEditor from "@/components/test-cases-editor";
import { validateTests } from "@/lib/skill-tests";
import { ownerFolder, parseOwnerKey } from "@/lib/owners";
import {
  DESCRIPTION_MAX,
  SKILL_NAME_MAX,
  SKILL_NAME_PATTERN,
  STANDARD_CHECK,
  buildDescription,
  buildSkillMarkdown,
  draftWarnings,
  emptyDraft,
  lines,
  slugify,
  type SkillDraft,
} from "@/lib/skill-template";
import { createSkillAction, type CreateSkillState } from "./actions";

const STORAGE_KEY = "tm-skills:ny-skill-utkast";

type StepId = "grunnlag" | "formal" | "rolle" | "regler" | "innhold" | "prosess" | "kvalitet" | "eksempel" | "tester" | "oversikt";

const STEPS: { id: StepId; title: string; intro: string }[] = [
  { id: "grunnlag", title: "Navn og avdeling", intro: "Gi skillen et navn og velg hvilken avdeling den hører til." },
  {
    id: "formal",
    title: "Formål",
    intro: "Svarene blir beskrivelsen. AI-verktøyet leser den for å avgjøre når skillen skal brukes, så vær konkret.",
  },
  { id: "rolle", title: "Rolle", intro: "Beskriv hvem AI-en skal være og hva den alltid skal levere." },
  {
    id: "regler",
    title: "Regler og avklaringer",
    intro: "Reglene AI-en aldri skal bryte, og hva den må spørre om før den starter.",
  },
  {
    id: "innhold",
    title: "Innhold",
    intro: "Delene AI-en skal gå gjennom eller fylle ut. Dette er kjernen i skillen.",
  },
  { id: "prosess", title: "Prosess og output", intro: "Hvordan AI-en jobber, og hvordan resultatet skal se ut." },
  { id: "kvalitet", title: "Kvalitetssjekk", intro: "Hva AI-en skal sjekke før den leverer, og hvordan den gir seg selv karakter." },
  { id: "eksempel", title: "Eksempel", intro: "Et eksempel viser AI-en hva godt resultat er. Det er ofte den delen som betyr mest." },
  {
    id: "tester",
    title: "Testtilfeller",
    intro: "Testtilfellene brukes av den som godkjenner skillen. De kjører oppgavene i Copilot og sjekker at svaret holder mål. Lag gjerne to eller tre.",
  },
  {
    id: "oversikt",
    title: "Se over og send",
    intro: "Slik blir skillen. Når du sender den, må en annen person teste og godkjenne den før den blir publisert.",
  },
];

type StoredDraft = { draft: SkillDraft; step: number; nameTouched: boolean; newDepartment: boolean };

function Question({
  id,
  label,
  help,
  required,
  children,
}: {
  id?: string;
  label: string;
  help?: ReactNode;
  required?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="wizard-question">
      <label htmlFor={id}>
        {label}
        {required && <span className="wizard-required"> (må fylles ut)</span>}
      </label>
      {help && <p className="editor-help">{help}</p>}
      {children}
    </div>
  );
}

export default function SkillWizard({
  departments,
  defaultDepartment,
  personalKey,
  forcedOwner,
}: {
  departments: { id: string; name: string }[];
  defaultDepartment: string;
  personalKey: string;
  forcedOwner: string | null;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState<SkillDraft>(() => emptyDraft(forcedOwner ?? personalKey));
  const [step, setStep] = useState(0);
  const [visited, setVisited] = useState(0);
  const [nameTouched, setNameTouched] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [restored, setRestored] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const loadedRef = useRef(false);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [state, formAction, pending] = useActionState<CreateSkillState, FormData>(createSkillAction, {
    error: null,
  });

  // Hent lagret utkast fra nettleseren, slik at man kan fortsette senere.
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const stored = JSON.parse(raw) as StoredDraft;
        const hasContent = Boolean(
          stored?.draft && (stored.draft.title?.trim() || stored.draft.whatItDoes?.trim() || stored.draft.role?.trim())
        );
        if (hasContent) {
          // eslint-disable-next-line react-hooks/set-state-in-effect -- engangs gjenoppretting fra localStorage
          setDraft({
            ...emptyDraft(forcedOwner ?? personalKey),
            ...stored.draft,
            department: forcedOwner ?? stored.draft.department ?? defaultDepartment,
            tests: stored.draft.tests?.length ? stored.draft.tests : [{ prompt: "", expected: "" }],
          });
          setStep(Math.min(stored.step ?? 0, STEPS.length - 1));
          setVisited(Math.min(stored.step ?? 0, STEPS.length - 1));
          setNameTouched(Boolean(stored.nameTouched));
          setRestored(true);
        }
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    loadedRef.current = true;
  }, [defaultDepartment, forcedOwner, personalKey]);

  useEffect(() => {
    if (!loadedRef.current || state.created) return;
    const stored: StoredDraft = { draft, step, nameTouched, newDepartment: false };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stored));
  }, [draft, step, nameTouched, state.created]);

  useEffect(() => {
    if (!state.created) return;
    window.localStorage.removeItem(STORAGE_KEY);
    router.push(`/godkjenning/${state.created.iid}?sendt=1`);
  }, [state.created, router]);

  function update<K extends keyof SkillDraft>(key: K, value: SkillDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function updateTitle(title: string) {
    setDraft((current) => ({ ...current, title, name: nameTouched ? current.name : slugify(title) }));
  }

  const description = useMemo(() => buildDescription(draft), [draft]);
  const markdown = useMemo(() => buildSkillMarkdown(draft), [draft]);
  const warnings = useMemo(() => draftWarnings(draft), [draft]);

  // Hva som mangler i hvert steg før man kan gå videre.
  function stepErrors(index: number): string[] {
    const errors: string[] = [];
    switch (STEPS[index].id) {
      case "grunnlag":
        if (!draft.title.trim()) errors.push("Skriv en tittel.");
        if (!SKILL_NAME_PATTERN.test(draft.name) || draft.name.length > SKILL_NAME_MAX)
          errors.push("Det tekniske navnet kan bare ha små bokstaver, tall og bindestrek.");
        if (!draft.department.startsWith("@") && !departments.some((d) => d.id === draft.department))
          errors.push("Velg hvem skillen skal tilhøre.");
        break;
      case "formal":
        if (!draft.whatItDoes.trim()) errors.push("Beskriv hva skillen gjør.");
        if (!draft.whenToUse.trim()) errors.push("Beskriv når skillen skal brukes.");
        if (description.length > DESCRIPTION_MAX)
          errors.push(`Beskrivelsen er ${description.length} tegn. Maks er ${DESCRIPTION_MAX}.`);
        break;
      case "rolle":
        if (!draft.role.trim()) errors.push("Beskriv hvem AI-en skal være.");
        if (!draft.alwaysDeliver.trim()) errors.push("Beskriv hva AI-en alltid skal levere.");
        break;
      case "regler":
        if (lines(draft.clarifications).length === 0) errors.push("Skriv minst én ting AI-en skal avklare.");
        break;
      case "innhold":
        if (!draft.areas.some((area) => area.title.trim())) errors.push("Legg inn minst én del med tittel.");
        break;
      case "prosess":
        if (lines(draft.processSteps).length === 0) errors.push("Skriv minst ett steg i prosessen.");
        break;
      case "kvalitet":
        if (lines(draft.checklist).length === 0) errors.push("Skriv minst ett punkt i hurtigsjekken.");
        if (draft.dimensions.some((dimension) => !dimension.name.trim() || !dimension.question.trim()))
          errors.push("Fyll ut navn og spørsmål for alle fem dimensjonene.");
        break;
      case "eksempel":
        if (!draft.exampleInput.trim()) errors.push("Skriv et eksempel på innspill fra bruker.");
        if (!draft.exampleOutput.trim()) errors.push("Skriv hvordan ferdig resultat ser ut.");
        break;
      case "tester": {
        const testError = validateTests(draft.tests ?? []);
        if (testError) errors.push(testError);
        break;
      }
    }
    return errors;
  }

  const currentErrors = stepErrors(step);
  const firstInvalidStep = STEPS.findIndex((_, index) => index < STEPS.length - 1 && stepErrors(index).length > 0);

  function goTo(index: number) {
    setStep(index);
    setVisited((current) => Math.max(current, index));
    setShowErrors(false);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  function next() {
    if (currentErrors.length > 0) {
      setShowErrors(true);
      return;
    }
    goTo(Math.min(step + 1, STEPS.length - 1));
  }

  function reset() {
    if (!window.confirm("Vil du slette utkastet og starte på nytt?")) return;
    window.localStorage.removeItem(STORAGE_KEY);
    setDraft(emptyDraft(forcedOwner ?? personalKey));
    setNameTouched(false);
    setRestored(false);
    setVisited(0);
    goTo(0);
  }

  const current = STEPS[step];

  return (
    <div className="wizard">
      <nav className="wizard-steps" aria-label="Steg">
        <ol>
          {STEPS.map((item, index) => (
            <li key={item.id}>
              <button
                type="button"
                className={`wizard-step${index === step ? " active" : ""}${index < step ? " done" : ""}`}
                aria-current={index === step ? "step" : undefined}
                disabled={index > visited}
                onClick={() => goTo(index)}
              >
                <span className="wizard-step-number">{index + 1}</span>
                <span>{item.title}</span>
              </button>
            </li>
          ))}
        </ol>
        <button type="button" className="wizard-reset" onClick={reset}>
          Start på nytt
        </button>
      </nav>

      <section className="wizard-panel">
        {restored && step === 0 && (
          <p className="wizard-restored">Vi fant et utkast du startet på tidligere, og har hentet det inn.</p>
        )}

        <p className="eyebrow">
          STEG {step + 1} AV {STEPS.length}
        </p>
        <h2 ref={headingRef} tabIndex={-1} className="wizard-title">
          {current.title}
        </h2>
        <p className="wizard-intro">{current.intro}</p>

        <div className="wizard-body">
          {current.id === "grunnlag" && (
            <>
              <Question id="title" label="Hva skal skillen hete?" required help="Kort og beskrivende, for eksempel «ADR-skriving» eller «Leverandørvurdering».">
                <input id="title" value={draft.title} onChange={(e) => updateTitle(e.target.value)} placeholder="ADR-skriving" />
              </Question>
              <Question
                id="subtitle"
                label="Hva hjelper den med, med noen få ord?"
                help="Blir undertittel i overskriften. For eksempel «Dokumenter arkitekturbeslutninger»."
              >
                <input id="subtitle" value={draft.subtitle} onChange={(e) => update("subtitle", e.target.value)} placeholder="Dokumenter arkitekturbeslutninger" />
              </Question>
              <Question
                id="name"
                label="Teknisk navn"
                required
                help="Brukes som mappenavn og av AI-verktøyene. Lages automatisk fra tittelen, men du kan endre det."
              >
                <input
                  id="name"
                  className="wizard-mono"
                  value={draft.name}
                  onChange={(e) => {
                    setNameTouched(true);
                    update("name", e.target.value.toLowerCase());
                  }}
                  placeholder="adr-skriving"
                />
              </Question>
              <Question label="Hvem skal skillen tilhøre?" required>
                <div className="owner-choice" role="radiogroup" aria-label="Hvem skal skillen tilhøre?">
                  <label className={draft.department.startsWith("@") ? "owner-option selected" : "owner-option"}>
                    <input
                      type="radio"
                      name="owner-type"
                      checked={draft.department.startsWith("@")}
                      onChange={() => update("department", personalKey)}
                    />
                    <span>
                      <strong>Meg, som personlig skill</strong>
                      <br />
                      Vises under Mine skills. Bare du kan endre den.
                    </span>
                  </label>
                  <label className={!draft.department.startsWith("@") ? "owner-option selected" : "owner-option"}>
                    <input
                      type="radio"
                      name="owner-type"
                      checked={!draft.department.startsWith("@")}
                      onChange={() => update("department", defaultDepartment)}
                    />
                    <span>
                      <strong>Avdelingen, som felles skill</strong>
                      <br />
                      Representerer hvordan hele avdelingen jobber. Alle kan foreslå endringer.
                    </span>
                  </label>
                </div>
                {!draft.department.startsWith("@") && (
                  <select
                    id="department"
                    aria-label="Avdeling"
                    value={draft.department}
                    onChange={(e) => update("department", e.target.value)}
                  >
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name}
                      </option>
                    ))}
                  </select>
                )}
              </Question>
            </>
          )}

          {current.id === "formal" && (
            <>
              <Question
                id="whatItDoes"
                label={`Hva gjør skillen? Fullfør setningen «${draft.title || "Skillen"} …»`}
                required
                help="Si hva den lager eller vurderer, og hva den tar utgangspunkt i."
              >
                <textarea
                  id="whatItDoes"
                  rows={4}
                  value={draft.whatItDoes}
                  onChange={(e) => update("whatItDoes", e.target.value)}
                  placeholder="lager en Architecture Decision Record (ADR) fra møtenotater, e-posttråder eller muntlige diskusjoner"
                />
              </Question>
              <Question
                id="whenToUse"
                label="Når skal den brukes? Fullfør setningen «Bruk den når …»"
                required
                help="Ta med situasjoner og ord brukeren typisk sier. Det er dette som får AI-en til å velge skillen."
              >
                <textarea
                  id="whenToUse"
                  rows={4}
                  value={draft.whenToUse}
                  onChange={(e) => update("whenToUse", e.target.value)}
                  placeholder="et team har valgt teknologi eller plattform, når en tidligere beslutning skal erstattes, eller når noen spør «hvorfor gjorde vi det slik?»"
                />
              </Question>
              <div className="wizard-generated">
                <p className="wizard-generated-label">
                  Beskrivelse som blir lagret{" "}
                  <span className={description.length > DESCRIPTION_MAX ? "wizard-over" : ""}>
                    ({description.length} / {DESCRIPTION_MAX} tegn)
                  </span>
                </p>
                <p>{description}</p>
              </div>
            </>
          )}

          {current.id === "rolle" && (
            <>
              <Question
                id="role"
                label="Hvem skal AI-en være? Fullfør setningen «Du er …»"
                required
                help="Beskriv en erfaren fagperson. Jo mer konkret, jo bedre blir tonen og vurderingene."
              >
                <textarea
                  id="role"
                  rows={3}
                  value={draft.role}
                  onChange={(e) => update("role", e.target.value)}
                  placeholder="en erfaren løsningsarkitekt som har overtatt mange systemer uten dokumentasjon"
                />
              </Question>
              <Question id="audience" label="Hvem er resultatet for? Fullfør setningen «Du skriver for …»">
                <textarea
                  id="audience"
                  rows={2}
                  value={draft.audience}
                  onChange={(e) => update("audience", e.target.value)}
                  placeholder="den som kommer etter deg, som ikke var i møtet og lurer på hvorfor ting er som de er"
                />
              </Question>
              <Question id="alwaysDeliver" label="Hva skal AI-en alltid levere? Fullfør setningen «Lever alltid …»" required>
                <input
                  id="alwaysDeliver"
                  value={draft.alwaysDeliver}
                  onChange={(e) => update("alwaysDeliver", e.target.value)}
                  placeholder="en ferdig ADR"
                />
              </Question>
              <label className="wizard-check">
                <input type="checkbox" checked={draft.readOnly} onChange={(e) => update("readOnly", e.target.checked)} />
                <span>
                  <strong>Skillen skal bare lese og vurdere, ikke endre filer.</strong>
                  <br />
                  Velg dette for revisjoner og gjennomganger. AI-en får da bare lese- og søkeverktøy.
                </span>
              </label>
            </>
          )}

          {current.id === "regler" && (
            <>
              <div className="wizard-generated">
                <p className="wizard-generated-label">Legges alltid til automatisk</p>
                <p>Ingen tankestrek og ingen kolon i overskrifter. Sopra Steria skrives alltid fullt ut.</p>
              </div>
              <Question
                label="Hvilke regler skal AI-en aldri bryte?"
                help="Typisk to til fem regler. Et før og etter-eksempel gjør regelen mye tydeligere for AI-en."
              >
                <div className="wizard-repeat">
                  {draft.rules.map((rule, index) => (
                    <fieldset key={index} className="wizard-card">
                      <legend>Regel {index + 1}</legend>
                      <input
                        aria-label={`Regel ${index + 1}, overskrift`}
                        value={rule.title}
                        onChange={(e) => update("rules", draft.rules.map((r, i) => (i === index ? { ...r, title: e.target.value } : r)))}
                        placeholder="Konteksten er det viktigste"
                      />
                      <textarea
                        aria-label={`Regel ${index + 1}, forklaring`}
                        rows={2}
                        value={rule.text}
                        onChange={(e) => update("rules", draft.rules.map((r, i) => (i === index ? { ...r, text: e.target.value } : r)))}
                        placeholder="Forklar regelen og hvorfor den er viktig."
                      />
                      <details open={Boolean(rule.before || rule.after)}>
                        <summary>Legg til før og etter-eksempel</summary>
                        <input
                          aria-label={`Regel ${index + 1}, før`}
                          value={rule.before}
                          onChange={(e) => update("rules", draft.rules.map((r, i) => (i === index ? { ...r, before: e.target.value } : r)))}
                          placeholder="Før: Vi valgte PostgreSQL."
                        />
                        <input
                          aria-label={`Regel ${index + 1}, etter`}
                          value={rule.after}
                          onChange={(e) => update("rules", draft.rules.map((r, i) => (i === index ? { ...r, after: e.target.value } : r)))}
                          placeholder="Etter: Vi trengte en relasjonsdatabase teamet kunne drifte selv i Azure …"
                        />
                      </details>
                      <button
                        type="button"
                        className="wizard-remove"
                        onClick={() => update("rules", draft.rules.filter((_, i) => i !== index))}
                      >
                        Fjern regel
                      </button>
                    </fieldset>
                  ))}
                  <button
                    type="button"
                    className="secondary-link"
                    onClick={() => update("rules", [...draft.rules, { title: "", text: "", before: "", after: "" }])}
                  >
                    + Legg til regel
                  </button>
                </div>
              </Question>
              <Question
                id="clarifications"
                label="Hva må AI-en spørre om hvis det mangler?"
                required
                help="Én ting per linje. AI-en spør brukeren om dette før den starter."
              >
                <textarea
                  id="clarifications"
                  rows={5}
                  value={draft.clarifications}
                  onChange={(e) => update("clarifications", e.target.value)}
                  placeholder={"Hvilken beslutning som er tatt\nHvilke alternativer som ble vurdert\nHvem som tok beslutningen, og når"}
                />
              </Question>
            </>
          )}

          {current.id === "innhold" && (
            <>
              <Question
                id="areasHeading"
                label="Hva kaller du delene?"
                help="Blir overskriften for denne delen, for eksempel «Vurderingsområder» eller «Elementer i en ADR»."
              >
                <input id="areasHeading" value={draft.areasHeading} onChange={(e) => update("areasHeading", e.target.value)} />
              </Question>
              <Question
                label="Hvilke deler skal AI-en gå gjennom eller fylle ut?"
                required
                help="Delene nummereres automatisk. Forklar kort hva AI-en skal se etter eller skrive i hver del."
              >
                <div className="wizard-repeat">
                  {draft.areas.map((area, index) => (
                    <fieldset key={index} className="wizard-card">
                      <legend>Del {index + 1}</legend>
                      <input
                        aria-label={`Del ${index + 1}, tittel`}
                        value={area.title}
                        onChange={(e) => update("areas", draft.areas.map((a, i) => (i === index ? { ...a, title: e.target.value } : a)))}
                        placeholder="Kontekst"
                      />
                      <textarea
                        aria-label={`Del ${index + 1}, forklaring`}
                        rows={3}
                        value={area.text}
                        onChange={(e) => update("areas", draft.areas.map((a, i) => (i === index ? { ...a, text: e.target.value } : a)))}
                        placeholder="Situasjonen og kreftene som påvirket valget. Hva var problemet? Hvilke krav og rammer gjaldt?"
                      />
                      <div className="wizard-card-actions">
                        <button
                          type="button"
                          className="wizard-remove"
                          disabled={index === 0}
                          onClick={() => {
                            const next = [...draft.areas];
                            [next[index - 1], next[index]] = [next[index], next[index - 1]];
                            update("areas", next);
                          }}
                        >
                          Flytt opp
                        </button>
                        <button
                          type="button"
                          className="wizard-remove"
                          disabled={draft.areas.length === 1}
                          onClick={() => update("areas", draft.areas.filter((_, i) => i !== index))}
                        >
                          Fjern del
                        </button>
                      </div>
                    </fieldset>
                  ))}
                  <button
                    type="button"
                    className="secondary-link"
                    onClick={() => update("areas", [...draft.areas, { title: "", text: "" }])}
                  >
                    + Legg til del
                  </button>
                </div>
              </Question>
            </>
          )}

          {current.id === "prosess" && (
            <>
              <Question id="processSteps" label="Hvilke steg skal AI-en følge?" required help="Ett steg per linje. Siste steg, «Lever ferdig versjon», legges til automatisk.">
                <textarea
                  id="processSteps"
                  rows={5}
                  value={draft.processSteps}
                  onChange={(e) => update("processSteps", e.target.value)}
                />
              </Question>
              <Question
                id="selfCheck"
                label="Hvilke kontrollspørsmål skal AI-en stille seg selv før levering?"
                help="Ett per linje. For eksempel «Forstår en ny utvikler om to år hvorfor vi valgte dette?»"
              >
                <textarea
                  id="selfCheck"
                  rows={3}
                  value={draft.selfCheck}
                  onChange={(e) => update("selfCheck", e.target.value)}
                  placeholder={"Forstår en ny utvikler om to år hvorfor vi valgte dette, uten å spørre noen?\nEr de negative konsekvensene med?"}
                />
              </Question>
              <Question
                id="outputTemplate"
                label="Hvordan skal resultatet se ut?"
                help="Valgfritt, men anbefalt. Skriv en mal med overskriftene resultatet skal ha."
              >
                <textarea
                  id="outputTemplate"
                  className="wizard-mono"
                  rows={8}
                  value={draft.outputTemplate}
                  onChange={(e) => update("outputTemplate", e.target.value)}
                  placeholder={"# ADR-<nr> <Tittel>\n\n## Status\n## Kontekst\n## Beslutning\n## Konsekvenser"}
                />
              </Question>
            </>
          )}

          {current.id === "kvalitet" && (
            <>
              <Question
                id="checklist"
                label="Hva skal AI-en krysse av for før den leverer?"
                required
                help={<>Ett punkt per linje, gjerne som spørsmål. «{STANDARD_CHECK}» legges til automatisk.</>}
              >
                <textarea
                  id="checklist"
                  rows={6}
                  value={draft.checklist}
                  onChange={(e) => update("checklist", e.target.value)}
                  placeholder={"Handler ADR-en om én beslutning?\nEr negative konsekvenser med?\nEr status og dato satt?"}
                />
              </Question>
              <Question
                label="Hvilke fem dimensjoner skal AI-en gi seg selv karakter på?"
                required
                help="Hver dimensjon gir inntil 10 poeng. Under 35 av 50 betyr at AI-en reviderer. Forslagene kan brukes som de er."
              >
                <div className="wizard-dimensions">
                  {draft.dimensions.map((dimension, index) => (
                    <div key={index} className="wizard-dimension">
                      <input
                        aria-label={`Dimensjon ${index + 1}, navn`}
                        value={dimension.name}
                        onChange={(e) => update("dimensions", draft.dimensions.map((d, i) => (i === index ? { ...d, name: e.target.value } : d)))}
                      />
                      <input
                        aria-label={`Dimensjon ${index + 1}, spørsmål`}
                        value={dimension.question}
                        onChange={(e) => update("dimensions", draft.dimensions.map((d, i) => (i === index ? { ...d, question: e.target.value } : d)))}
                      />
                    </div>
                  ))}
                </div>
              </Question>
            </>
          )}

          {current.id === "eksempel" && (
            <>
              <Question id="exampleInput" label="Hva kan en bruker typisk gi AI-en?" required help="Et realistisk innspill, gjerne litt rotete, slik det ser ut i virkeligheten.">
                <textarea
                  id="exampleInput"
                  rows={4}
                  value={draft.exampleInput}
                  onChange={(e) => update("exampleInput", e.target.value)}
                  placeholder="Vi bestemte i arkitekturmøtet i dag at vi bruker Azure Service Bus mellom søknadsportalen og saksbehandlingen …"
                />
              </Question>
              <Question id="exampleWeaknesses" label="Hva er typisk svakt i et første utkast?" help="Ett punkt per linje. Hjelper AI-en å unngå vanlige feil.">
                <textarea
                  id="exampleWeaknesses"
                  rows={3}
                  value={draft.exampleWeaknesses}
                  onChange={(e) => update("exampleWeaknesses", e.target.value)}
                  placeholder="Negative konsekvenser mangler."
                />
              </Question>
              <Question id="exampleOutput" label="Hvordan ser et godt, ferdig resultat ut?" required help="Du kan bruke markdown, for eksempel ## for overskrifter og - for punkter.">
                <textarea
                  id="exampleOutput"
                  className="wizard-mono"
                  rows={12}
                  value={draft.exampleOutput}
                  onChange={(e) => update("exampleOutput", e.target.value)}
                />
              </Question>
            </>
          )}

          {current.id === "tester" && (
            <>
              <div className="wizard-generated">
                <p className="wizard-generated-label">Slik lager du gode testtilfeller</p>
                <p>
                  Bruk realistiske oppgaver, gjerne én enkel og én vanskelig. Skriv konkret hva svaret
                  må inneholde, slik at testeren kan avgjøre om det er bestått uten å spørre deg.
                </p>
              </div>
              {draft.exampleInput.trim() && !(draft.tests ?? []).some((test) => test.prompt.trim()) && (
                <button
                  type="button"
                  className="secondary-link"
                  onClick={() =>
                    update("tests", [
                      {
                        prompt: draft.exampleInput,
                        expected: "Svaret skal ligne på den ferdige versjonen i eksemplet, med samme struktur og nivå.",
                      },
                    ])
                  }
                >
                  Bruk eksemplet som første testtilfelle
                </button>
              )}
              <TestCasesEditor
                tests={draft.tests?.length ? draft.tests : [{ prompt: "", expected: "" }]}
                onChange={(tests) => update("tests", tests)}
              />
            </>
          )}

          {current.id === "oversikt" && (
            <>
              {firstInvalidStep >= 0 && (
                <section className="notice notice-error" role="alert">
                  <span className="notice-mark" aria-hidden="true">!</span>
                  <div>
                    <h2>Noe mangler</h2>
                    <p>
                      Steg {firstInvalidStep + 1} ({STEPS[firstInvalidStep].title}): {stepErrors(firstInvalidStep).join(" ")}{" "}
                      <button type="button" className="wizard-inline-link" onClick={() => goTo(firstInvalidStep)}>
                        Gå til steget
                      </button>
                    </p>
                  </div>
                </section>
              )}

              {warnings.length > 0 && (
                <section className="notice" role="status">
                  <span className="notice-mark" aria-hidden="true">i</span>
                  <div>
                    <h2>Husreglene</h2>
                    <ul className="wizard-warnings">
                      {warnings.map((warning, index) => (
                        <li key={index}>
                          {warning.field} {warning.message}
                        </li>
                      ))}
                    </ul>
                    <p>Du kan opprette skillen likevel, men den blir mer lik de andre om du retter dette.</p>
                  </div>
                </section>
              )}

              <dl className="skill-detail-metadata">
                <div><dt>Lagres som</dt><dd className="wizard-mono">{ownerFolder(parseOwnerKey(draft.department))}/{draft.name}/SKILL.md</dd></div>
                <div><dt>Versjon</dt><dd>1.0.0</dd></div>
                <div><dt>Verktøy</dt><dd>{draft.readOnly ? "Bare lesing" : "Lesing og skriving"}</dd></div>
              </dl>

              <div className="editor-content-bar">
                <span className="wizard-generated-label">Forhåndsvisning</span>
                <div className="editor-modes" role="group" aria-label="Visning">
                  <button type="button" className={showRaw ? "editor-mode" : "editor-mode active"} aria-pressed={!showRaw} onClick={() => setShowRaw(false)}>
                    Slik ser den ut
                  </button>
                  <button type="button" className={showRaw ? "editor-mode active" : "editor-mode"} aria-pressed={showRaw} onClick={() => setShowRaw(true)}>
                    Markdown
                  </button>
                </div>
              </div>
              {showRaw ? (
                <pre className="wizard-raw">{markdown}</pre>
              ) : (
                <article className="markdown-content">
                  <SkillMarkdown>{markdown.replace(/^---[\s\S]*?\n---\n/, "")}</SkillMarkdown>
                </article>
              )}
              <p className="editor-help">
                {(draft.tests ?? []).length} testtilfelle{(draft.tests ?? []).length === 1 ? "" : "r"} følger med.
                Skillen blir synlig i katalogen først når en annen person har testet og godkjent den.
              </p>

              {state.error && (
                <section className="notice notice-error" role="alert">
                  <span className="notice-mark" aria-hidden="true">!</span>
                  <div>
                    <h2>Skillen ble ikke sendt</h2>
                    <p>{state.error}</p>
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {showErrors && currentErrors.length > 0 && (
          <div className="wizard-errors" role="alert">
            <strong>Før du går videre:</strong>
            <ul>
              {currentErrors.map((error) => (
                <li key={error}>{error}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="editor-actions wizard-nav">
          {step > 0 && (
            <button type="button" className="secondary-link" onClick={() => goTo(step - 1)}>
              ← Tilbake
            </button>
          )}
          {current.id !== "oversikt" ? (
            <button type="button" className="primary-link" onClick={next}>
              Neste <span aria-hidden="true">→</span>
            </button>
          ) : (
            <form action={formAction}>
              <input type="hidden" name="draft" value={JSON.stringify(draft)} />
              <button className="primary-link" type="submit" disabled={pending || firstInvalidStep >= 0 || Boolean(state.created)}>
                {pending || state.created ? "Sender …" : "Send til godkjenning"}
              </button>
            </form>
          )}
          <Link className="wizard-cancel" href="/skills">
            Avbryt (utkastet lagres i nettleseren)
          </Link>
        </div>
      </section>
    </div>
  );
}
