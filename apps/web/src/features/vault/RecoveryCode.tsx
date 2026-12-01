import { Download } from "lucide-react";
import { CopyButton } from "../../ui";
import styles from "./RecoveryCode.module.css";

/** The recovery code, chunked for reading aloud or writing down. */
export function RecoveryCode({ code, account }: { code: string; account?: string }) {
  const groups = code.split("-");
  const download = () => {
    const text = [
      "Arq vault recovery code",
      "",
      code,
      "",
      account ? `Account: ${account}` : "",
      `Saved: ${new Date().toISOString()}`,
      "",
      "Anyone with this code can open your sealed copies and re-derive your proofs.",
      "Keep it offline or in a password manager. Arq cannot recover it for you.",
    ].join("\n");
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "arq-recovery-code.txt" });
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className={styles.wrap}>
      <ol className={styles.code} aria-label="Recovery code">
        {groups.map((g, i) => (
          <li key={i} className={i === 0 ? styles.prefix : undefined}>
            {g}
          </li>
        ))}
      </ol>
      <div className={styles.actions}>
        <span className={styles.copy}>
          <CopyButton value={code} label="Copy recovery code" />
          Copy
        </span>
        <button type="button" className={styles.dl} onClick={download}>
          <Download size={14} aria-hidden /> Download as text
        </button>
      </div>
    </div>
  );
}
