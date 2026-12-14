"use client";

import { useId, useState, type ComponentProps, type ReactNode } from "react";

import { Icon } from "./icon";

type Shared = { label: string; hint?: ReactNode; error?: string };

/** Ties a label, a hint and an error to one control, so that screen readers read all three. */
function useField({ hint, error }: Pick<Shared, "hint" | "error">) {
  const id = useId();
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return {
    id,
    control: { id, "aria-describedby": described || undefined, "aria-invalid": error ? true : undefined },
  };
}

function Wrap({ id, label, hint, error, children }: Shared & { id: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      {error && (
        <p className="error-text" id={`${id}-error`}>
          <Icon name="alert" />
          {error}
        </p>
      )}
    </div>
  );
}

export function TextField({ label, hint, error, type = "text", ...rest }: Shared & ComponentProps<"input">) {
  const { id, control } = useField({ hint, error });
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <input type={type} {...rest} {...control} />
    </Wrap>
  );
}

export function TextArea({ label, hint, error, ...rest }: Shared & ComponentProps<"textarea">) {
  const { id, control } = useField({ hint, error });
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <textarea {...rest} {...control} />
    </Wrap>
  );
}

/** Pass `<option>` elements as children. */
export function Select({ label, hint, error, children, ...rest }: Shared & ComponentProps<"select">) {
  const { id, control } = useField({ hint, error });
  return (
    <Wrap id={id} label={label} hint={hint} error={error}>
      <select {...rest} {...control}>
        {children}
      </select>
    </Wrap>
  );
}

/** A checkbox or radio button with its label beside it. */
export function Choice({
  label,
  hint,
  type = "checkbox",
  ...rest
}: { label: ReactNode; hint?: ReactNode } & Omit<ComponentProps<"input">, "type"> & {
    type?: "checkbox" | "radio";
  }) {
  const id = useId();
  return (
    <div className="choice">
      <input id={id} type={type} {...rest} />
      <label htmlFor={id}>
        {label}
        {hint && <span className="hint block">{hint}</span>}
      </label>
    </div>
  );
}

/** A password box with a "Show password" tick below it. */
export function PasswordField(props: Shared & Omit<ComponentProps<"input">, "type">) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <TextField {...props} type={shown ? "text" : "password"} autoCapitalize="none" spellCheck={false} />
      <Choice label="Show password" checked={shown} onChange={(event) => setShown(event.target.checked)} />
    </>
  );
}
