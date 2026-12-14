"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useFormStatus } from "react-dom";

type Look = { variant?: "primary" | "secondary" | "danger" | "quiet"; small?: boolean; block?: boolean };

function classes({ variant = "primary", small, block }: Look, extra?: string) {
  return ["btn", variant !== "primary" && variant, small && "small", block && "block", extra]
    .filter(Boolean)
    .join(" ");
}

export function Button({
  variant,
  small,
  block,
  className,
  type = "button",
  ...rest
}: Look & ComponentProps<"button">) {
  return <button type={type} className={classes({ variant, small, block }, className)} {...rest} />;
}

/** A link that looks like a button, for going to another page. */
export function ButtonLink({ variant, small, block, className, ...rest }: Look & ComponentProps<typeof Link>) {
  return <Link className={classes({ variant, small, block }, className)} {...rest} />;
}

/** Sends the form it is in. Turns itself off while the form is being sent, so nothing is sent twice. */
export function SubmitButton({
  children,
  pendingText,
  disabled,
  ...rest
}: Look & ComponentProps<"button"> & { pendingText?: string }) {
  const { pending } = useFormStatus();
  return (
    <Button {...rest} type="submit" disabled={pending || disabled}>
      {pending ? (pendingText ?? children) : children}
    </Button>
  );
}
