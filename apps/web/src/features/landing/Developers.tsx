import { ArrowUpRight, Cpu, Globe, ServerOff } from "lucide-react";
import { type ReactNode, useState } from "react";
import demo from "../../../../../deployments/demo-witness.json";
import { config, repoDoc } from "../../lib/config";
import { Reveal } from "../../ui";
import styles from "./Developers.module.css";

const short = (h: string) => `${h.slice(0, 6)}…${h.slice(-4)}`;
const field = (statement: string, key: string) => statement.match(new RegExp(`${key}=(0x[0-9a-f]+|\\d+)`))?.[1] ?? "";

/** Syntax colouring by hand: a few token kinds are all these snippets need. */
const K = ({ children }: { children: ReactNode }) => <span className={styles.kw}>{children}</span>;
const S = ({ children }: { children: ReactNode }) => <span className={styles.str}>{children}</span>;
const C = ({ children }: { children: ReactNode }) => <span className={styles.cm}>{children}</span>;
const F = ({ children }: { children: ReactNode }) => <span className={styles.fn}>{children}</span>;

const TABS: { id: string; label: string; file: string; code: ReactNode }[] = [
  {
    id: "statement",
    label: "Statement",
    file: "what QoreX signs",
    code: (
      <>
        <C>{"// The demo witness on diana, field by field"}</C>
        {"\n"}
        <S>arq-v1</S>
        {"\n  |registry="}
        <S>{short(field(demo.statement, "registry"))}</S>
        {"\n  |witness="}
        <S>{short(field(demo.statement, "witness"))}</S>
        {"\n  |commitment="}
        <S>{short(demo.commitment)}</S>
        {"   "}
        <C>{"// keccak(salt ‖ sha256(DKIM b=))"}</C>
        {"\n  |dkimKey="}
        <S>{short(field(demo.statement, "dkimKey"))}</S>
        {"\n  |selector="}
        <S>{short(field(demo.statement, "selector"))}</S>
        {"\n  |nonce="}
        <S>0</S>
        {"\n\n"}
        <C>{"// wrapped as qorechain-msg-v1|qorechain-diana|<statement>"}</C>
        {"\n"}
        <C>{`// signed with ML-DSA-87: ${demo.mldsaSignatureBytes.toLocaleString("en-US")} bytes`}</C>
      </>
    ),
  },
  {
    id: "contract",
    label: "Contract",
    file: "ArqRegistry.sol",
    code: (
      <>
        <K>function</K> <F>witness</F>
        {"(\n  "}
        <K>bytes32</K>
        {" commitment, "}
        <K>bytes32</K>
        {" dkimKeyHash,\n  "}
        <K>bytes32</K>
        {" selectorHash, "}
        <K>bytes calldata</K>
        {" mldsaSignature\n) "}
        <K>external</K>
        {" {\n  "}
        <C>{"// pqcKeyStatus 0x…0a02: registered, proven"}</C>
        {"\n  "}
        <C>{"// pqcVerify    0x…0a01: ML-DSA-87 check"}</C>
        {"\n  "}
        <F>_authorize</F>
        {"(ArqStatements."}
        <F>witness</F>
        {"(...), mldsaSignature);\n  witnesses[commitment] = "}
        <F>Witness</F>
        {"({ ... });\n  "}
        <K>emit</K> <F>Witnessed</F>
        {"(commitment, msg.sender, ...);\n}"}
      </>
    ),
  },
  {
    id: "cli",
    label: "CLI",
    file: "terminal",
    code: (
      <>
        <C>{"# same statement and pipeline as the app"}</C>
        {"\n"}
        <K>$</K>
        {" pnpm arq status\n"}
        <K>$</K>
        {" pnpm arq witness offer.eml --vault ARQ1-…\n"}
        <K>$</K>
        {" pnpm arq check offer.eml --salt 0x…\n\n"}
        <C>{"# 22 contract tests, 27 core tests, golden vectors"}</C>
        {"\n"}
        <K>$</K>
        {" pnpm test"}
      </>
    ),
  },
];

const WHERE = [
  {
    icon: Globe,
    title: "In your browser",
    text: "DKIM verification, the salted fingerprint, ML-KEM-1024 sealing of your copy. Your vault key never leaves the device.",
  },
  {
    icon: Cpu,
    title: "On QoreChain",
    text: "The registry checks your ML-DSA-87 signature with the pqcVerify precompile, then records the witness and its time.",
  },
  {
    icon: ServerOff,
    title: "Nowhere",
    text: "Your email in readable form. Arq has no backend and no database, and every line is public.",
  },
];

export function Developers() {
  const [tab, setTab] = useState(TABS[0]!.id);
  const active = TABS.find((t) => t.id === tab)!;
  return (
    <section id="developers" className={styles.section} aria-labelledby="dev-title">
      <div className={styles.inner}>
        <Reveal className={styles.head}>
          <p className="eyebrow">Under the hood</p>
          <h2 id="dev-title" className={styles.title}>
            Small, auditable, <span>and open.</span>
          </h2>
        </Reveal>
        <div className={styles.split}>
          <Reveal className={styles.window}>
            <div className={styles.bar}>
              <div role="tablist" aria-label="Code samples" className={styles.tabs}>
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    role="tab"
                    type="button"
                    id={`dev-tab-${t.id}`}
                    aria-selected={t.id === tab}
                    aria-controls="dev-panel"
                    className={styles.tab}
                    onClick={() => setTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <span className={styles.file}>{active.file}</span>
            </div>
            <pre id="dev-panel" role="tabpanel" aria-labelledby={`dev-tab-${tab}`} className={styles.code} key={tab} tabIndex={0}>
              <code>{active.code}</code>
            </pre>
          </Reveal>
          <div className={styles.where}>
            {WHERE.map(({ icon: Icon, title, text }, i) => (
              <Reveal key={title} className={styles.row} delay={i * 90}>
                <span className={styles.icon}>
                  <Icon size={18} aria-hidden />
                </span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </Reveal>
            ))}
            <Reveal className={styles.docs} delay={300}>
              <a href={repoDoc("docs/ARCHITECTURE.md")} target="_blank" rel="noreferrer">
                Architecture <ArrowUpRight size={14} aria-hidden />
              </a>
              <a href={repoDoc("docs/THREAT_MODEL.md")} target="_blank" rel="noreferrer">
                Threat model <ArrowUpRight size={14} aria-hidden />
              </a>
              <a href={config.repoUrl} target="_blank" rel="noreferrer">
                Source <ArrowUpRight size={14} aria-hidden />
              </a>
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}
