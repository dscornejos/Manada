import Link from "next/link";
import type { ComponentProps } from "react";
import { cx } from "./cx";

type Variant = "primary" | "secondary" | "quiet";

const VARIANTES: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary/90",
  secondary: "border border-field bg-surface text-ink hover:bg-ground",
  quiet: "text-ink underline underline-offset-4 hover:bg-ink/5",
};

export function buttonClass(variant: Variant = "primary", className?: string) {
  return cx(
    "inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-button px-5 py-2 text-center text-base font-semibold transition-transform active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-55",
    VARIANTES[variant],
    className,
  );
}

export function Button({
  variant,
  className,
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: Variant }) {
  return <button type={type} className={buttonClass(variant, className)} {...props} />;
}

export function ButtonLink({
  variant,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant }) {
  return <Link className={buttonClass(variant, className)} {...props} />;
}
