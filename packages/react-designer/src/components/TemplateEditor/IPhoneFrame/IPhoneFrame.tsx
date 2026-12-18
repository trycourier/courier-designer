import { BatteryIcon } from "@/components/ui-kit/Icon/BatteryIcon";
import { SignalIcon } from "@/components/ui-kit/Icon/SignalIcon";
import { WiFiIcon } from "@/components/ui-kit/Icon/WiFiIcon";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type IPhoneFrameSize = "default" | "large";

interface IPhoneFrameProps {
  children: ReactNode | ReactNode[];
  /** Styles the screen behind the content, e.g. a chat background. */
  screenClassName?: string;
  /** `large` is the design-size phone (640px); hosts opt in where it fits. */
  size?: IPhoneFrameSize;
}

const time = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

// Design-size phone: titanium frame, black bezel, then the screen.
const LargeIPhoneFrame = ({ children, screenClassName }: IPhoneFrameProps) => (
  // The titanium frame is the visible edge here, not the screen inside it.
  <div
    data-issue-gutter-edge=""
    className="courier-iphone-large courier-relative courier-w-[640px] courier-shrink-0"
  >
    <div className="courier-absolute courier-w-2 courier-h-[49px] courier-rounded-l-[3px] courier-bg-zinc-500 -courier-left-[5px] courier-top-[271px]" />
    <div className="courier-absolute courier-w-2 courier-h-[88px] courier-rounded-l-[3px] courier-bg-zinc-500 -courier-left-[5px] courier-top-[376px]" />
    <div className="courier-absolute courier-w-2 courier-h-[88px] courier-rounded-l-[3px] courier-bg-zinc-500 -courier-left-[5px] courier-top-[499px]" />
    <div className="courier-absolute courier-w-2 courier-h-[156px] courier-rounded-r-[3px] courier-bg-zinc-500 -courier-right-[5px] courier-top-[410px]" />
    <div className="courier-relative courier-rounded-[100px] courier-bg-zinc-500 courier-p-[6px]">
      <div className="courier-rounded-[94px] courier-bg-black courier-p-[12.5px]">
        <div
          className={cn(
            "courier-flex courier-h-[1281px] courier-flex-col courier-overflow-hidden courier-rounded-[81px] courier-bg-background",
            screenClassName
          )}
        >
          <div className="courier-flex courier-h-[94px] courier-shrink-0 courier-items-center courier-justify-between courier-px-[59px]">
            <span className="courier-text-[26.6px] courier-leading-[34px] courier-font-semibold courier-tracking-[-1.25px]">
              {time()}
            </span>
            <div className="courier-flex courier-items-center courier-gap-2.5">
              <SignalIcon color="currentColor" width={31} height={20} viewBox="0 0 14 9" />
              <WiFiIcon color="currentColor" width={28} height={20} viewBox="0 0 14 10" />
              <BatteryIcon color="currentColor" width={38} height={20} viewBox="0 0 19 10" />
            </div>
          </div>
          <div className="courier-min-h-0 courier-flex-1 courier-overflow-auto">{children}</div>
        </div>
      </div>
    </div>
  </div>
);

/** The phone the SMS, Push and WhatsApp channels draw their messages in. */
export const IPhoneFrame = ({ children, screenClassName, size = "default" }: IPhoneFrameProps) =>
  size === "large" ? (
    <LargeIPhoneFrame screenClassName={screenClassName}>{children}</LargeIPhoneFrame>
  ) : (
    // <div className="bubble-text-menu-container">
    <div className="courier-relative">
      <div className="courier-absolute courier-w-1 courier-h-6 courier-rounded-l-sm courier-bg-zinc-500 -courier-left-[4px] courier-top-[136px]" />
      <div className="courier-absolute courier-w-1 courier-h-[50px] courier-rounded-l-sm courier-bg-zinc-500 -courier-left-[4px] courier-top-[178px]" />
      <div className="courier-absolute courier-w-1 courier-h-[50px] courier-rounded-l-sm courier-bg-zinc-500 -courier-left-[4px] courier-top-[245px]" />
      <div className="courier-absolute courier-w-1 courier-h-[78px] courier-rounded-r-sm courier-bg-zinc-500 -courier-right-[4px] courier-top-[200px]" />
      <div
        // The bezel is the visible edge of this canvas: the ProseMirror inside it
        // ends well short of it, and a pill measured from there landed ON the
        // frame. Slack and MSTeams tag their own cards the same way.
        data-issue-gutter-edge=""
        className={cn(
          "courier-py-2 courier-border-[10px] courier-border-b-0 courier-border-zinc-950 dark:courier-border-zinc-800 courier-ring-[3px] courier-ring-zinc-400 dark:courier-ring-zinc-600 courier-w-[306px] courier-h-[500px] courier-rounded-[44px] courier-rounded-b-none courier-bg-background courier-pb-6 courier-relative",
          screenClassName
        )}
        style={{
          maskImage: "linear-gradient(180deg, #000 80%, transparent)",
          WebkitMaskImage: "linear-gradient(180deg, #000 80%, transparent)",
        }}
      >
        <div className="courier-my-6 courier-mx-11 courier-flex courier-items-center courier-gap-2 courier-justify-between">
          <span className="courier-text-[15px] courier-leading-5 courier-font-semibold courier-tracking-[-0.2px]">
            {time()}
          </span>
          <div className="courier-flex courier-items-center courier-gap-2">
            <SignalIcon color="currentColor" />
            <WiFiIcon color="currentColor" />
            <BatteryIcon color="currentColor" />
          </div>
        </div>
        <div className="courier-flex-1 courier-overflow-auto courier-h-[calc(90%-56px)] courier-mb-6">
          {children}
        </div>
      </div>
    </div>
    // </div>
  );
