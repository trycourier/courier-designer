import { useAutoSave } from "@/hooks/useAutoSave";
import type { ElementalContent, ElementalNode } from "@/types/elemental.types";
import type { VariableValidationConfig } from "@/types/validation.types";
import { useAtom, useAtomValue, useSetAtom } from "jotai";
import type { HTMLAttributes } from "react";
import { memo, useCallback, useEffect, useRef, useState } from "react";
import type { ChannelType } from "../../store";
import { channelAtom, pageAtom } from "../../store";
import type { BrandEditorProps } from "../BrandEditor";
import { BrandEditor } from "../BrandEditor";
import { BrandEditorContentAtom, BrandEditorFormAtom } from "../BrandEditor/store";
import { convertElementalToTiptap, convertTiptapToElemental } from "@/lib/utils";
import { useTemplateActions, useTemplateStore } from "../Providers";
import {
  isTemplateLoadingAtom,
  isTemplatePublishingAtom,
  type MessageRouting,
  templateDataAtom,
  templateErrorAtom,
  templateIdAtom,
  tenantIdAtom,
  routingAtom,
  DEFAULT_ROUTING,
} from "../Providers/store";
import type { Theme } from "../ui-kit/ThemeProvider/ThemeProvider.types";
import { MainLayout } from "../ui/MainLayout";
import {
  Channels,
  EmailLayout,
  InboxLayout,
  MSTeamsLayout,
  PushLayout,
  SlackLayout,
  SMSLayout,
  WhatsappLayout,
  WhatsappAuthenticationLayout,
  type WhatsappAuthenticationProps,
} from "./Channels";
import { useFonts } from "./hooks/useFonts";
import {
  flushFunctionsAtom,
  flushAllPendingUpdates,
  isTemplateTransitioningAtom,
  subjectAtom,
  templateEditorContentAtom,
  newContentScopeAtom,
  pendingAutoSaveAtom,
  lastSavedContentAtom,
  variableValidationAtom,
  availableVariablesAtom,
  type VariableViewMode,
  variableViewModeAtom,
  disableVariablesAutocompleteAtom,
  variablesEnabledAtom,
  linkTrackingEnabledAtom,
  readOnlyAtom,
  sampleDataAtom,
  previewLocaleAtom,
} from "./store";

export interface TemplateEditorProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "autoSave" | "value" | "onChange"> {
  theme?: Theme | string;
  value?: ElementalContent | null;
  onChange?: (value: ElementalContent) => void;
  /**
   * Variables available for autocomplete suggestions.
   * When provided, typing {{ will show a dropdown with matching variables.
   * When not provided (undefined), all variable functionality is disabled:
   * the variable toolbar button is hidden and typing {{ will not create variable chips.
   */
  variables?: Record<string, unknown>;
  /**
   * When true, disables variable autocomplete and allows users to type any variable name.
   * When false (default), shows autocomplete dropdown with variables from the `variables` prop.
   * @default false
   */
  disableVariablesAutocomplete?: boolean;
  /**
   * Configuration for custom variable validation.
   * Allows restricting which variable names are allowed and defining behavior on validation failure.
   */
  variableValidation?: VariableValidationConfig;
  /**
   * How variables and handlebars are shown.
   * - `show-variables` (default): editable chips.
   * - `wysiwyg`: preview. Variables render as their values and handlebars is
   *   evaluated against `variables`, so each branch of a conditional can be
   *   checked without sending.
   * @default "show-variables"
   */
  variableViewMode?: VariableViewMode;
  /**
   * Whether click-through (link) tracking is enabled for the workspace.
   * When false, the "Link tracking" toggle is disabled and forced off.
   * @default true
   */
  linkTrackingEnabled?: boolean;
  hidePublish?: boolean;
  autoSave?: boolean;
  autoSaveDebounce?: number;
  brandEditor?: boolean;
  brandProps?: BrandEditorProps;
  /** @deprecated Use routing.channels instead. Will be removed in a future version. */
  channels?: ChannelType[];
  routing?: MessageRouting;
  colorScheme?: "light" | "dark";
  /**
   * When true, makes the editor read-only across all channels.
   * Disables editing, toolbar actions, block insertion, drag-and-drop, and auto-save.
   * @default false
   */
  readOnly?: boolean;
  /**
   * When false, the channel editor does not take focus when it mounts, so the editor can sit in a
   * larger page without moving the cursor or scrolling to itself. Ignored when read-only.
   * @default true
   */
  autofocus?: boolean;
  /**
   * Sample data payload for validating loop data paths.
   * When provided, the editor will show warnings if a loop's data path
   * doesn't match a key in this object or doesn't resolve to an array.
   */
  sampleData?: Record<string, unknown>;
  /**
   * When true, the preview panel starts in desktop mode and hides its exit button.
   * @default false
   */
  hidePreviewPanelExitButton?: boolean;
  /**
   * Locale code for preview rendering.
   * When set, locale translations from `node.locales[locale]` are applied
   * to the displayed content. Does not modify the stored content.
   */
  locale?: string;
  /**
   * Variable scope for templates created in the editor. `"strict"` renders
   * `{{data.x}}` / `{{tenant.x}}` on send the way the preview shows them.
   * `"default"` keeps the legacy root, where `{{x}}` reads `data.x`, for hosts
   * whose send payloads depend on it. Templates that already have content keep
   * the scope they were saved with.
   * @default "strict"
   */
  defaultScope?: "strict" | "default";
  /**
   * Set when the template's WhatsApp category is Authentication: WhatsApp writes that message, so the
   * WhatsApp channel shows it read-only with its options in the sidebar, and its content is never saved.
   */
  whatsappAuthentication?: WhatsappAuthenticationProps;
}

// Helper function to resolve channels with priority: routing.channels > channels prop
const resolveChannels = (routing?: MessageRouting, channelsProp?: ChannelType[]): ChannelType[] => {
  // If routing.channels exists, use it (top priority)
  if (routing?.channels && routing.channels.length > 0) {
    // Filter out any non-string routing channels and convert to ChannelType[]
    const validChannels = routing.channels.filter(
      (channel): channel is string => typeof channel === "string"
    ) as ChannelType[];

    // If we have valid channels after filtering, use them
    if (validChannels.length > 0) {
      return validChannels;
    }
  }

  // Fallback to channels prop or default
  return channelsProp ?? ["slack", "email", "sms", "push", "inbox"];
};

const TemplateEditorComponent: React.FC<TemplateEditorProps> = ({
  theme,
  value = null,
  onChange,
  variables,
  variableViewMode = "show-variables",
  disableVariablesAutocomplete = false,
  variableValidation,
  linkTrackingEnabled = true,
  hidePublish = false,
  autoSave = true,
  autoSaveDebounce = 500,
  brandEditor = false,
  brandProps,
  channels: channelsProp,
  routing = DEFAULT_ROUTING,
  colorScheme,
  readOnly: readOnlyProp = false,
  autofocus = true,
  sampleData,
  locale,
  defaultScope = "strict",
  whatsappAuthentication,
  ...rest
}) => {
  // const [__, setElementalValue] = useState<ElementalContent | undefined>(value);
  const { store } = useTemplateStore();
  const setRouting = useSetAtom(routingAtom);
  const setNewContentScope = useSetAtom(newContentScopeAtom);
  const setVariableValidation = useSetAtom(variableValidationAtom);
  const setAvailableVariables = useSetAtom(availableVariablesAtom);
  const setVariableViewMode = useSetAtom(variableViewModeAtom);
  const setDisableVariablesAutocomplete = useSetAtom(disableVariablesAutocompleteAtom);
  const setVariablesEnabled = useSetAtom(variablesEnabledAtom);
  const setLinkTrackingEnabled = useSetAtom(linkTrackingEnabledAtom);
  const setReadOnly = useSetAtom(readOnlyAtom);

  // Preview renders each field's Handlebars output into the editor. That output
  // must never be written back over the template, and `readOnly` is what already
  // disables editing and auto-save everywhere, so preview implies it.
  const readOnly = readOnlyProp || variableViewMode === "wysiwyg";
  const setSampleData = useSetAtom(sampleDataAtom);
  const setPreviewLocale = useSetAtom(previewLocaleAtom);
  const isTemplateLoading = useAtomValue(isTemplateLoadingAtom);
  const isTemplatePublishing = useAtomValue(isTemplatePublishingAtom);
  const templateError = useAtomValue(templateErrorAtom);
  const [templateData, setTemplateData] = useAtom(templateDataAtom);
  const templateId = useAtomValue(templateIdAtom);
  const tenantId = useAtomValue(tenantIdAtom);
  const [_, setSubject] = useAtom(subjectAtom);
  const { getTemplate, saveTemplate, setTemplateError } = useTemplateActions();
  const page = useAtomValue(pageAtom);
  const isResponseSetRef = useRef(false);
  const [templateEditorContent, setTemplateEditorContent] = useAtom(templateEditorContentAtom);
  const [isTemplateTransitioning, setIsTemplateTransitioning] = useAtom(
    isTemplateTransitioningAtom
  );

  // Sync templateEditorContent to test helper for E2E tests
  useEffect(() => {
    if (typeof window !== "undefined" && window.__COURIER_CREATE_TEST__) {
      window.__COURIER_CREATE_TEST__.templateEditorContent = templateEditorContent;
    }
  }, [templateEditorContent]);
  const setBrandEditorContent = useSetAtom(BrandEditorContentAtom);
  const setBrandEditorForm = useSetAtom(BrandEditorFormAtom);
  const [channel, setChannel] = useAtom(channelAtom);

  // Expose API functions for E2E testing (after channel state is defined)
  useEffect(() => {
    if (typeof window !== "undefined" && window.__COURIER_CREATE_TEST__) {
      window.__COURIER_CREATE_TEST__.setTemplateEditorContent = setTemplateEditorContent;
      window.__COURIER_CREATE_TEST__.getTemplateEditorContent = () => templateEditorContent;
      window.__COURIER_CREATE_TEST__.setChannel = setChannel;
      window.__COURIER_CREATE_TEST__.getChannel = () => channel;
    }
  }, [setTemplateEditorContent, templateEditorContent, setChannel, channel]);
  const setIsTemplateLoading = useSetAtom(isTemplateLoadingAtom);
  // Resolve channels with priority: routing.channels > channels prop
  const resolvedChannels = resolveChannels(routing, channelsProp);
  const [channels, setChannels] = useState<ChannelType[]>(resolvedChannels);

  // Track previous channels to detect real changes
  const prevChannelsRef = useRef<string>(JSON.stringify(resolvedChannels));

  // Track if we're updating from the value prop to avoid calling onChange during sync
  const isUpdatingFromValueProp = useRef(false);

  // Track the last templateData we synced to prevent re-syncing the same data
  // Prevents API data from overwriting programmatic updates via setTemplateEditorContent
  const lastSyncedTemplateDataRef = useRef<typeof templateData | null>(null);

  useEffect(() => {
    const newResolvedChannels = resolveChannels(routing, channelsProp);
    const newChannelsStr = JSON.stringify(newResolvedChannels);

    // Only update if channels actually changed
    if (newChannelsStr !== prevChannelsRef.current) {
      setChannels(newResolvedChannels);
      prevChannelsRef.current = newChannelsStr;

      // Only reset channel when channels list actually changes
      // and current channel is not in the new list
      if (newResolvedChannels.length && !newResolvedChannels.includes(channel)) {
        setChannel(newResolvedChannels[0]);
      }
    }
  }, [routing, channelsProp, channel, setChannel]);

  // Smart channel selection on template load - prioritize existing content over defaults
  useEffect(() => {
    if (isTemplateLoading || !templateEditorContent?.elements) {
      return;
    }

    // Find existing channels in template content
    const existingChannelTypes = templateEditorContent.elements
      .filter(
        (el): el is ElementalNode & { type: "channel"; channel: string } => el.type === "channel"
      )
      .map((el) => el.channel);

    // If current channel doesn't exist in content, switch to first available
    if (!existingChannelTypes.includes(channel)) {
      // First check routing.channels for priority order
      let targetChannel = routing?.channels?.find((routingChannel) =>
        existingChannelTypes.includes(routingChannel as string)
      );

      // Fallback to first existing channel if routing doesn't help
      if (!targetChannel && existingChannelTypes.length > 0) {
        targetChannel = existingChannelTypes[0];
      }

      // Only switch if we found a valid target
      if (targetChannel) {
        setChannel(targetChannel as ChannelType);
      }
    }
  }, [templateEditorContent, channel, setChannel, routing?.channels, isTemplateLoading]);

  // Handle channel initialization for new templates with null notification
  useEffect(() => {
    const tenant = templateData?.data?.tenant;
    if (
      templateId &&
      tenant &&
      !tenant?.notification &&
      isTemplateLoading === false &&
      channels?.length
    ) {
      setChannel(channels[0]);
    }
  }, [templateId, templateData, isTemplateLoading, channels, setChannel]);

  // Track the previous templateId/tenantId to detect changes
  const prevTemplateRef = useRef<{ templateId: string; tenantId: string } | null>(null);

  useEffect(() => {
    // Check if templateId or tenantId has changed
    const hasChanged =
      prevTemplateRef.current &&
      (prevTemplateRef.current.templateId !== templateId ||
        prevTemplateRef.current.tenantId !== tenantId);

    if (hasChanged && templateId && tenantId) {
      // Template is switching - clear all state and start transition
      setIsTemplateTransitioning(true);
      // Immediately disable auto-save to prevent cross-template saves
      isResponseSetRef.current = false;
      // Reset last synced templateData to allow new template content to load
      lastSyncedTemplateDataRef.current = null;
      // Clear all content state
      setTemplateData(null);
      setNewContentScope(null);
      setTemplateEditorContent(null);
      setBrandEditorContent(null);
      setBrandEditorForm(null);
      setSubject(null);
      setChannel(channels?.[0] || "email");
      // Reset loading state to allow new template to load
      setIsTemplateLoading(null);
    }

    // Update the ref for next comparison
    if (templateId && tenantId) {
      prevTemplateRef.current = { templateId, tenantId };
    }
  }, [
    templateId,
    tenantId,
    channels,
    setIsTemplateTransitioning,
    setTemplateData,
    setNewContentScope,
    setTemplateEditorContent,
    setBrandEditorContent,
    setBrandEditorForm,
    setSubject,
    setChannel,
    setIsTemplateLoading,
  ]);

  // Sync routing prop to atom so saveTemplate() can access it without requiring it as an argument
  // Also keep ref for backward compatibility with internal onSave callback
  const routingRef = useRef(routing);
  useEffect(() => {
    routingRef.current = routing;
    setRouting(routing);
  }, [routing, setRouting]);

  // Sync variableValidation prop to atom so VariableChipBase can access it
  useEffect(() => {
    setVariableValidation(variableValidation);
  }, [variableValidation, setVariableValidation]);

  // Sync whether variables are enabled (variables prop was provided)
  useEffect(() => {
    setVariablesEnabled(variables !== undefined);
  }, [variables, setVariablesEnabled]);

  // Sync whether link (click-through) tracking is enabled for the workspace
  useEffect(() => {
    setLinkTrackingEnabled(linkTrackingEnabled ?? true);
  }, [linkTrackingEnabled, setLinkTrackingEnabled]);

  // Sync available variables for autocomplete
  useEffect(() => {
    setAvailableVariables(variables || {});
  }, [variables, setAvailableVariables]);

  // Sync the view mode so the channels can convert content in preview form
  useEffect(() => {
    setVariableViewMode(variableViewMode);
  }, [variableViewMode, setVariableViewMode]);

  // Sync disableVariablesAutocomplete setting
  useEffect(() => {
    setDisableVariablesAutocomplete(disableVariablesAutocomplete);
  }, [disableVariablesAutocomplete, setDisableVariablesAutocomplete]);

  // Sync readOnly prop to atom for global access
  useEffect(() => {
    setReadOnly(readOnly);
  }, [readOnly, setReadOnly]);

  // Sync sampleData prop to atom for ListForm warnings
  useEffect(() => {
    setSampleData(sampleData);
  }, [sampleData, setSampleData]);

  // Sync locale prop to atom for preview rendering
  useEffect(() => {
    setPreviewLocale(locale);
  }, [locale, setPreviewLocale]);

  const onSave = useCallback(
    async (content: ElementalContent & { _capturedTemplateId?: string }) => {
      // Extract captured templateId from content if present
      const capturedTemplateId = content?._capturedTemplateId;

      // Get the CURRENT templateId from the atom (not stale closure)
      const currentTemplateId = store.get(templateIdAtom);

      // If we have a captured templateId, check for mismatch with CURRENT atom value
      if (capturedTemplateId && capturedTemplateId !== currentTemplateId) {
        // Block save - templateId changed since save was initiated
        return;
      }

      // Remove the internal _capturedTemplateId before saving
      const { _capturedTemplateId, ...contentToSave } = content;

      // Pass the content directly to saveTemplate to avoid stale atom reads
      await saveTemplate({ routing: routingRef.current, content: contentToSave });
    },
    [saveTemplate, store]
  );

  const onError = useCallback(() => {
    setTemplateError("Error saving template");
  }, [setTemplateError]);

  // Get flush functions to ensure all pending updates are flushed before save
  const flushFunctions = useAtomValue(flushFunctionsAtom);

  // Create flush callback that flushes all pending editor updates
  const flushBeforeSave = useCallback(() => {
    flushAllPendingUpdates(flushFunctions);
  }, [flushFunctions]);

  const { handleAutoSave } = useAutoSave({
    onSave,
    debounceMs: autoSaveDebounce,
    enabled: isTemplateLoading === false && autoSave && !readOnly,
    onError,
    flushBeforeSave,
  });

  // Simple effect with only the essential logic
  useEffect(() => {
    // Skip if no tenant or already loading
    if (
      !templateId ||
      !tenantId ||
      isTemplateLoading ||
      (templateData && isTemplateLoading === false) ||
      templateError
    ) {
      return;
    }

    getTemplate({ includeBrand: brandEditor });
  }, [
    templateId,
    tenantId,
    brandEditor,
    getTemplate,
    isTemplateLoading,
    templateData,
    templateError,
  ]);

  // Track previous value to detect real changes (avoid infinite loops from templateEditorContent in deps)
  const prevValueRef = useRef<string | null>(null);

  useEffect(() => {
    if (!value || (autoSave && isTemplateLoading !== false)) {
      return;
    }

    const valueString = JSON.stringify(value);

    // Only process if value actually changed from previous
    if (valueString === prevValueRef.current) {
      return;
    }

    if (
      JSON.stringify(convertTiptapToElemental(convertElementalToTiptap(templateEditorContent))) !==
      JSON.stringify(convertTiptapToElemental(convertElementalToTiptap(value)))
    ) {
      // Mark that we're updating from value prop to prevent onChange from being called
      isUpdatingFromValueProp.current = true;
      prevValueRef.current = valueString;
      setNewContentScope(null);
      setTemplateEditorContent(value);

      if (!autoSave) {
        setIsTemplateLoading(false);
      } else {
        const contentWithTemplateId = {
          ...value,
          _capturedTemplateId: templateId,
        };
        handleAutoSave(contentWithTemplateId);
      }

      // Reset the flag after a microtask to allow the state update to propagate
      Promise.resolve().then(() => {
        isUpdatingFromValueProp.current = false;
      });
    }
  }, [
    autoSave,
    value,
    templateEditorContent,
    setNewContentScope,
    setTemplateEditorContent,
    setIsTemplateLoading,
    handleAutoSave,
    templateId,
    isTemplateLoading,
  ]);

  useEffect(() => {
    if (isTemplateLoading !== false) {
      return;
    }

    // Verify templateData matches current templateId to prevent stale data
    const loadedTemplateId = templateData?.data?.tenant?.notification?.notificationId;
    if (templateData && loadedTemplateId && loadedTemplateId !== templateId) {
      // Don't use stale template data
      return;
    }

    // Only apply templateData if it's different from the last one we synced
    // This prevents re-applying the same API data and overwriting programmatic updates
    if (lastSyncedTemplateDataRef.current === templateData) {
      // We've already synced this templateData, don't overwrite again
      return;
    }

    // const content = templateData?.data?.tenant?.notification?.data?.content || value;
    const content = value || templateData?.data?.tenant?.notification?.data?.content;
    setNewContentScope(!content && defaultScope === "strict" ? "strict" : null);
    setTemplateEditorContent(content);
    lastSyncedTemplateDataRef.current = templateData; // Mark this templateData as synced

    // End transition when new template data is loaded
    setTimeout(() => {
      setIsTemplateTransitioning(false);
    }, 100);
  }, [
    templateData,
    setTemplateEditorContent,
    isTemplateLoading,
    setIsTemplateTransitioning,
    templateId,
    value,
    defaultScope,
    setNewContentScope,
  ]);

  useEffect(() => {
    if (isTemplatePublishing === true) {
      isResponseSetRef.current = false;
    }
  }, [isTemplatePublishing]);

  useEffect(() => {
    if (!templateEditorContent || isTemplateLoading !== false) {
      return;
    }
    setTimeout(() => {
      isResponseSetRef.current = true;
    }, 1000);
  }, [templateEditorContent, channel, isTemplateLoading]);

  useEffect(() => {
    isResponseSetRef.current = false;
  }, [channel]);

  const pendingAutoSave = useAtomValue(pendingAutoSaveAtom);
  const lastSavedContent = useAtomValue(lastSavedContentAtom);
  const { fonts } = useFonts();

  useEffect(() => {
    // If we have a pending auto-save (user input), we should save it regardless of isResponseSetRef
    // checks, because pendingAutoSaveAtom is only set by direct user interaction.
    // For legacy templateEditorContent updates, we keep the existing checks.
    const shouldSavePending =
      !!pendingAutoSave && isTemplateLoading === false && !isTemplateTransitioning;

    const shouldSaveLegacy =
      isResponseSetRef.current &&
      !!templateEditorContent &&
      isTemplateLoading === false &&
      !isTemplateTransitioning;

    if (!shouldSavePending && !shouldSaveLegacy) {
      return;
    }

    // Use pendingAutoSave if available, otherwise fallback to templateEditorContent
    const contentToSave = pendingAutoSave || templateEditorContent;

    if (!contentToSave) return;

    // Check if content has changed since last save
    const contentString = JSON.stringify(contentToSave);
    if (contentString === lastSavedContent) {
      return;
    }

    // Create an enhanced content object that includes the templateId from when save was initiated
    const contentWithTemplateId = {
      ...contentToSave,
      _capturedTemplateId: templateId,
    };

    if (onChange && !isUpdatingFromValueProp.current) {
      isResponseSetRef.current = false;
      // Use templateEditorContent for UI updates if available, otherwise fallback to contentToSave
      // This ensures UI reflects what we have, but save uses what we want to save
      onChange(templateEditorContent || contentToSave);
    }

    handleAutoSave(contentWithTemplateId);
  }, [
    templateEditorContent,
    pendingAutoSave,
    handleAutoSave,
    isTemplateLoading,
    isTemplateTransitioning,
    templateId,
    onChange,
    lastSavedContent,
  ]);

  if (brandEditor && page === "brand") {
    return (
      <BrandEditor
        hidePublish={hidePublish}
        autoSave={autoSave}
        templateEditor
        variables={variables}
        disableVariablesAutocomplete={disableVariablesAutocomplete}
        theme={theme}
        colorScheme={colorScheme}
        {...brandProps}
      />
    );
  }

  if (page === "template" && channel === "email") {
    return (
      <EmailLayout
        variables={variables}
        variableViewMode={variableViewMode}
        disableVariablesAutocomplete={disableVariablesAutocomplete}
        theme={theme}
        colorScheme={colorScheme}
        hidePublish={hidePublish}
        channels={channels}
        brandEditor={brandEditor}
        routing={routing}
        readOnly={readOnly}
        autofocus={autofocus}
        fonts={fonts}
        {...rest}
      />
    );
  }

  if (page === "template" && channel === "sms") {
    return (
      <SMSLayout
        colorScheme={colorScheme}
        variables={variables}
        variableViewMode={variableViewMode}
        disableVariablesAutocomplete={disableVariablesAutocomplete}
        theme={theme}
        hidePublish={hidePublish}
        channels={channels}
        routing={routing}
        readOnly={readOnly}
        autofocus={autofocus}
        {...rest}
      />
    );
  }

  // Inside the same layout as every channel (tabs, publish, theme); read-only when either the editor or the host says so.
  if (page === "template" && channel === "whatsapp" && whatsappAuthentication) {
    return (
      <MainLayout
        theme={theme}
        colorScheme={colorScheme}
        readOnly={readOnly}
        Header={<Channels hidePublish={hidePublish} channels={channels} routing={routing} />}
        {...rest}
      >
        <WhatsappAuthenticationLayout
          {...whatsappAuthentication}
          readOnly={readOnly || whatsappAuthentication.readOnly}
        />
      </MainLayout>
    );
  }

  if (page === "template" && channel === "whatsapp") {
    return (
      <WhatsappLayout
        colorScheme={colorScheme}
        variables={variables}
        variableViewMode={variableViewMode}
        disableVariablesAutocomplete={disableVariablesAutocomplete}
        theme={theme}
        hidePublish={hidePublish}
        channels={channels}
        routing={routing}
        readOnly={readOnly}
        autofocus={autofocus}
        {...rest}
      />
    );
  }

  if (page === "template" && channel === "push") {
    return (
      <PushLayout
        variables={variables}
        variableViewMode={variableViewMode}
        disableVariablesAutocomplete={disableVariablesAutocomplete}
        theme={theme}
        colorScheme={colorScheme}
        hidePublish={hidePublish}
        channels={channels}
        routing={routing}
        readOnly={readOnly}
        autofocus={autofocus}
        {...rest}
      />
    );
  }

  if (page === "template" && channel === "inbox") {
    return (
      <InboxLayout
        variables={variables}
        variableViewMode={variableViewMode}
        disableVariablesAutocomplete={disableVariablesAutocomplete}
        theme={theme}
        colorScheme={colorScheme}
        hidePublish={hidePublish}
        channels={channels}
        routing={routing}
        readOnly={readOnly}
        {...rest}
      />
    );
  }

  if (page === "template" && channel === "slack") {
    return (
      <SlackLayout
        theme={theme}
        colorScheme={colorScheme}
        hidePublish={hidePublish}
        channels={channels}
        routing={routing}
        variables={variables}
        variableViewMode={variableViewMode}
        disableVariablesAutocomplete={disableVariablesAutocomplete}
        readOnly={readOnly}
        autofocus={autofocus}
        {...rest}
      />
    );
  }

  if (page === "template" && channel === "msteams") {
    return (
      <MSTeamsLayout
        theme={theme}
        colorScheme={colorScheme}
        hidePublish={hidePublish}
        channels={channels}
        routing={routing}
        variables={variables}
        variableViewMode={variableViewMode}
        disableVariablesAutocomplete={disableVariablesAutocomplete}
        readOnly={readOnly}
        autofocus={autofocus}
        {...rest}
      />
    );
  }
};

export const TemplateEditor = memo(TemplateEditorComponent);
