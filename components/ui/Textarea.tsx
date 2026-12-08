import React from "react";

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  error?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className = "", error = false, disabled, ...props }, ref) => {
    const hasError = Boolean(error || props["aria-invalid"]);

    return (
      <textarea
        ref={ref}
        disabled={disabled}
        className={`w-full min-h-[88px] px-3 py-2 text-sm bg-surface text-text-main border rounded-[6px] transition-colors placeholder:text-text-muted focus:outline-none focus:ring-1 disabled:bg-background disabled:text-text-muted disabled:cursor-not-allowed resize-y ${
          hasError
            ? "border-danger-text focus:border-danger-text focus:ring-danger-text"
            : "border-border focus:border-primary focus:ring-primary/40"
        } ${className}`}
        {...props}
      />
    );
  }
);

Textarea.displayName = "Textarea";
