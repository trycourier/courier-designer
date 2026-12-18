import { BrandFooter } from "@/components/BrandEditor/Editor/BrandFooter";
import { PreviewPanel } from "@/components/ui/PreviewPanel";
import { VariableInput } from "@/components/ui/VariableEditor";
import { getSubjectStorageFormat } from "@/lib/utils/getTitle";
import {
  getEmailEditorTiptapCssVars,
  EMAIL_EDITOR_FONT_FAMILY,
} from "@/lib/constants/email-editor-tiptap-styles";
import { cn } from "@/lib/utils";
import { Info } from "lucide-react";
import { forwardRef, useMemo, type HTMLAttributes } from "react";
import { Email, type EmailProps } from "./Email";
import EmailEditor from "./EmailEditor";
import { SideBar } from "./SideBar";
import { SideBarItemDetails } from "./SideBar/SideBarItemDetails";
import { ChannelRootContainer, EditorSidebar } from "../../Layout";
import { useAtomValue, useSetAtom } from "jotai";
import {
  templateEditorContentAtom,
  isSidebarExpandedAtom,
  emailFontFamilyAtom,
  EMAIL_DEFAULT_BACKGROUND_COLOR,
  EMAIL_DEFAULT_CONTENT_BODY_COLOR,
} from "../../store";
import {
  Divider,
  FontSelect,
  InputColor,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui-kit";
import {
  EmailBaseTypographyFields,
  EmailBodyFrame,
  EmailFramePaddingFields,
} from "./EmailDocumentStyleFields";
import type { FontEntry } from "@/types/font.types";
import { parseFontFamily } from "@/lib/utils/fontFamily";
import { useGoogleFontLoader } from "../../hooks/useGoogleFontLoader";
import { useBrandColorResolver } from "@/lib/utils/brandColors";
import { Tooltip } from "@/components/ui/Tooltip";
import { renderHandlebarsPreview } from "@/lib/utils/handlebars/renderPreview";
import { CanvasIssueGutter } from "../../CanvasIssues";

export const EmailEditorContainer = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ children, className, style, ...rest }, ref) => (
    <div
      className={cn("courier-editor-container courier-email-editor courier-relative", className)}
      style={{ ...getEmailEditorTiptapCssVars(), ...style }}
      {...rest}
      ref={ref}
    >
      {children}
    </div>
  )
);

export const EmailEditorMain = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement> & {
    previewMode: "desktop" | "mobile" | undefined;
  }
>(({ children, previewMode, ...rest }, ref) => (
  <div
    className={cn(
      "courier-editor-main courier-transition-all courier-duration-300 courier-ease-in-out",
      previewMode && "courier-max-w-4xl courier-mx-auto"
    )}
    {...rest}
    ref={ref}
  >
    {children}
  </div>
));

export interface EmailLayoutProps extends EmailProps {
  fonts?: FontEntry[];
}

export const EmailLayout = ({
  variables,
  variableViewMode,
  disableVariablesAutocomplete,
  theme,
  isLoading,
  hidePublish,
  channels,
  brandEditor,
  routing,
  colorScheme,
  readOnly = false,
  fonts = [],
  ...rest
}: EmailLayoutProps) => {
  const templateEditorContent = useAtomValue(templateEditorContentAtom);
  const isSidebarExpanded = useAtomValue(isSidebarExpandedAtom);
  const setIsSidebarExpanded = useSetAtom(isSidebarExpandedAtom);
  const resolveColor = useBrandColorResolver();
  const emailFontFamilyValue = useAtomValue(emailFontFamilyAtom);
  const primaryFontName = parseFontFamily(emailFontFamilyValue).primary.replace(/'/g, "");
  const selectedFontEntry = fonts.find((f) => f.name === primaryFontName);
  useGoogleFontLoader(selectedFontEntry?.fontUrl);

  const defaultFallback = parseFontFamily(EMAIL_EDITOR_FONT_FAMILY).primary;

  const fallbackFontOptions = useMemo<FontEntry[]>(
    () => fonts.filter((f) => f.sourceType === "system"),
    [fonts]
  );

  const handleSubjectAreaClick = () => {
    if (isSidebarExpanded) {
      setIsSidebarExpanded(false);
    }
  };

  return (
    <Email
      value={templateEditorContent}
      variables={variables}
      variableViewMode={variableViewMode}
      theme={theme}
      isLoading={isLoading}
      hidePublish={hidePublish}
      channels={channels}
      brandEditor={brandEditor}
      routing={routing}
      colorScheme={colorScheme}
      readOnly={readOnly}
      fonts={fonts}
      render={({
        subject,
        handleSubjectChange,
        selectedNode,
        setSelectedNode,
        previewMode,
        templateEditor,
        ref,
        isBrandApply,
        brandSettings,
        items,
        content,
        syncEditorItems,
        brandEditorContent,
        templateData,
        togglePreviewMode,
        hidePreviewPanelExitButton,
        readOnly: isReadOnly,
        autofocus,
        emailBackgroundColor,
        emailContentBodyColor,
        handleEmailColorChange,
        emailFontFamily,
        emailFallbackFont,
        handleFontFamilyChange,
        handleFallbackChange,
        documentStyles,
      }) => {
        const effectiveReadOnly = isReadOnly || previewMode !== undefined;
        // The subject is edited through its own VariableInput rather than the
        // elemental conversion, so preview has to render it here.
        // A subject stored in the channel's `raw` is delivered exactly as
        // written — verified in the backend, see `templateIssues.ts`. So it is
        // neither previewed nor shown as chips, since neither would happen for
        // the reader.
        const subjectIsLiteral = getSubjectStorageFormat(templateEditorContent, "email") === "raw";
        const previewSubject =
          variableViewMode === "wysiwyg" && !subjectIsLiteral
            ? renderHandlebarsPreview(subject ?? "", variables ?? {}).text
            : (subject ?? "");
        return (
          <ChannelRootContainer previewMode={previewMode} readOnly={effectiveReadOnly}>
            <div className="courier-flex courier-flex-col courier-flex-1 courier-min-w-0 courier-overflow-y-hidden courier-overflow-x-visible">
              <div
                // className="courier-bg-primary courier-h-12 courier-flex courier-items-center courier-gap-2 courier-px-4 courier-border-b courier-pb-1"
                className="courier-bg-background courier-h-12 courier-flex courier-items-center courier-gap-2 courier-px-4 courier-border-b courier-min-w-0"
                onClick={handleSubjectAreaClick}
              >
                <h4 className="courier-text-sm courier-h-[25px] courier-flex courier-items-end courier-pb-[3px] courier-shrink-0">
                  Subject:{" "}
                </h4>
                <VariableInput
                  // Remounted when the format flips, since the extension list
                  // is fixed at creation.
                  key={subjectIsLiteral ? "literal-subject" : "chip-subject"}
                  literal={subjectIsLiteral}
                  value={previewSubject}
                  onChange={(value) =>
                    handleSubjectChange({
                      target: { value },
                    } as React.ChangeEvent<HTMLInputElement>)
                  }
                  onFocus={() => setSelectedNode(null)}
                  // The ui-kit Input's look, plus a focus ring, so it reads as a field.
                  className="!courier-bg-secondary courier-rounded-lg courier-px-2 courier-text-sm courier-flex-1 courier-min-w-0 focus-within:courier-ring-2 focus-within:courier-ring-ring"
                  placeholder="Write subject..."
                  data-testid="email-subject-input"
                  readOnly={effectiveReadOnly}
                  showToolbar
                />
              </div>
              <EmailEditorContainer
                ref={ref}
                style={
                  {
                    backgroundColor: resolveColor(emailBackgroundColor),
                    "--email-editor-font-family": emailFontFamily,
                    ...documentStyles.documentStyleVars,
                  } as React.CSSProperties
                }
                onClick={(e: React.MouseEvent) => {
                  if (e.target === e.currentTarget) {
                    setSelectedNode(null);
                  }
                }}
              >
                <EmailEditorMain
                  previewMode={previewMode}
                  style={{ backgroundColor: resolveColor(emailContentBodyColor) }}
                  onClick={(e: React.MouseEvent) => {
                    if (e.target === e.currentTarget) {
                      setSelectedNode(null);
                    }
                  }}
                >
                  {isBrandApply && (
                    <div
                      className={cn(
                        "courier-pt-8 courier-px-8 courier-pb-8 courier-relative courier-overflow-hidden courier-flex courier-flex-col courier-items-start courier-rounded-t-[7px]",
                        brandSettings?.headerStyle === "border" && "courier-pt-6"
                      )}
                    >
                      {brandSettings?.headerStyle === "border" && (
                        <div
                          className="courier-absolute courier-top-0 courier-left-0 courier-right-0 courier-h-2"
                          style={{ backgroundColor: brandSettings?.brandColor }}
                        />
                      )}
                      {brandSettings?.logo && (
                        <img
                          src={brandSettings.logo}
                          alt="Brand logo"
                          className="courier-w-auto courier-max-w-36 courier-object-contain courier-cursor-default"
                        />
                      )}
                    </div>
                  )}
                  {content && (
                    <EmailBodyFrame documentStyles={documentStyles}>
                      <EmailEditor
                        key={`email-editor-${disableVariablesAutocomplete ? "no-autocomplete" : "autocomplete"}-${effectiveReadOnly ? "readonly" : "editable"}`}
                        value={content}
                        onUpdate={syncEditorItems}
                        variables={variables}
                        variableViewMode={variableViewMode}
                        disableVariablesAutocomplete={disableVariablesAutocomplete}
                        readOnly={effectiveReadOnly}
                        autofocus={autofocus}
                      />
                    </EmailBodyFrame>
                  )}
                  {isBrandApply && templateData && (
                    <div className="courier-pt-6 courier-px-8 courier-pb-8 courier-flex courier-flex-col">
                      <BrandFooter
                        readOnly
                        value={
                          brandEditorContent ??
                          templateData?.data?.tenant?.brand?.settings?.email?.footer?.markdown
                        }
                        variables={variables}
                        facebookLink={brandSettings?.facebookLink}
                        linkedinLink={brandSettings?.linkedinLink}
                        instagramLink={brandSettings?.instagramLink}
                        mediumLink={brandSettings?.mediumLink}
                        xLink={brandSettings?.xLink}
                      />
                    </div>
                  )}
                </EmailEditorMain>
                <CanvasIssueGutter channel="email" enabled={!effectiveReadOnly} />
                <PreviewPanel
                  previewMode={previewMode}
                  togglePreviewMode={togglePreviewMode}
                  hideExitButton={hidePreviewPanelExitButton}
                />
              </EmailEditorContainer>
            </div>
            {!effectiveReadOnly && (
              <EditorSidebar previewMode={previewMode}>
                <div className="courier-py-1 courier-h-full">
                  {selectedNode ? (
                    <SideBarItemDetails element={selectedNode} editor={templateEditor} />
                  ) : (
                    <Tabs
                      defaultValue="blocks"
                      className="courier-h-full courier-flex courier-flex-col"
                    >
                      <TabsList className="courier-w-full courier-flex courier-justify-stretch courier-mb-4">
                        <TabsTrigger value="blocks" className="courier-flex-1">
                          Blocks
                        </TabsTrigger>
                        <TabsTrigger value="design" className="courier-flex-1">
                          Email styles
                        </TabsTrigger>
                      </TabsList>
                      <TabsContent value="blocks" className="courier-flex-1">
                        <SideBar
                          items={items["Sidebar"]}
                          brandEditor={brandEditor}
                          editor={templateEditor ?? undefined}
                        />
                      </TabsContent>
                      <TabsContent value="design">
                        <EmailFramePaddingFields documentStyles={documentStyles} />
                        <h4 className="courier-text-sm courier-font-medium courier-mb-3">
                          Background color
                        </h4>
                        <InputColor
                          value={emailBackgroundColor}
                          defaultValue={EMAIL_DEFAULT_BACKGROUND_COLOR}
                          onChange={(value) => handleEmailColorChange("background_color", value)}
                          className="courier-mb-4"
                        />
                        <h4 className="courier-text-sm courier-font-medium courier-mb-3">
                          Content body color
                        </h4>
                        <InputColor
                          value={emailContentBodyColor}
                          defaultValue={EMAIL_DEFAULT_CONTENT_BODY_COLOR}
                          onChange={(value) => handleEmailColorChange("content_body_color", value)}
                          className="courier-mb-4"
                        />
                        <Divider className="courier-mb-4" />
                        <EmailBaseTypographyFields documentStyles={documentStyles} />
                        {fonts.length > 0 && (
                          <>
                            <h4 className="courier-text-sm courier-font-medium courier-mb-3 courier-flex courier-items-center">
                              <span>Font</span>
                              <Tooltip
                                title={
                                  <>
                                    The font is applied to all text in your email. Choose from
                                    email-safe fonts that work everywhere, or Google Fonts for more
                                    variety (supported in Apple Mail, iOS Mail, and some Android
                                    clients).{" "}
                                    <a
                                      href="https://www.courier.com/docs/platform/content/elemental/custom-fonts#email-client-support"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="courier-underline courier-underline-offset-2"
                                    >
                                      Learn more
                                    </a>
                                  </>
                                }
                                tippyOptions={{ maxWidth: 260, interactive: true }}
                              >
                                <Info className="courier-ml-1.5 courier-h-3.5 courier-w-3.5 courier-text-muted-foreground courier-cursor-help" />
                              </Tooltip>
                            </h4>
                            <FontSelect
                              fonts={fonts}
                              value={emailFontFamily}
                              defaultValue={EMAIL_EDITOR_FONT_FAMILY}
                              onChange={handleFontFamilyChange}
                              className="courier-mb-4"
                            />
                            <h4 className="courier-text-sm courier-font-medium courier-mb-3 courier-flex courier-items-center">
                              <span>Font fallback</span>
                              <Tooltip
                                title={
                                  <>
                                    {`If the recipient's email client doesn't support your chosen font, this font will be used instead. We recommend Arial, Verdana, or Georgia for the best compatibility. `}
                                    <a
                                      href="https://www.courier.com/docs/platform/content/elemental/custom-fonts#email-client-support"
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="courier-underline courier-underline-offset-2"
                                    >
                                      Learn more
                                    </a>
                                  </>
                                }
                                tippyOptions={{ maxWidth: 260, interactive: true }}
                              >
                                <Info className="courier-ml-1.5 courier-h-3.5 courier-w-3.5 courier-text-muted-foreground courier-cursor-help" />
                              </Tooltip>
                            </h4>
                            <FontSelect
                              fonts={fallbackFontOptions}
                              value={emailFallbackFont}
                              defaultValue={defaultFallback}
                              onChange={handleFallbackChange}
                              className="courier-mb-3"
                            />
                          </>
                        )}
                      </TabsContent>
                    </Tabs>
                  )}
                </div>
              </EditorSidebar>
            )}
          </ChannelRootContainer>
        );
      }}
      {...rest}
    />
  );
};
