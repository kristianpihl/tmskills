"use client";

import { useActionState, useState } from "react";
import { approveAction, rejectAction, type ReviewState } from "./actions";

export default function DecisionPanel({
  iid,
  sha,
  isAuthor,
  blocker,
  kindLabel,
}: {
  iid: number;
  sha: string;
  isAuthor: boolean;
  blocker: string | null;
  kindLabel: string;
}) {
  const [approveState, approve, approving] = useActionState<ReviewState, FormData>(approveAction, { error: null });
  const [rejectState, reject, rejecting] = useActionState<ReviewState, FormData>(rejectAction, { error: null });
  const [confirmApprove, setConfirmApprove] = useState(false);
  const [reason, setReason] = useState("");

  return (
    <div className="decision-panel">
      {!isAuthor && (
        <form action={approve} className="decision-box decision-approve">
          <input type="hidden" name="iid" value={iid} />
          <input type="hidden" name="sha" value={sha} />
          <h3>Godkjenn</h3>
          {blocker ? (
            <p className="decision-blocker">{blocker}</p>
          ) : (
            <>
              <label className="wizard-check">
                <input
                  type="checkbox"
                  checked={confirmApprove}
                  onChange={(event) => setConfirmApprove(event.target.checked)}
                />
                <span>
                  Jeg har sett gjennom endringen{kindLabel === "Sletting" ? "" : " og testresultatet"}, og den kan
                  publiseres for alle.
                </span>
              </label>
            </>
          )}
          {approveState.error && (
            <p className="test-error" role="alert">
              {approveState.error}
            </p>
          )}
          <button type="submit" className="primary-link" disabled={Boolean(blocker) || !confirmApprove || approving}>
            {approving ? "Godkjenner …" : `Godkjenn ${kindLabel.toLowerCase()}`}
          </button>
        </form>
      )}

      <form action={reject} className="decision-box decision-reject">
        <input type="hidden" name="iid" value={iid} />
        <h3>{isAuthor ? "Trekk tilbake" : "Avvis"}</h3>
        <p className="editor-help">
          {isAuthor
            ? "Du sendte denne endringen selv. Du kan trekke den tilbake, men ikke godkjenne den."
            : "Forklar hva som må rettes. Forfatteren ser begrunnelsen."}
        </p>
        <textarea
          name="reason"
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          placeholder={isAuthor ? "Begrunnelse (valgfritt)" : "Begrunnelse (minst 10 tegn)"}
          aria-label="Begrunnelse"
        />
        {rejectState.error && (
          <p className="test-error" role="alert">
            {rejectState.error}
          </p>
        )}
        <button
          type="submit"
          className="danger-button"
          disabled={rejecting || (!isAuthor && reason.trim().length < 10)}
          onClick={(event) => {
            if (!window.confirm(isAuthor ? "Er du sikker på at du vil trekke tilbake endringen?" : "Er du sikker på at du vil avvise endringen?")) {
              event.preventDefault();
            }
          }}
        >
          {rejecting ? "Lagrer …" : isAuthor ? "Trekk tilbake" : "Avvis endringen"}
        </button>
      </form>
    </div>
  );
}
