"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { deleteSkillAction, type DeleteSkillState } from "./actions";

export default function DeleteForm({
  department,
  skill,
  lastCommitId,
  fileCount,
  cancelHref,
}: {
  department: string;
  skill: string;
  lastCommitId: string;
  fileCount: number;
  cancelHref: string;
}) {
  const [typedName, setTypedName] = useState("");
  const [understood, setUnderstood] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [state, formAction, pending] = useActionState<DeleteSkillState, FormData>(deleteSkillAction, {
    error: null,
  });
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const nameMatches = typedName.trim() === skill;
  const ready = nameMatches && understood && !pending;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirming && !dialog.open) dialog.showModal();
    if (!confirming && dialog.open) dialog.close();
  }, [confirming]);

  return (
    <form ref={formRef} action={formAction} className="delete-form">
      <input type="hidden" name="department" value={department} />
      <input type="hidden" name="skill" value={skill} />
      <input type="hidden" name="lastCommitId" value={lastCommitId} />

      {state.error && (
        <section className="notice notice-error" role="alert">
          <span className="notice-mark" aria-hidden="true">!</span>
          <div>
            <h2>Slettingen ble ikke sendt</h2>
            <p>{state.error}</p>
          </div>
        </section>
      )}

      <label className="wizard-check delete-check">
        <input
          type="checkbox"
          name="understood"
          checked={understood}
          onChange={(event) => setUnderstood(event.target.checked)}
        />
        <span>
          Jeg forstår at skillen og {fileCount === 1 ? "filen" : `alle ${fileCount} filene`} i mappen blir
          fjernet fra Innersource for alle, og at den ikke lenger kan lastes ned eller brukes fra portalen.
        </span>
      </label>

      <div className="wizard-question">
        <label htmlFor="confirmName">
          Skriv <code className="delete-name">{skill}</code> for å bekrefte
        </label>
        <input
          id="confirmName"
          name="confirmName"
          className="wizard-mono"
          autoComplete="off"
          spellCheck={false}
          value={typedName}
          onChange={(event) => setTypedName(event.target.value)}
          onPaste={(event) => event.preventDefault()}
          aria-describedby="confirmName-help"
        />
        <p id="confirmName-help" className="editor-help">
          {typedName && !nameMatches ? "Navnet stemmer ikke ennå." : "Du må skrive navnet selv. Lim inn er slått av."}
        </p>
      </div>

      <div className="editor-actions">
        <button type="button" className="danger-button" disabled={!ready} onClick={() => setConfirming(true)}>
          {pending ? "Sender …" : "Send sletting til godkjenning"}
        </button>
        <Link className="secondary-link" href={cancelHref}>
          Avbryt, behold skillen
        </Link>
      </div>

      <dialog
        ref={dialogRef}
        className="delete-dialog"
        aria-labelledby="delete-dialog-title"
        onClose={() => setConfirming(false)}
      >
        <h2 id="delete-dialog-title">Er du sikker?</h2>
        <p>
          Slettingen av <strong>{skill}</strong> sendes til godkjenning. Når den er godkjent, fjernes skillen fra Innersource for alle.
        </p>
        <div className="editor-actions">
          <button
            type="button"
            className="danger-button"
            disabled={pending}
            onClick={() => {
              setConfirming(false);
              formRef.current?.requestSubmit();
            }}
          >
            Ja, send til godkjenning
          </button>
          <button type="button" className="secondary-link" autoFocus onClick={() => setConfirming(false)}>
            Nei, avbryt
          </button>
        </div>
      </dialog>
    </form>
  );
}
