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
  BorderRadiusIcon,
  BorderWidthIcon,
  PaddingHorizontalIcon,
  PaddingVerticalIcon,
} from "@/components/ui-kit/Icon";
import { zodResolver } from "@hookform/resolvers/zod";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import type { Editor } from "@tiptap/react";
import { useForm } from "react-hook-form";
import type { z } from "zod";
import { useNodeAttributes } from "../../hooks";
import { SettingsRow, SettingsSectionTitle } from "../../ui/SettingsRow";
import { FormHeader } from "../../ui/FormHeader";
import { columnCellSchema, defaultColumnCellProps } from "./ColumnCell.types";

interface ColumnCellFormProps {
  element?: ProseMirrorNode;
  editor: Editor | null;
  hideCloseButton?: boolean;
}

export const ColumnCellForm = ({
  element,
  editor,
  hideCloseButton = false,
}: ColumnCellFormProps) => {
  const form = useForm<
    z.input<typeof columnCellSchema>,
    unknown,
    z.output<typeof columnCellSchema>
  >({
    resolver: zodResolver(columnCellSchema),
    defaultValues: {
      ...defaultColumnCellProps,
      ...(element?.attrs as z.infer<typeof columnCellSchema>),
    },
  });

  const { updateNodeAttributes } = useNodeAttributes({
    editor,
    element,
    form,
    nodeType: "columnCell",
  });

  if (!element) {
    return null;
  }

  return (
    <Form {...form}>
      <FormHeader type="column" label="Column layout" hideCloseButton={hideCloseButton} />
      <form
        onChange={() => {
          updateNodeAttributes(form.getValues());
        }}
      >
        <SettingsSectionTitle>Frame</SettingsSectionTitle>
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
        <SettingsRow label="Background" className="courier-mb-2">
          <FormField
            control={form.control}
            name="backgroundColor"
            render={({ field }) => (
              <FormItem className="courier-flex-1 courier-min-w-0">
                <FormControl>
                  <InputColor
                    {...field}
                    defaultValue={defaultColumnCellProps.backgroundColor}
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

        <Divider className="courier-mt-2 courier-mb-4" />
        <SettingsSectionTitle>Border</SettingsSectionTitle>
        <SettingsRow label="Thickness" className="courier-mb-2">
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
          <FormField
            control={form.control}
            name="borderRadius"
            render={({ field }) => (
              <FormItem className="courier-flex-1 courier-min-w-0">
                <FormControl>
                  <Input startAdornment={<BorderRadiusIcon />} type="number" min={0} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </SettingsRow>
        <SettingsRow label="Color" className="courier-mb-2">
          <FormField
            control={form.control}
            name="borderColor"
            render={({ field }) => (
              <FormItem className="courier-flex-1 courier-min-w-0">
                <FormControl>
                  <InputColor
                    {...field}
                    defaultValue={defaultColumnCellProps.borderColor}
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
      </form>
    </Form>
  );
};
