"use client";

import { forwardRef } from "react";

// A number typed straight into large text. An invisible copy of the value sets
// the width, so the field is exactly as wide as what is in it.
export const AmountInput = forwardRef<
  HTMLInputElement,
  Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
    value: string;
    /** Called with digits and at most one point; anything else is ignored. */
    onValue: (value: string) => void;
  }
>(function AmountInput({ value, onValue, placeholder = "0", ...props }, ref) {
  return (
    <span className="relative inline-block min-w-0 tabular-nums">
      <span className="invisible whitespace-pre pr-[0.08em]" aria-hidden>
        {value || placeholder}
      </span>
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          const text = e.target.value.replace(/,/g, "");
          if (/^\d*\.?\d*$/.test(text)) onValue(text);
        }}
        className="absolute inset-0 w-full bg-transparent p-0 tabular-nums tracking-[inherit] caret-accent outline-none placeholder:text-muted-foreground/50"
        {...props}
      />
    </span>
  );
});
