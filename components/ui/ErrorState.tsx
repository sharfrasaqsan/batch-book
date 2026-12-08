import React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";

export interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}

export function ErrorState({
  title = "Unable to load data",
  message = "The server is temporarily busy. Please wait a moment and try again.",
  onRetry,
  retryLabel = "Try Again",
  className = "",
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`flex flex-col items-center justify-center text-center py-10 px-6 bg-danger-bg border border-danger-border rounded-[8px] ${className}`}
    >
      <div className="w-12 h-12 rounded-full bg-danger-bg text-danger-text flex items-center justify-center mb-3">
        <AlertTriangle className="w-6 h-6" strokeWidth={1.75} />
      </div>
      <h3 className="font-serif text-base font-semibold text-text-main mb-1">
        {title}
      </h3>
      <p className="text-xs text-text-muted max-w-sm leading-relaxed mb-4">
        {message}
      </p>
      {onRetry && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={onRetry}
          className="h-9 px-4 text-xs inline-flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{retryLabel}</span>
        </Button>
      )}
    </div>
  );
}
