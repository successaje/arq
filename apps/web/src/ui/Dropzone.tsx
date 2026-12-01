import { FileUp } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import styles from "./Dropzone.module.css";

/**
 * File drop target that is also a real, keyboard-reachable file input.
 * The whole surface is the label, so clicking or pressing Enter/Space opens the picker.
 */
export function Dropzone({
  accept,
  onFile,
  title,
  hint,
  busy,
}: {
  accept: string;
  onFile: (file: File) => void;
  title: ReactNode;
  hint?: ReactNode;
  busy?: boolean;
}) {
  const [over, setOver] = useState(false);
  const id = useId();
  return (
    <label
      htmlFor={id}
      className={[styles.zone, over && styles.over, busy && styles.busy].filter(Boolean).join(" ")}
      onDragOver={(e) => {
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        const f = e.dataTransfer.files[0];
        if (f) onFile(f);
      }}
    >
      <input
        id={id}
        type="file"
        accept={accept}
        className="visually-hidden"
        disabled={busy}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = "";
        }}
      />
      <span className={styles.icon} aria-hidden>
        <FileUp size={22} />
      </span>
      <span className={styles.title}>{title}</span>
      {hint && <span className={styles.hint}>{hint}</span>}
    </label>
  );
}
