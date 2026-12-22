import { Email, Inbox, MSTeams, Push, Slack, SMS, Whatsapp } from "./Channels";
export { BrandFooter } from "@/components/BrandEditor/Editor/BrandFooter";
export { useChannels, getChannelDefaults } from "./Channels";
export { useRemovesSeveralBlocks } from "./Channels/ChannelBlocksNotice";
export { default as EmailEditor } from "./Channels/Email/EmailEditor";
export * from "./TemplateEditor";

export {
  SideBar as EmailSideBar,
  SideBarItemDetails as EmailSideBarItemDetails,
} from "./Channels/Email/SideBar";
export { SideBar as InboxSideBar } from "./Channels/Inbox/SideBar";
export {
  MSTeamsSideBar,
  MSTeamsSideBarItemDetails,
  useMSTeamsSidebarHasDetails,
} from "./Channels/MSTeams/SideBar";
export { useMSTeamsFormat, getMSTeamsFormat, type MSTeamsFormat } from "./Channels/MSTeams";
export { SlackSideBar, SlackSideBarItemDetails } from "./Channels/Slack/SideBar";
export { WhatsappSideBar } from "./Channels/Whatsapp/WhatsappSideBar";

// Document-level email style controls, so a host that supplies its own `render`
// (studio's email channel does) gets the same Frame / base-typography fields as
// the built-in EmailLayout instead of reimplementing them.
export {
  EmailBaseTypographyFields,
  EmailBodyFrame,
  EmailFramePaddingFields,
  type EmailDocumentStyles,
} from "./Channels/Email/EmailDocumentStyleFields";

// Pure resolver for read-only surfaces that render a stored version of a
// template rather than the live editor state (e.g. version comparison).
export {
  resolveEmailDocumentStyles,
  type EmailChannelDocumentStyles,
} from "./hooks/useEmailDocumentStyles";

export {
  EmailEditorContainer,
  EmailEditorMain,
  type EmailEditorProps,
  type InboxEditorProps,
  type InboxPreviewMessage,
  type MSTeamsEditorProps,
  type PushEditorProps,
  type SlackEditorProps,
  type SMSEditorProps,
  type WhatsappEditorProps,
} from "./Channels";

export const EmailChannel = Email;
export const SMSChannel = SMS;
export const PushChannel = Push;
export const InboxChannel = Inbox;
export const MSTeamsChannel = MSTeams;
export const SlackChannel = Slack;
export const WhatsappChannel = Whatsapp;

export { ChannelRootContainer, EditorSidebar } from "./Layout";
export {
  isSidebarExpandedAtom,
  availableVariablesAtom,
  variablesEnabledAtom,
  variableValidationAtom,
  sampleDataAtom,
  EMAIL_DEFAULT_BACKGROUND_COLOR,
  EMAIL_DEFAULT_CONTENT_BODY_COLOR,
  emailFontFamilyAtom,
} from "./store";
export {
  InboxEditor,
  MSTeamsEditor,
  PushEditor,
  SlackEditor,
  SMSEditor,
  WhatsappEditor,
  WhatsappPreview,
  type WhatsappPreviewProps,
  WhatsappAuthenticationLayout,
  WhatsappAuthenticationMessage,
  WhatsappAuthenticationSideBar,
  type WhatsappAuthenticationProps,
  type WhatsappAuthenticationSettings,
} from "./Channels";

// Read-only channel previews for hosts that only have a message's final content:
// the editor's own canvas, with no TemplateProvider or template needed.
export {
  SMSPreview,
  type SMSPreviewProps,
  PushPreview,
  type PushPreviewProps,
  SlackPreview,
  type SlackPreviewProps,
  SlackFrame,
  type SlackFrameProps,
  MSTeamsPreview,
  type MSTeamsPreviewProps,
  MSTeamsFrame,
  type MSTeamsFrameProps,
} from "./Channels";
export { IPhoneFrame, type IPhoneFrameSize } from "./IPhoneFrame";

export { useDebouncedFlush } from "./hooks/useDebouncedFlush";
export { useFlushPendingEdits } from "./hooks/useFlushPendingEdits";
