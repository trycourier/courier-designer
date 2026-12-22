import {
  Divider,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
  Input,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
} from "@/components/ui-kit";
import { PaddingHorizontalIcon, PaddingVerticalIcon } from "@/components/ui-kit/Icon";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { useAtomValue } from "jotai";
import { useCallback, useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { useNodeAttributes } from "../../hooks";
import { SettingsRow, SettingsSectionTitle } from "../../ui/SettingsRow";
import { FormHeader } from "../../ui/FormHeader";
import { emailFormattingEnabledAtom } from "../../TemplateEditor/store";
import { defaultListProps } from "./List";
import { listSchema } from "./List.types";
import { ConditionsSection } from "../../ui/Conditions";
import { TypographyFields } from "../shared/TypographyFields";
import { useInheritedTypography } from "../../TemplateEditor/hooks/useInheritedTypography";
import type { ElementalIfCondition } from "@/types/conditions.types";
import { ISSUE_FIELD } from "@/lib/utils/handlebars/issueTarget";

interface ListFormProps {
  element?: ProseMirrorNode;
  editor: Editor | null;
  hideCloseButton?: boolean;
  /**
   * When true, only shows the list type toggle (ordered/unordered).
   * Used for channels like Slack and MS Teams that don't support styling options.
   */
  minimalMode?: boolean;
}

export const ListForm = ({
  element,
  editor,
  hideCloseButton = false,
  minimalMode = false,
}: ListFormProps) => {
  const form = useForm<z.infer<typeof listSchema>>({
    resolver: zodResolver(listSchema),
    defaultValues: {
      ...defaultListProps,
      ...(element?.attrs as z.infer<typeof listSchema>),
    },
  });

  const initialLoop = (element?.attrs as z.infer<typeof listSchema>)?.loop;
  const [loopEnabled, setLoopEnabled] = useState(!!initialLoop);
  const emailFormattingEnabled = useAtomValue(emailFormattingEnabledAtom);

  const loopValidationTimer = useRef<ReturnType<typeof setTimeout>>();

  const triggerLoopValidation = useCallback(() => {
    clearTimeout(loopValidationTimer.current);
    loopValidationTimer.current = setTimeout(() => {
      form.trigger("loop");
    }, 1000);
  }, [form]);

  useEffect(() => {
    if (initialLoop) {
      form.trigger("loop");
    }
    return () => clearTimeout(loopValidationTimer.current);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const { updateNodeAttributes } = useNodeAttributes({
    editor,
    element,
    form,
    nodeType: element?.type.name || "list",
  });

  const fontSize = form.watch("fontSize");
  const lineHeight = form.watch("lineHeight");

  // Items render as paragraphs, so the list follows the body tier.
  const inherited = useInheritedTypography({ tier: "text" });

  const commitTypography = (patch: { fontSize?: number | null; lineHeight?: number | null }) => {
    for (const [key, value] of Object.entries(patch)) {
      form.setValue(key as "fontSize" | "lineHeight", value);
    }
    updateNodeAttributes({ ...form.getValues(), ...patch });
  };

  if (!element) {
    return null;
  }

  return (
    <Form {...form}>
      <FormHeader type="list" hideCloseButton={hideCloseButton} />
      <form
        data-sidebar-form
        onChange={() => {
          updateNodeAttributes(form.getValues());
        }}
      >
        <SettingsSectionTitle>Type</SettingsSectionTitle>
        <FormField
          control={form.control}
          name="listType"
          render={({ field }) => (
            <FormItem className="courier-mb-4">
              <FormControl>
                <div
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Tabs
                    value={field.value}
                    onValueChange={(value) => {
                      if (value) {
                        field.onChange(value);
                        updateNodeAttributes({
                          ...form.getValues(),
                          listType: value,
                        });
                      }
                    }}
                  >
                    <TabsList className="courier-w-full">
                      <TabsTrigger value="unordered" className="courier-flex-1">
                        Unordered
                      </TabsTrigger>
                      <TabsTrigger value="ordered" className="courier-flex-1">
                        Ordered
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        {!minimalMode && (
          <>
            {emailFormattingEnabled && (
              <>
                <Divider className="courier-mb-4" />
                <TypographyFields
                  fontSize={fontSize ?? null}
                  lineHeight={lineHeight ?? null}
                  inheritedFontSize={inherited.fontSize}
                  inheritedLineHeight={inherited.lineHeight}
                  onFontSizeChange={(value) => commitTypography({ fontSize: value })}
                  onLineHeightChange={(value) => commitTypography({ lineHeight: value })}
                />
              </>
            )}
            <Divider className="courier-mb-4" />
            <SettingsSectionTitle>Padding</SettingsSectionTitle>
            <SettingsRow label="Padding" className="courier-mb-2">
              <FormField
                control={form.control}
                name="paddingHorizontal"
                render={({ field }) => (
                  <FormItem className="courier-flex-1 courier-min-w-0">
                    <FormControl>
                      <Input
                        startAdornment={<PaddingHorizontalIcon />}
                        type="number"
                        min={0}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="paddingVertical"
                render={({ field }) => (
                  <FormItem className="courier-flex-1 courier-min-w-0">
                    <FormControl>
                      <Input
                        startAdornment={<PaddingVerticalIcon />}
                        type="number"
                        min={0}
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </SettingsRow>
            <div data-courier-feature="list-loops">
              <Divider className="courier-mt-4 courier-mb-4" />
              <SettingsSectionTitle className="courier-mb-1">Loops</SettingsSectionTitle>
              <p className="courier-text-xs courier-text-muted-foreground courier-mb-4 courier-leading-relaxed">
                Use <span className="courier-text-foreground">{"$.item"}</span> to reference each
                item in the loop (e.g. {"$.item.name"}).{" "}
                <a
                  href="https://www.courier.com/docs/platform/content/elemental/control-flow#loop"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="courier-block courier-mt-1 courier-text-muted-foreground hover:courier-text-foreground courier-underline courier-underline-offset-2"
                >
                  Learn more
                </a>
              </p>
              <SettingsRow label="Enabled" className="courier-mb-2">
                <FormField
                  control={form.control}
                  name="loop"
                  render={({ field }) => (
                    <FormItem className="courier-flex-1 courier-min-w-0">
                      <FormControl>
                        <div
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Tabs
                            value={loopEnabled ? "yes" : "no"}
                            onValueChange={(value) => {
                              const enabled = value === "yes";
                              setLoopEnabled(enabled);
                              // "No" clears the stored path; "Yes" stores nothing until one is typed.
                              if (!enabled) {
                                field.onChange("");
                                form.clearErrors("loop");
                                updateNodeAttributes({
                                  ...form.getValues(),
                                  loop: "",
                                });
                              }
                            }}
                          >
                            <TabsList className="courier-w-full" aria-label="Loop enabled">
                              <TabsTrigger value="yes" className="courier-flex-1">
                                Yes
                              </TabsTrigger>
                              <TabsTrigger value="no" className="courier-flex-1">
                                No
                              </TabsTrigger>
                            </TabsList>
                          </Tabs>
                        </div>
                      </FormControl>
                    </FormItem>
                  )}
                />
              </SettingsRow>
              {loopEnabled && (
                <SettingsRow label="Data path" className="courier-mb-4">
                  <FormField
                    control={form.control}
                    name="loop"
                    render={({ field }) => (
                      <FormItem
                        className="courier-flex-1 courier-min-w-0"
                        data-issue-field={ISSUE_FIELD.loop}
                      >
                        <FormControl>
                          <Textarea
                            aria-label="Data path"
                            placeholder="data.items"
                            autoResize
                            value={field.value || ""}
                            onChange={(e) => {
                              const value = e.target.value;
                              field.onChange(value);
                              form.clearErrors("loop");
                              triggerLoopValidation();
                              updateNodeAttributes({
                                ...form.getValues(),
                                loop: value,
                              });
                            }}
                          />
                        </FormControl>
                        {form.formState.errors.loop ? (
                          <p className="courier-text-[0.8rem] courier-font-medium courier-text-[#DC2626]">
                            {String(form.formState.errors.loop.message)}
                          </p>
                        ) : null}
                      </FormItem>
                    )}
                  />
                </SettingsRow>
              )}
            </div>
          </>
        )}
        <ConditionsSection
          value={element?.attrs?.if as ElementalIfCondition | undefined}
          onChange={(ifValue) => {
            updateNodeAttributes({
              ...form.getValues(),
              if: ifValue,
            });
          }}
        />
      </form>
    </Form>
  );
};
