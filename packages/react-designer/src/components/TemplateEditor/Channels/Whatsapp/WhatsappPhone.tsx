import type { ReactNode } from "react";
import { Camera, ChevronLeft, Mic, Phone, Plus, Video } from "lucide-react";
import { UnionIcon } from "@/components/ui-kit/Icon";
import { IPhoneFrame, type IPhoneFrameSize } from "../../IPhoneFrame";

const time = () => new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** WhatsApp's verified-business mark. */
const VerifiedBadge = () => (
  <svg viewBox="0 0 24 24" className="courier-whatsapp-chat-verified" aria-hidden="true">
    <circle cx="12" cy="12" r="12" fill="#25D366" />
    <path
      d="m7 12.5 3.2 3.2L17 9"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** The time WhatsApp prints inside a bubble, shown on the design-size phone only. */
export const WhatsappMessageTime = () => <span className="courier-whatsapp-time">{time()}</span>;

interface WhatsappPhoneProps {
  children: ReactNode;
  /** `large` draws the design-size phone with WhatsApp's chat around the message. */
  size?: IPhoneFrameSize;
}

/**
 * The phone a WhatsApp message is drawn on. The design-size phone shows the
 * business chat as WhatsApp does on iOS: header, date, Meta's notice and the
 * composer. The sender is the same sample "Circle" business the other channels use.
 */
export const WhatsappPhone = ({ children, size = "default" }: WhatsappPhoneProps) =>
  size === "large" ? (
    <IPhoneFrame size="large" screenClassName="courier-whatsapp-screen-large">
      <div className="courier-whatsapp-chat">
        <div className="courier-whatsapp-chat-header">
          <ChevronLeft className="courier-whatsapp-chat-icon" strokeWidth={2} aria-hidden />
          <div className="courier-whatsapp-chat-avatar">
            <UnionIcon color="#FFFFFF" width={36} height={36} />
          </div>
          <div className="courier-min-w-0 courier-flex-1">
            <div className="courier-whatsapp-chat-name">
              Circle
              <VerifiedBadge />
            </div>
            <div className="courier-whatsapp-chat-subtitle">Business account</div>
          </div>
          <Video className="courier-whatsapp-chat-icon" strokeWidth={1.75} aria-hidden />
          <Phone className="courier-whatsapp-chat-icon" strokeWidth={1.75} aria-hidden />
        </div>
        <div className="courier-whatsapp-chat-body">
          <span className="courier-whatsapp-chat-chip">Today</span>
          <p className="courier-whatsapp-chat-notice">
            This business uses a secure service from Meta to manage this chat.
          </p>
          {children}
        </div>
        <div className="courier-whatsapp-chat-composer" aria-hidden>
          <Plus className="courier-whatsapp-chat-icon" strokeWidth={1.75} />
          <div className="courier-whatsapp-chat-field" />
          <Camera className="courier-whatsapp-chat-icon" strokeWidth={1.75} />
          <Mic className="courier-whatsapp-chat-icon" strokeWidth={1.75} />
        </div>
      </div>
    </IPhoneFrame>
  ) : (
    <IPhoneFrame screenClassName="courier-whatsapp-screen">{children}</IPhoneFrame>
  );
