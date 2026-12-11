"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import SkillMarkdown from "@/components/skill-markdown";
import TestCasesEditor from "@/components/test-cases-editor";
import type { TestCase } from "@/lib/skill-tests";
import { saveSkill, type SaveSkillState } from "./actions";

type EditorValues = {
  description: string;
  version: string;
  compatibility: string;
  content: string;
};

type ViewMode = "write" | "preview" | "split";

type ToolbarAction = {
  label: string;
  title: string;
  apply: (selected: string) => { text: string; cursorOffset?: number };
  block?: boolean;
};

// Knapper som setter inn markdown, slik at man ikke trenger å huske syntaksen.
const TOOLBAR: ToolbarAction[] = [
  { label: "Overskrift", title: "Overskrift (##)", block: true, apply: (s) => ({ text: `## ${s || "Overskrift"}` }) },
  { label: "Fet", title: "Fet skrift (**tekst**)", apply: (s) => ({ text: `**${s || "fet tekst"}**` }) },
  { label: "Kursiv", title: "Kursiv (_tekst_)", apply: (s) => ({ text: `_${s || "kursiv tekst"}_` }) },
  {
    label: "Punktliste",
    title: "Punktliste (- )",
    block: true,
    apply: (s) => ({ text: (s || "Punkt").split("\n").map((line) => `- ${line}`).join("\n") }),
  },
  {
    label: "Nummerert",
    title: "Nummerert liste (1. )",
    block: true,
    apply: (s) => ({ text: (s || "Steg").split("\n").map((line, i) => `${i + 1}. ${line}`).join("\n") }),
  },
  {
    label: "Sjekkliste",
    title: "Sjekkliste (- [ ] )",
    block: true,
    apply: (s) => ({ text: (s || "Sjekkpunkt").split("\n").map((line) => `- [ ] ${line}`).join("\n") }),
  },
  { label: "Lenke", title: "Lenke ([tekst](adresse))", apply: (s) => ({ text: `[${s || "lenketekst"}](https://)` }) },
  {
    label: "Tabell",
    title: "Sett inn tabell",
    block: true,
    apply: () => ({ text: "| Kolonne 1 | Kolonne 2 |\n|---|---|\n| Verdi | Verdi |" }),
  },
  { label: "Kode", title: "Kodeblokk (```)", block: true, apply: (s) => ({ text: "```\n" + (s || "kode") + "\n```" }) },
];

export default function SkillEditor({
  department,
  skill,
  cancelHref,
  lastCommitId,
  initial,
  initialTests,
}: {
  department: string;
  skill: string;
  cancelHref: string;
  lastCommitId: string;
  initial: EditorValues;
  initialTests: TestCase[];
}) {
  const [values, setValues] = useState<EditorValues>(initial);
  const [mode, setMode] = useState<ViewMode>("split");
  const [tests, setTests] = useState<TestCase[]>(
    initialTests.length ? initialTests : [{ prompt: "", expected: "" }]
  );
  const [state, formAction, pending] = useActionState<SaveSkillState, FormData>(saveSkill, {
    error: null,
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const submittingRef = useRef(false);

  const dirty =
    values.description !== initial.description ||
    values.version !== initial.version ||
    values.compatibility !== initial.compatibility ||
    values.content !== initial.content ||
    JSON.stringify(tests) !== JSON.stringify(initialTests.length ? initialTests : [{ prompt: "", expected: "" }]);

  // Advar før man forlater siden med ulagrede endringer.
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (submittingRef.current) return;
      event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (state.error) submittingRef.current = false;
  }, [state]);

  function update<K extends keyof EditorValues>(key: K, value: EditorValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  function applyToolbar(action: ToolbarAction) {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const { selectionStart: start, selectionEnd: end, value } = textarea;
    const selected = value.slice(start, end);
    let { text } = action.apply(selected);

    // Blokkelementer (overskrift, lister, tabell) skal stå på egen linje.
    if (action.block) {
      const before = value.slice(0, start);
      if (before && !before.endsWith("\n\n")) text = (before.endsWith("\n") ? "\n" : "\n\n") + text;
      const after = value.slice(end);
      if (after && !after.startsWith("\n")) text += "\n";
    }

    const next = value.slice(0, start) + text + value.slice(end);
    update("content", next);

    requestAnimationFrame(() => {
      textarea.focus();
      const position = start + text.length;
      textarea.setSelectionRange(position, position);
    });
  }

  return (
    <form
      action={formAction}
      className="skill-editor"
      onSubmit={() => {
        submittingRef.current = true;
      }}
    >
      <input type="hidden" name="department" value={department} />
      <input type="hidden" name="skill" value={skill} />
      <input type="hidden" name="lastCommitId" value={lastCommitId} />
      <input type="hidden" name="tests" value={JSON.stringify(tests)} />

      {state.error && (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Endringen ble ikke sendt</h2>
            <p>{state.error}</p>
          </div>
        </section>
      )}

      <section className="editor-fields">
        <div className="editor-field editor-field-wide">
          <label htmlFor="description">Beskrivelse</label>
          <p className="editor-help">
            Skriv hva skillen gjør og når den skal brukes. AI-verktøyet bruker denne teksten for å
            velge riktig skill.
          </p>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={1024}
            required
            value={values.description}
            onChange={(event) => update("description", event.target.value)}
          />
          <span className="editor-counter">{values.description.length} / 1024 tegn</span>
        </div>
        <div className="editor-field">
          <label htmlFor="version">Versjon</label>
          <input
            id="version"
            name="version"
            placeholder="1.0.0"
            value={values.version}
            onChange={(event) => update("version", event.target.value)}
          />
        </div>
        <div className="editor-field">
          <label htmlFor="compatibility">Kompatibilitet</label>
          <input
            id="compatibility"
            name="compatibility"
            placeholder="claude-code opencode github-copilot"
            value={values.compatibility}
            onChange={(event) => update("compatibility", event.target.value)}
          />
        </div>
      </section>

      <section className="editor-content">
        <div className="editor-content-bar">
          <label htmlFor="content">Instruksjoner (markdown)</label>
          <div className="editor-modes" role="group" aria-label="Visning">
            {(
              [
                ["write", "Skriv"],
                ["split", "Side om side"],
                ["preview", "Forhåndsvis"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={mode === value ? "editor-mode active" : "editor-mode"}
                aria-pressed={mode === value}
                onClick={() => setMode(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {mode !== "preview" && (
          <div className="editor-toolbar" role="toolbar" aria-label="Formatering">
            {TOOLBAR.map((action) => (
              <button
                key={action.label}
                type="button"
                title={action.title}
                className="editor-tool"
                onClick={() => applyToolbar(action)}
              >
                {action.label}
              </button>
            ))}
          </div>
        )}

        <div className={`editor-panes editor-panes-${mode}`}>
          <textarea
            ref={textareaRef}
            id="content"
            name="content"
            className="editor-textarea"
            spellCheck
            value={values.content}
            onChange={(event) => update("content", event.target.value)}
            hidden={mode === "preview"}
          />
          {mode !== "write" && (
            <div className="markdown-content editor-preview" aria-label="Forhåndsvisning">
              {values.content.trim() ? (
                <SkillMarkdown>{values.content}</SkillMarkdown>
              ) : (
                <p>Ingenting å vise ennå.</p>
              )}
            </div>
          )}
        </div>
      </section>

      <section className="editor-tests">
        <h2 className="editor-section-title">Testtilfeller</h2>
        <p className="editor-help">
          Den som godkjenner endringen, kjører disse oppgavene i Copilot og sjekker at svaret holder mål.
          {initialTests.length === 0 && " Skillen har ingen testtilfeller ennå, så du må legge inn minst ett."}
        </p>
        <TestCasesEditor tests={tests} onChange={setTests} />
      </section>

      <div className="editor-actions">
        <button className="primary-link" type="submit" disabled={pending || !dirty}>
          {pending ? "Sender …" : "Send til godkjenning"}
        </button>
        <Link className="secondary-link" href={cancelHref}>
          Avbryt
        </Link>
        <span className="editor-status" aria-live="polite">
          {dirty ? "Du har endringer som ikke er lagret." : "Ingen endringer ennå."}
        </span>
      </div>
    </form>
  );
}
