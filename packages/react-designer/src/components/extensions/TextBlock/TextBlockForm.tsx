import {
  Divider,
  Form,
  FormControl,
  FormField,
  FormItem,
  FormMessage,
  Input,
  InputColor,
} from "@/components/ui-kit";
import {
  BorderWidthIcon,
  PaddingHorizontalIcon,
  PaddingVerticalIcon,
} from "@/components/ui-kit/Icon";
import { Tooltip } from "@/components/ui/Tooltip";
import { zodResolver } from "@hookform/resolvers/zod";
import { Info } from "lucide-react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { useNodeAttributes } from "../../hooks";
import { FormHeader } from "../../ui/FormHeader";
import { defaultTextBlockProps, textBlockSchema } from "./TextBlock.types";
import { ConditionsSection } from "../../ui/Conditions";
import { SettingsRow, SettingsSectionTitle } from "../../ui/SettingsRow";
import { TypographyFields } from "../shared/TypographyFields";
import { useAtomValue } from "jotai";
import { emailFormattingEnabledAtom } from "../../TemplateEditor/store";
import { useInheritedTypography } from "../../TemplateEditor/hooks/useInheritedTypography";
import { tierForTextBlock } from "@/lib/constants/email-editor-tiptap-styles";
import type { ElementalIfCondition } from "@/types/conditions.types";

interface TextBlockFormProps {
  element?: ProseMirrorNode;
  editor: Editor | null;
  hideCloseButton?: boolean;
}

export const TextBlockForm = ({ element, editor, hideCloseButton = false }: TextBlockFormProps) => {
  const form = useForm<z.input<typeof textBlockSchema>, unknown, z.output<typeof textBlockSchema>>({
    resolver: zodResolver(textBlockSchema),
    defaultValues: {
      ...defaultTextBlockProps,
      ...(element?.attrs as z.infer<typeof textBlockSchema>),
    },
  });

  const { updateNodeAttributes } = useNodeAttributes({
    editor,
    element,
    form,
    nodeType: element?.type.name || "paragraph",
  });

  const emailFormattingEnabled = useAtomValue(emailFormattingEnabledAtom);

  const fontSize = form.watch("fontSize");
  const lineHeight = form.watch("lineHeight");

  // Headings keep their preset size, so the tier decides how much of the
  // document base reaches this block — see resolveInheritedTypography.
  const inherited = useInheritedTypography({
    tier: tierForTextBlock(
      element?.type.name ?? "paragraph",
      element?.attrs?.level as number | undefined
    ),
  });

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
      <FormHeader type="text" hideCloseButton={hideCloseButton} />
      <form
        data-sidebar-form
        onChange={() => {
          updateNodeAttributes(form.getValues());
        }}
      >
        {emailFormattingEnabled && (
          <>
            <TypographyFields
              fontSize={fontSize ?? null}
              lineHeight={lineHeight ?? null}
              inheritedFontSize={inherited.fontSize}
              inheritedLineHeight={inherited.lineHeight}
              onFontSizeChange={(value) => commitTypography({ fontSize: value })}
              onLineHeightChange={(value) => commitTypography({ lineHeight: value })}
            />
            <Divider className="courier-mb-4" />
          </>
        )}
        <SettingsSectionTitle>
          <span>Frame</span>
          <Tooltip
            title="The spacing inside this block and the color behind it. This only affects this block — the Frame in Email styles spaces the whole email body."
            tippyOptions={{ maxWidth: 260 }}
          >
            <Info className="courier-ml-1 courier-h-3 courier-w-3 courier-text-muted-foreground courier-cursor-help" />
          </Tooltip>
        </SettingsSectionTitle>
        <div className="courier-flex courier-flex-col courier-gap-2 courier-mb-4">
          <SettingsRow label="Padding">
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
          <SettingsRow label="Background">
            <FormField
              control={form.control}
              name="backgroundColor"
              render={({ field }) => (
                <FormItem className="courier-flex-1 courier-min-w-0">
                  <FormControl>
                    <InputColor
                      {...field}
                      defaultValue={defaultTextBlockProps.backgroundColor}
                      onChange={(value) => {
                        field.onChange(value);
                        updateNodeAttributes({
                          ...form.getValues(),
                          [field.name]: value,
                        });
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </SettingsRow>
        </div>
        <Divider className="courier-mb-4" />
        <SettingsSectionTitle>Border</SettingsSectionTitle>
        <div className="courier-flex courier-flex-col courier-gap-2 courier-mb-4">
          <SettingsRow label="Thickness">
            <FormField
              control={form.control}
              name="borderWidth"
              render={({ field }) => (
                <FormItem className="courier-flex-1 courier-min-w-0">
                  <FormControl>
                    <Input startAdornment={<BorderWidthIcon />} type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </SettingsRow>
          <SettingsRow label="Color">
            <FormField
              control={form.control}
              name="borderColor"
              render={({ field }) => (
                <FormItem className="courier-flex-1 courier-min-w-0">
                  <FormControl>
                    <InputColor
                      {...field}
                      defaultValue={defaultTextBlockProps.borderColor}
                      onChange={(value) => {
                        field.onChange(value);
                        updateNodeAttributes({
                          ...form.getValues(),
                          [field.name]: value,
                        });
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </SettingsRow>
        </div>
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
