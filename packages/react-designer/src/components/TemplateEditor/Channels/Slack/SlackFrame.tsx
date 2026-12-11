import { UnionIcon, UserIcon } from "@/components/ui-kit/Icon";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export interface SlackFrameProps {
  children?: ReactNode;
  className?: string;
}

const TextSkeleton = () => {
  return (
    <div className="courier-flex courier-gap-2 courier-flex-col courier-w-full">
      <div className="courier-w-3/12 courier-h-[16px] courier-bg-[#F5F5F5] dark:courier-bg-[#2E333F] courier-rounded-md" />
      <div className="courier-w-full courier-h-[16px] courier-bg-[#F5F5F5] dark:courier-bg-[#2E333F] courier-rounded-md" />
      <div className="courier-w-6/12 courier-h-[16px] courier-bg-[#F5F5F5] dark:courier-bg-[#2E333F] courier-rounded-md" />
    </div>
  );
};

const AvatarSkeleton = () => {
  return (
    <div className="courier-w-9 courier-h-9 courier-flex courier-bg-[#E5E5E5] dark:courier-bg-[#48465B] courier-rounded-lg">
      <UserIcon className="courier-mx-auto courier-h-full dark:courier-text-[#8786A9]" />
    </div>
  );
};

const InteractionSkeleton = () => {
  return (
    <div className="courier-flex courier-gap-2 courier-flex-row">
      <AvatarSkeleton />
      <TextSkeleton />
    </div>
  );
};

export const SlackFrame = ({ children, className }: SlackFrameProps) => {
  return (
    <div
      // The visible card, which is wider than the editor inside it: the
      // gutter measures from here so a pill never lands on the frame.
      data-issue-gutter-edge=""
      className={cn(
        "courier-w-full courier-max-w-[800px] courier-bg-white dark:courier-bg-[#171717] courier-rounded-2xl courier-border courier-border-zinc-200 dark:courier-border-zinc-800 courier-shadow-sm courier-p-6 courier-mx-auto",
        className
      )}
    >
      <InteractionSkeleton />
      <div className="courier-flex courier-gap-3 courier-my-8">
        <div className="courier-flex-shrink-0">
          <div className="courier-w-9 courier-h-9 courier-rounded-md courier-bg-gradient-to-br courier-bg-[#9C4085] courier-flex courier-items-center courier-justify-center">
            <UnionIcon color="#FFFFFF" />
          </div>
        </div>

        <div className="courier-flex-1 courier-min-w-0">
          <div className="courier-flex courier-items-center courier-gap-2 courier-mb-1">
            <span className="courier-font-semibold courier-text-sm courier-text-gray-900 dark:courier-text-[#C9C8E1]">
              Circle
            </span>
            <span className="courier-inline-flex courier-items-center courier-px-1.5 courier-py-0.5 courier-rounded courier-text-xs courier-font-medium courier-bg-gray-200 dark:courier-bg-[#2E333F] courier-text-gray-700 dark:courier-text-[#C9C8E1]">
              APP
            </span>
            <span className="courier-text-xs courier-text-gray-500 dark:courier-text-[#8786A9]">
              Now
            </span>
          </div>

          <div className="courier-text-sm courier-text-gray-900 dark:courier-text-[#C9C8E1] courier-leading-relaxed courier-pr-4">
            {children}
          </div>
        </div>
      </div>
      <InteractionSkeleton />
    </div>
  );
};
