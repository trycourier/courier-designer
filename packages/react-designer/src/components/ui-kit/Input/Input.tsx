import { cn } from "@/lib";
import * as React from "react";

export interface InputProps
  extends Omit<React.ComponentProps<"input">, "startAdornment" | "endAdornment"> {
  startAdornment?: React.ReactNode;
  endAdornment?: React.ReactNode;
}

/** The filled field look, shared by `VariableInput`'s `field` and the email subject. */
export const INPUT_FIELD_CLASSES =
  "courier-rounded-lg courier-bg-secondary courier-text-secondary-foreground courier-p-1.5 courier-text-base md:courier-text-sm";

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, startAdornment, endAdornment, ...props }, ref) => {
    return (
      <div className="courier-relative courier-flex courier-w-full courier-items-center">
        {startAdornment && (
          <div className="courier-absolute courier-left-2 courier-flex courier-items-center courier-pointer-events-none">
            {startAdornment}
          </div>
        )}
        <input
          type={type}
          className={cn(
            "courier-flex courier-w-full courier-border-none",
            INPUT_FIELD_CLASSES,
            "file:courier-border-0 file:courier-bg-transparent file:courier-text-sm file:courier-font-medium file:courier-text-foreground placeholder:courier-text-muted-foreground focus-visible:courier-outline-none disabled:courier-cursor-not-allowed disabled:courier-opacity-50 md:courier-text-sm dark:courier-[color-scheme:dark]",
            startAdornment && "courier-pl-8",
            endAdornment && "courier-pr-8",
            className
          )}
          ref={ref}
          {...props}
        />
        {endAdornment && (
          <div className="courier-absolute courier-right-2 courier-flex courier-items-center courier-pointer-events-none">
            {endAdornment}
          </div>
        )}
      </div>
    );
  }
);

Input.displayName = "Input";
