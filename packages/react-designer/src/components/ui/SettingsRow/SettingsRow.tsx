import { cn } from "@/lib";
import type { HTMLAttributes, ReactNode } from "react";

export interface SettingsRowProps extends HTMLAttributes<HTMLDivElement> {
  label: ReactNode;
}

/** A block-settings field: label on the left, controls on the right. */
export const SettingsRow = ({ label, className, children, ...rest }: SettingsRowProps) => (
  <div
    className={cn("courier-flex courier-items-start courier-gap-4 courier-w-full", className)}
    {...rest}
  >
    <div className="courier-w-16 courier-shrink-0 courier-h-8 courier-flex courier-items-center courier-text-[13px] courier-leading-5 courier-font-medium courier-tracking-[-0.2px] courier-text-muted-foreground">
      <span className="courier-truncate" title={typeof label === "string" ? label : undefined}>
        {label}
      </span>
    </div>
    <div className="courier-flex courier-flex-1 courier-min-w-0 courier-items-center courier-gap-2">
      {children}
    </div>
  </div>
);

export const SettingsSectionTitle = ({
  className,
  children,
  ...rest
}: HTMLAttributes<HTMLHeadingElement>) => (
  <h4
    className={cn(
      "courier-min-h-6 courier-flex courier-items-center courier-text-[13px] courier-leading-5 courier-font-medium courier-tracking-[-0.2px] courier-text-foreground courier-mb-4",
      className
    )}
    {...rest}
  >
    {children}
  </h4>
);
