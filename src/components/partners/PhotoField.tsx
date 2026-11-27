"use client";

import { useState } from "react";
import { compressImage, type CompressOptions } from "@/lib/imageCompress";
import styles from "./Partners.module.css";

interface PhotoFieldProps {
  id: string;
  label: string;
  hint: string;
  optional?: boolean;
  options: CompressOptions;
  value: string;
  error?: string;
  wide?: boolean;
  disabled?: boolean;
  onChange: (dataUrl: string) => void;
}

/** File picker that shrinks the photo in the browser and shows a preview. */
export function PhotoField({
  id,
  label,
  hint,
  optional,
  options,
  value,
  error,
  wide,
  disabled,
  onChange,
}: PhotoFieldProps) {
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState("");
  const shown = localError || error || "";

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setLocalError("");
    const res = await compressImage(file, options);
    setBusy(false);
    if (res.ok) onChange(res.dataUrl);
    else {
      onChange("");
      setLocalError(res.message);
    }
  }

  return (
    <div className={`${styles.field} ${styles.fieldFull}`}>
      <label htmlFor={id} className={styles.fieldLabel}>
        {label} {optional ? <span className={styles.optional}>(optional)</span> : null}
      </label>
      <input
        id={id}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic"
        disabled={disabled || busy}
        aria-invalid={Boolean(shown)}
        aria-describedby={`${id}-hint`}
        onChange={onFile}
      />
      <p id={`${id}-hint`} className={styles.hint}>
        {busy ? "Preparing photo…" : hint}
      </p>
      {value ? (
        <img
          src={value}
          alt={`Preview: ${label}`}
          className={`${styles.preview} ${wide ? styles.previewWide : ""}`}
        />
      ) : null}
      {shown ? (
        <p className={styles.error} role="alert">
          {shown}
        </p>
      ) : null}
    </div>
  );
}
