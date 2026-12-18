import { cn } from "@/lib";
import Tippy from "@tippyjs/react";
import React, { useEffect, useRef, useState } from "react";
import { HandlebarsExpressionIcon } from "@/components/extensions/HandlebarsExpression/HandlebarsExpressionIcon";
import { VariableIcon } from "@/components/extensions/Variable/VariableIcon";

export interface VariableAutocompleteProps {
  /** List of suggestions to show */
  items: string[];
  /**
   * Marks which items are helpers rather than variable paths. Helpers are listed
   * under their own heading — with 60-odd of them, mixing the two would bury the
   * handful of variables an author actually wants most of the time.
   */
  isHelper?: (item: string) => boolean;
  /** Secondary label for an item, e.g. a helper's parameter list. */
  hintFor?: (item: string) => string | undefined;
  /** Called when an item is selected */
  onSelect: (item: string) => void;
  /** Currently selected index */
  selectedIndex: number;
  /** Reference element to position the dropdown near */
  anchorRef: React.RefObject<HTMLElement>;
  /** The text being typed; its first match in each row is highlighted. */
  highlight?: string;
}

/** The row text with the typed part marked, as the filter matched it (case-insensitive). */
export function highlightMatch(text: string, query?: string): React.ReactNode {
  if (!query) return text;
  const start = text.toLowerCase().indexOf(query.toLowerCase());
  if (start === -1) return text;
  const end = start + query.length;
  return (
    <>
      {text.slice(0, start)}
      <mark className="courier-bg-purple-500/[0.48] courier-text-inherit">
        {text.slice(start, end)}
      </mark>
      {text.slice(end)}
    </>
  );
}

/**
 * Autocomplete dropdown for variable suggestions.
 * Shows a list of available variables that can be selected.
 */
export const VariableAutocomplete: React.FC<VariableAutocompleteProps> = ({
  items,
  onSelect,
  selectedIndex,
  anchorRef,
  isHelper,
  hintFor,
  highlight,
}) => {
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedItemRef = useRef<HTMLButtonElement>(null);
  // The full text of a row cut short by the width cap; rows that fit get no tooltip.
  const [clipped, setClipped] = useState<{ row: HTMLElement; text: string } | null>(null);

  // Scroll selected item into view
  useEffect(() => {
    // Optional-called: not every environment the editor renders in implements
    // scrollIntoView (jsdom does not), and failing to scroll must not take the
    // dropdown down with it.
    selectedItemRef.current?.scrollIntoView?.({ block: "nearest" });
  }, [selectedIndex]);

  // Position the dropdown below the anchor element
  useEffect(() => {
    if (!dropdownRef.current || !anchorRef.current) return;

    const anchor = anchorRef.current;
    const dropdown = dropdownRef.current;
    const anchorRect = anchor.getBoundingClientRect();

    // Position below the anchor
    dropdown.style.position = "fixed";
    dropdown.style.left = `${anchorRect.left}px`;
    dropdown.style.top = `${anchorRect.bottom + 4}px`;
  }, [anchorRef, items]);

  if (items.length === 0) {
    return null;
  }

  // Group headings only earn their place when both groups are listed.
  const hasHelpers = items.some((item) => isHelper?.(item));
  const hasVariables = items.some((item) => !isHelper?.(item));
  const showHeadings = hasHelpers && hasVariables;

  return (
    <div
      ref={dropdownRef}
      className="courier-flex courier-flex-col courier-gap-0.5 courier-bg-popover courier-text-popover-foreground courier-rounded-[14px] courier-shadow-lg courier-border courier-border-border courier-p-1 courier-max-h-60 courier-overflow-y-auto courier-z-[9999]"
      style={{ position: "fixed", width: "240px" }}
      data-testid="variable-autocomplete"
      onMouseLeave={() => setClipped(null)}
    >
      {items.map((item, index) => {
        const helper = isHelper?.(item) ?? false;
        const startsHelpers = helper && !(isHelper?.(items[index - 1]) ?? false);
        const hint = hintFor?.(item);
        return (
          <React.Fragment key={item}>
            {showHeadings && index === 0 && !helper && (
              <div className="courier-autocomplete-heading">Variables</div>
            )}
            {showHeadings && startsHelpers && (
              <div className="courier-autocomplete-heading">Helpers</div>
            )}
            <button
              ref={index === selectedIndex ? selectedItemRef : undefined}
              className={cn(
                "courier-flex courier-w-full courier-shrink-0 courier-items-center courier-gap-2 courier-rounded-[10px] courier-py-1.5 courier-pl-1.5 courier-pr-2.5 courier-text-left courier-text-sm courier-font-medium courier-leading-5 courier-text-popover-foreground hover:courier-bg-secondary focus:courier-bg-secondary focus:courier-outline-none",
                index === selectedIndex && "courier-bg-secondary"
              )}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelect(item);
              }}
              onMouseDown={(e) => {
                // Prevent blur on the editable span
                e.preventDefault();
              }}
              onMouseEnter={(e) => {
                const row = e.currentTarget;
                const cut = Array.from(row.querySelectorAll("[data-row-text]")).some(
                  (line) => line.scrollWidth > line.clientWidth
                );
                setClipped(cut ? { row, text: hint ? `${item} ${hint}` : item } : null);
              }}
            >
              <span className="courier-flex courier-size-5 courier-shrink-0 courier-items-center courier-justify-center courier-text-muted-foreground [&_svg]:courier-size-4">
                {helper ? <HandlebarsExpressionIcon /> : <VariableIcon />}
              </span>
              <span className="courier-flex courier-min-w-0 courier-flex-1 courier-flex-col">
                <span data-row-text className="courier-block courier-truncate">
                  {highlightMatch(item, highlight)}
                </span>
                {hint && (
                  <span
                    data-row-text
                    className="courier-block courier-truncate courier-text-xs courier-font-normal courier-text-muted-foreground"
                  >
                    {hint}
                  </span>
                )}
              </span>
            </button>
          </React.Fragment>
        );
      })}
      {clipped && (
        <Tippy
          visible
          reference={clipped.row}
          placement="right"
          offset={[0, 8]}
          zIndex={10000}
          appendTo={() => dropdownRef.current?.parentElement ?? document.body}
          render={() => (
            <span className="courier-block courier-max-w-80 courier-break-all courier-px-2.5 courier-py-1 courier-bg-popover courier-text-popover-foreground courier-text-xs courier-font-medium courier-border courier-border-border courier-rounded-lg courier-shadow-sm">
              {clipped.text}
            </span>
          )}
        />
      )}
    </div>
  );
};
