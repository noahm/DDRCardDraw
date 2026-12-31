import { NumberInput, type NumberInputProps } from "@mantine/core";
import { useState } from "react";

interface Props extends Omit<
  NumberInputProps,
  "value" | "defaultValue" | "onChange"
> {
  value: number;
  onChange(this: void, next: number): void;
  /** what leaving the field empty sets it to, if not back to its last value */
  emptyValue?: number;
}

/**
 * A whole number that always has a value. Mantine's input can be emptied, and
 * then stays blank while whatever it stands for keeps its old number. This one
 * can only be blank while it's being typed in.
 */
export function NumberField({
  value,
  onChange,
  emptyValue,
  onBlur,
  ...rest
}: Props) {
  const [emptied, setEmptied] = useState(false);
  return (
    <NumberInput
      inputMode="numeric"
      allowDecimal={false}
      selectAllOnFocus
      {...rest}
      value={emptied ? "" : value}
      onChange={(next) => {
        const parsed = typeof next === "string" ? parseInt(next) : next;
        setEmptied(isNaN(parsed));
        if (!isNaN(parsed)) {
          onChange(parsed);
        }
      }}
      onBlur={(e) => {
        if (emptied) {
          setEmptied(false);
          if (emptyValue !== undefined && emptyValue !== value) {
            onChange(emptyValue);
          }
        }
        onBlur?.(e);
      }}
    />
  );
}
