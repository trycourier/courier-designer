import { render } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * TemplateEditor hands `autofocus` to each channel layout, and each layout must
 * pass it on to its channel component, which decides whether the editor takes
 * focus on mount. The channel components are stubbed to record what arrives.
 */
const { received, stub } = vi.hoisted(() => {
  const received: Record<string, unknown> = {};
  const stub = (name: string) => (props: Record<string, unknown>) => {
    received[name] = props.autofocus;
    return null;
  };
  return { received, stub };
});

vi.mock("./SMS/SMS", () => ({ SMS: stub("sms") }));
vi.mock("./Push/Push", () => ({ Push: stub("push") }));
vi.mock("./Slack/Slack", () => ({ Slack: stub("slack") }));
vi.mock("./MSTeams/MSTeams", () => ({ MSTeams: stub("msteams") }));
vi.mock("./Whatsapp/Whatsapp", () => ({ Whatsapp: stub("whatsapp") }));
vi.mock("./Email/Email", () => ({ Email: stub("email") }));

import { SMSLayout } from "./SMS/SMSLayout";
import { PushLayout } from "./Push/PushLayout";
import { SlackLayout } from "./Slack/SlackLayout";
import { MSTeamsLayout } from "./MSTeams/MSTeamsLayout";
import { WhatsappLayout } from "./Whatsapp/WhatsappLayout";
import { EmailLayout } from "./Email/EmailLayout";

const routing = { method: "single" as const, channels: [] };

const layouts = [
  ["sms", SMSLayout],
  ["push", PushLayout],
  ["slack", SlackLayout],
  ["msteams", MSTeamsLayout],
  ["whatsapp", WhatsappLayout],
  ["email", EmailLayout],
] as const;

describe("channel layouts forward autofocus", () => {
  beforeEach(() => {
    Object.keys(received).forEach((key) => delete received[key]);
  });

  it.each(layouts)("%s layout passes autofocus={false} to its channel", (name, Layout) => {
    render(<Layout routing={routing} autofocus={false} />);
    expect(received[name]).toBe(false);
  });

  it.each(layouts)("%s layout leaves autofocus unset by default", (name, Layout) => {
    render(<Layout routing={routing} />);
    expect(received[name]).toBeUndefined();
  });
});
