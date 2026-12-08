import React from "react";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  error?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", error = false, disabled, type = "text", ...props }, ref) => {
    const isTabular = type === "number" || type === "time" || type === "date";
    const hasError = Boolean(error || props["aria-invalid"]);

    return (
      <input
        ref={ref}
        type={type}
        disabled={disabled}
        className={`w-full min-h-[44px] h-[44px] px-3 py-2 text-sm bg-surface text-text-main border rounded-[6px] transition-colors placeholder:text-text-muted focus:outline-none focus:ring-1 disabled:bg-background disabled:text-text-muted disabled:cursor-not-allowed ${
          isTabular ? "tabular-nums" : ""
        } ${
          hasError
            ? "border-danger-text focus:border-danger-text focus:ring-danger-text"
            : "border-border focus:border-primary focus:ring-primary/40"
        } ${className}`}
        {...props}
      />
    );
  }
);

Input.displayName = "Input";
