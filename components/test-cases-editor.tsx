"use client";

import { MAX_TESTS, type TestCase } from "@/lib/skill-tests";

// Felles skjema for testtilfeller, brukt både i veiviseren og ved redigering.
export default function TestCasesEditor({
  tests,
  onChange,
}: {
  tests: TestCase[];
  onChange: (tests: TestCase[]) => void;
}) {
  function update(index: number, key: keyof TestCase, value: string) {
    onChange(tests.map((test, i) => (i === index ? { ...test, [key]: value } : test)));
  }

  return (
    <div className="wizard-repeat">
      {tests.map((test, index) => (
        <fieldset key={index} className="wizard-card">
          <legend>Testtilfelle {index + 1}</legend>
          <label className="test-label" htmlFor={`test-prompt-${index}`}>
            Hva skal brukeren be AI-en om?
          </label>
          <textarea
            id={`test-prompt-${index}`}
            rows={3}
            value={test.prompt}
            onChange={(event) => update(index, "prompt", event.target.value)}
            placeholder="Skriv en ADR for beslutningen om å bruke Azure Service Bus mellom søknadsportalen og saksbehandlingen. Vi vurderte også Kafka."
          />
          <label className="test-label" htmlFor={`test-expected-${index}`}>
            Hva må et godt svar inneholde?
          </label>
          <textarea
            id={`test-expected-${index}`}
            rows={3}
            value={test.expected}
            onChange={(event) => update(index, "expected", event.target.value)}
            placeholder="En ferdig ADR med status, kontekst, beslutning i aktiv form, Kafka som forkastet alternativ og minst én negativ konsekvens."
          />
          <button
            type="button"
            className="wizard-remove"
            disabled={tests.length === 1}
            onClick={() => onChange(tests.filter((_, i) => i !== index))}
          >
            Fjern testtilfelle
          </button>
        </fieldset>
      ))}
      {tests.length < MAX_TESTS && (
        <button
          type="button"
          className="secondary-link"
          onClick={() => onChange([...tests, { prompt: "", expected: "" }])}
        >
          + Legg til testtilfelle
        </button>
      )}
    </div>
  );
}
