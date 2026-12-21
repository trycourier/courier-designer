import { useAtomValue } from "jotai";
import { blockPresetsAtom } from "@/components/TemplateEditor/store";

interface DropIndicatorPlaceholderProps {
  type?: string | null;
  /** Drawn beside a block in a row (MS Teams buttons) instead of above or below it. */
  inline?: "before" | "after";
  /** Text of the block being moved; an inline ghost shows it instead of the type name. */
  label?: string | null;
  /** The drag moved on: the slot collapses before it is removed. */
  closing?: boolean;
}

export const RELEASE_LABEL = "Release here";

/**
 * Built-in block type labels
 */
const BLOCK_LABELS: Record<string, string> = {
  text: "Text",
  heading: "Heading",
  spacer: "Spacer",
  divider: "Divider",
  button: "Button",
  image: "Image",
  list: "List",
  customCode: "HTML",
  jsonnet: "Jsonnet",
  column: "Column layout",
  blockquote: "Blockquote",
};

/**
 * Check if a type string is a preset reference (format: "blockType:presetKey")
 */
const isPresetType = (type: string): boolean => {
  return type.includes(":");
};

/**
 * Parse a preset type string into its components
 */
const parsePresetType = (type: string): { blockType: string; presetKey: string } | null => {
  const parts = type.split(":");
  if (parts.length === 2) {
    return { blockType: parts[0], presetKey: parts[1] };
  }
  return null;
};

export const DropIndicatorPlaceholder: React.FC<DropIndicatorPlaceholderProps> = ({
  type,
  inline,
  label,
  closing,
}) => {
  const presets = useAtomValue(blockPresetsAtom);

  const getPlaceholderLabel = (type?: string | null): string => {
    if (!type) return "Drop here";

    // Check if it's a preset reference (format: "blockType:presetKey")
    if (isPresetType(type)) {
      const parsed = parsePresetType(type);
      if (parsed) {
        // Find the preset and use its label
        const preset = presets.find(
          (p) => p.type === parsed.blockType && p.key === parsed.presetKey
        );
        if (preset) {
          return preset.label;
        }
      }
      // Fallback: if preset not found, try to use the block type label
      const blockType = type.split(":")[0];
      return BLOCK_LABELS[blockType] || "Drop here";
    }

    // Built-in block type
    return BLOCK_LABELS[type] || "Drop here";
  };

  // The moved block's name stays readable for assistive tech; the slot itself says where.
  const name = label || getPlaceholderLabel(type);

  if (inline) {
    // Sized like the button it stands for by the channel's `.courier-inline-drop-ghost` rule.
    return (
      <div
        className="courier-inline-drop-ghost courier-pointer-events-none"
        data-inline={inline}
        data-closing={closing || undefined}
        aria-hidden={closing || undefined}
        aria-label={name}
      >
        {RELEASE_LABEL}
      </div>
    );
  }

  // The outer grid opens and closes the slot's height (styles.css); the inner one clips it,
  // vertically only, since the slot reaches past the block's sides to the block frames.
  return (
    <div
      className="courier-drop-slot-motion courier-pointer-events-none"
      data-closing={closing || undefined}
      aria-hidden={closing || undefined}
    >
      <div className="courier-flex courier-w-full courier-min-h-0 courier-overflow-x-visible courier-overflow-y-clip">
        {/* `courier-ml-10` matches the handle row's `courier-pl-10`, which this is a
          sibling of rather than inside — so without it the indicator sits 40px
          left of the block content it is supposed to line up between. The email
          canvas zeroes both for top-level blocks (see the drag-gutter block in
          `styles.css`), where the handle lives in a real gutter instead.
          `pointer-events-none` above is load-bearing during a drag: hit testing
          falls through to the wrapper, so the drop target is not lost when the
          pointer crosses the indicator. */}
        <div
          className="courier-drop-slot courier-my-1 courier-ml-10 courier-drag-indicator"
          aria-label={name}
        >
          {RELEASE_LABEL}
        </div>
      </div>
    </div>
  );
};
