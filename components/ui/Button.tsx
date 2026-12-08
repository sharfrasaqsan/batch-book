import React from "react";
import { Loader2 } from "lucide-react";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "quiet" | "danger";
  size?: "default" | "sm" | "lg";
  loading?: boolean;
  fullWidth?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "default",
      loading = false,
      fullWidth = false,
      disabled,
      children,
      className = "",
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-medium transition-colors select-none rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50 disabled:cursor-not-allowed";

    const sizeStyles = {
      sm: "min-h-[36px] px-3 py-1.5 text-xs",
      default: "min-h-[44px] px-4 py-2 text-sm",
      lg: "min-h-[48px] px-5 py-2.5 text-base",
    }[size];

    const variantStyles = {
      primary:
        "bg-primary text-on-primary border border-primary hover:bg-primary-hover",
      secondary:
        "bg-surface text-text-main border border-border hover:bg-background",
      quiet:
        "bg-transparent text-primary border border-transparent hover:bg-primary-soft active:bg-primary-soft-hover",
      danger:
        "bg-danger-text text-on-primary border border-danger-text hover:opacity-90",
    }[variant];

    const widthStyle = fullWidth ? "w-full" : "";

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        aria-busy={loading ? "true" : undefined}
        className={`${baseStyles} ${sizeStyles} ${variantStyles} ${widthStyle} ${className}`}
        {...props}
      >
        {loading && (
          <Loader2
            className="w-4 h-4 mr-2 animate-spin text-current"
            strokeWidth={1.75}
            aria-hidden="true"
          />
        )}
        {children}
      </button>
    );
  }
);

Button.displayName = "Button";
