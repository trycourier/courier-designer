import { UnionIcon, UserIcon } from "@/components/ui-kit/Icon";
import { cn } from "@/lib/utils";
import type { ReactNode } from "react";

export interface SlackFrameProps {
  children?: ReactNode;
  className?: string;
}

// Slack's own message colours and sizes, light and dark (`courier-slack-frame` in styles.css).
const BAR = "courier-h-3 courier-rounded-full courier-bg-[var(--courier-slack-skeleton)]";

/** Slack's 36px rounded-square avatar. */
const Avatar = ({ children, className }: { children: ReactNode; className?: string }) => (
  <div
    className={cn(
      "courier-w-9 courier-h-9 courier-flex-shrink-0 courier-rounded-lg courier-flex courier-items-center courier-justify-center courier-overflow-hidden",
      className
    )}
  >
    {children}
  </div>
);

/** An earlier message in the channel, drawn as bars. */
const MessageSkeleton = () => (
  <div className="courier-flex courier-gap-2 courier-px-5 courier-py-2">
    <Avatar className="courier-bg-[var(--courier-slack-avatar)]">
      <UserIcon className="courier-h-full courier-text-[var(--courier-slack-muted)]" />
    </Avatar>
    <div className="courier-flex courier-flex-1 courier-flex-col courier-gap-2 courier-pt-1">
      <div className={cn(BAR, "courier-w-28")} />
      <div className={cn(BAR, "courier-w-full")} />
      <div className={cn(BAR, "courier-w-6/12")} />
    </div>
  </div>
);

/** Slack's channel chrome (earlier posts, app avatar, name and time) around a message body. */
export const SlackFrame = ({ children, className }: SlackFrameProps) => {
  return (
    <div
      // The visible card, which is wider than the editor inside it: the
      // gutter measures from here so a pill never lands on the frame.
      data-issue-gutter-edge=""
      className={cn(
        "courier-slack-frame courier-w-full courier-rounded-2xl courier-border courier-border-border courier-shadow-sm courier-py-3",
        className
      )}
    >
      <MessageSkeleton />
      <div className="courier-flex courier-gap-2 courier-px-5 courier-py-2 courier-my-2">
        <Avatar className="courier-bg-[#9C4085]">
          <UnionIcon color="#FFFFFF" />
        </Avatar>

        <div className="courier-flex-1 courier-min-w-0">
          <div className="courier-flex courier-items-baseline courier-gap-1">
            <span className="courier-text-[15px] courier-leading-[22px] courier-font-black">
              Circle
            </span>
            <span className="courier-self-center courier-rounded-[2px] courier-px-[3px] courier-py-px courier-text-[10px] courier-leading-[1.25] courier-font-bold courier-bg-[var(--courier-slack-badge)] courier-text-[var(--courier-slack-muted)]">
              APP
            </span>
            <span className="courier-text-xs courier-leading-[22px] courier-text-[var(--courier-slack-muted)]">
              Now
            </span>
          </div>

          <div className="courier-slack-message-body courier-text-[15px] courier-leading-[22px]">
            {children}
          </div>
        </div>
      </div>
      <MessageSkeleton />
    </div>
  );
};
