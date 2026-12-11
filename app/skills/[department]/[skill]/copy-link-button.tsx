"use client";

import { useState } from "react";

export default function CopyLinkButton() {
  const [message, setMessage] = useState("");

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("Lenken er kopiert.");
    } catch {
      setMessage("Klarte ikke å kopiere lenken i denne nettleseren.");
    }
  }

  return (
    <div className="copy-link-control">
      <button className="secondary-link" onClick={copyLink} type="button">
        Kopier lenke <span aria-hidden="true">⧉</span>
      </button>
      <span aria-live="polite">{message}</span>
    </div>
  );
}