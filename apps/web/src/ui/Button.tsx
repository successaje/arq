import { type ButtonHTMLAttributes, forwardRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import styles from "./Button.module.css";
import { Spinner } from "./Spinner";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "seal" | "glass";
type Size = "sm" | "md" | "lg";

interface Common {
  variant?: Variant;
  size?: Size;
  block?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
  /** Text shown while loading; defaults to the children */
  loadingLabel?: ReactNode;
}

type ButtonProps = Common & ButtonHTMLAttributes<HTMLButtonElement>;

function cx(...parts: (string | false | undefined)[]) {
  return parts.filter(Boolean).join(" ");
}

export function buttonClass({ variant = "primary", size = "md", block }: Common, extra?: string) {
  return cx(styles.button, styles[variant], styles[size], block && styles.block, extra);
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant, size, block, iconLeft, iconRight, loading, loadingLabel, children, className, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={buttonClass({ variant, size, block }, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner size={size === "lg" ? 18 : 16} /> : iconLeft}
      <span>{loading && loadingLabel ? loadingLabel : children}</span>
      {!loading && iconRight}
    </button>
  );
});

interface LinkButtonProps extends Common {
  to: string;
  children: ReactNode;
  className?: string;
}

/** A router link that looks like a button (navigation, not an action). */
export function LinkButton({ to, variant, size, block, iconLeft, iconRight, children, className }: LinkButtonProps) {
  const external = /^https?:\/\//.test(to);
  const cls = buttonClass({ variant, size, block }, className);
  const body = (
    <>
      {iconLeft}
      <span>{children}</span>
      {iconRight}
    </>
  );
  return external ? (
    <a className={cls} href={to} target="_blank" rel="noreferrer">
      {body}
    </a>
  ) : (
    <Link className={cls} to={to}>
      {body}
    </Link>
  );
}
