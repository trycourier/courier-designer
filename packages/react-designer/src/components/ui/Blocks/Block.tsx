import { cn } from "@/lib";

export interface BlockBaseProps {
  draggable?: boolean;
  icon: React.ReactNode;
  draggableLabel: string;
  label: string;
}

export const BlockBase = ({ draggable = false, icon, draggableLabel, label }: BlockBaseProps) => {
  return (
    <div className="courier-flex courier-flex-row courier-items-center courier-gap-2">
      <div
        className={cn(
          "courier-rounded-md courier-flex courier-items-center courier-justify-center courier-shrink-0 courier-text-muted-foreground [&_svg]:courier-max-w-3.5 [&_svg]:courier-max-h-3.5 [&_svg]:!courier-text-muted-foreground",
          draggable
            ? "courier-w-6 courier-h-6 courier-cursor-grab courier-bg-secondary"
            : "courier-w-8 courier-h-8 courier-border courier-border-border"
        )}
      >
        {icon}
      </div>
      <span className="courier-text-sm courier-font-medium courier-tracking-[-0.2px] courier-text-foreground">
        {draggable ? draggableLabel : label}
      </span>
    </div>
  );
};
