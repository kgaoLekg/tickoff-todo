"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: string;
  label: string; // accessible name of the input
  maxLength: number;
  onSave: (value: string) => Promise<void>;
  onDone: () => void;
  className?: string;
};

/** Text input that saves on Enter or blur and cancels on Escape. */
export default function InlineEdit({ value, label, maxLength, onSave, onDone, className }: Props) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const finished = useRef(false);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);

  async function commit() {
    if (finished.current || saving) return;
    const next = draft.trim();
    if (!next) {
      setError("Can't be empty.");
      ref.current?.focus();
      return;
    }
    if (next === value) {
      finished.current = true;
      return onDone();
    }
    setSaving(true);
    try {
      await onSave(next);
      finished.current = true;
      onDone();
    } catch (err) {
      setError((err as Error).message);
      setSaving(false);
    }
  }

  return (
    <span className={`inline-edit ${className ?? ""}`}>
      <input
        ref={ref}
        value={draft}
        maxLength={maxLength}
        aria-label={label}
        aria-invalid={!!error}
        disabled={saving}
        onChange={(e) => {
          setDraft(e.target.value);
          setError("");
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit();
          } else if (e.key === "Escape") {
            e.preventDefault();
            finished.current = true;
            onDone();
          }
        }}
        onBlur={() => {
          if (!error) commit();
        }}
      />
      {error && (
        <span className="field-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
