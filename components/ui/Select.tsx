import React from "react";
import { ChevronDown } from "lucide-react";

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  error?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className = "", error = false, disabled, children, ...props }, ref) => {
    const hasError = Boolean(error || props["aria-invalid"]);

    return (
      <div className="relative w-full">
        <select
          ref={ref}
          disabled={disabled}
          className={`w-full min-h-[44px] h-[44px] pl-3 pr-9 py-2 text-sm bg-surface text-text-main border rounded-[6px] appearance-none transition-colors focus:outline-none focus:ring-1 disabled:bg-background disabled:text-text-muted disabled:cursor-not-allowed ${
            hasError
              ? "border-danger-text focus:border-danger-text focus:ring-danger-text"
              : "border-border focus:border-primary focus:ring-primary/40"
          } ${className}`}
          {...props}
        >
          {children}
        </select>
        <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3 text-text-muted">
          <ChevronDown className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
        </div>
      </div>
    );
  }
);

Select.displayName = "Select";
