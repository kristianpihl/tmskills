"use client";

import { useActionState, useState } from "react";
import { buildTestPrompt, type TestCase } from "@/lib/skill-tests";
import { recordTestAction, type ReviewState } from "./actions";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className="secondary-link test-copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          window.setTimeout(() => setCopied(false), 2500);
        } catch {
          window.prompt("Kopier teksten under:", text);
        }
      }}
    >
      {copied ? "Kopiert ✓" : label}
    </button>
  );
}

export default function TestRunner({
  iid,
  sha,
  tests,
  skillMarkdown,
}: {
  iid: number;
  sha: string;
  tests: TestCase[];
  skillMarkdown: string;
}) {
  const [state, formAction, pending] = useActionState<ReviewState, FormData>(recordTestAction, { error: null });
  const [outcomes, setOutcomes] = useState<Record<number, string>>({});

  return (
    <form action={formAction} className="test-runner">
      <input type="hidden" name="iid" value={iid} />
      <input type="hidden" name="sha" value={sha} />
      <input type="hidden" name="count" value={tests.length} />

      <ol className="test-steps">
        <li>Åpne Copilot Chat i VS Code (agent- eller chat-modus).</li>
        <li>Trykk «Kopier til Copilot» på et testtilfelle, lim inn og send.</li>
        <li>Sammenlign svaret med «Et godt svar må inneholde», og registrer resultatet.</li>
      </ol>

      {tests.map((test, index) => (
        <fieldset key={index} className="test-case">
          <legend>Testtilfelle {index + 1}</legend>
          <div className="test-case-grid">
            <div>
              <p className="test-label">Oppgave</p>
              <p className="test-text">{test.prompt}</p>
            </div>
            <div>
              <p className="test-label">Et godt svar må inneholde</p>
              <p className="test-text">{test.expected}</p>
            </div>
          </div>
          <CopyButton text={buildTestPrompt(skillMarkdown, test.prompt)} label="Kopier til Copilot" />

          <div className="test-outcome" role="radiogroup" aria-label={`Resultat for testtilfelle ${index + 1}`}>
            <label className={outcomes[index] === "bestatt" ? "test-pass selected" : "test-pass"}>
              <input
                type="radio"
                name={`result-${index}`}
                value="bestatt"
                onChange={() => setOutcomes((current) => ({ ...current, [index]: "bestatt" }))}
              />
              Bestått
            </label>
            <label className={outcomes[index] === "ikke-bestatt" ? "test-fail selected" : "test-fail"}>
              <input
                type="radio"
                name={`result-${index}`}
                value="ikke-bestatt"
                onChange={() => setOutcomes((current) => ({ ...current, [index]: "ikke-bestatt" }))}
              />
              Ikke bestått
            </label>
          </div>
          <textarea
            name={`comment-${index}`}
            rows={2}
            aria-label={`Kommentar til testtilfelle ${index + 1}`}
            placeholder={
              outcomes[index] === "ikke-bestatt"
                ? "Hva var galt eller manglet? (må fylles ut)"
                : "Kommentar (valgfritt)"
            }
          />
        </fieldset>
      ))}

      {state.error && (
        <p className="test-error" role="alert">
          {state.error}
        </p>
      )}
      {state.done && !state.error && (
        <p className="test-saved" role="status">
          Testresultatet er lagret.
        </p>
      )}

      <div className="editor-actions">
        <button
          type="submit"
          className="primary-link"
          disabled={pending || Object.keys(outcomes).length < tests.length}
        >
          {pending ? "Lagrer …" : "Lagre testresultat"}
        </button>
        <CopyButton text={skillMarkdown} label="Kopier hele skillen" />
      </div>
    </form>
  );
}
