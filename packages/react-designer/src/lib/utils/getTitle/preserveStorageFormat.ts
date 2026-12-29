import type { ElementalContent, ElementalLocales, ElementalNode } from "@/types/elemental.types";
import { channelBlocks } from "../updateElemental";

/**
 * Extracts the existing meta element from a channel in the original content.
 * Used to preserve properties like `locales` when recreating meta elements.
 */
function getExistingMetaElement(
  originalContent: ElementalContent | null | undefined,
  channelName: string
): { title?: string; locales?: ElementalLocales<{ title?: string }> } | null {
  if (!originalContent?.elements) {
    return null;
  }

  const channelElement = originalContent.elements.find(
    (el) => el.type === "channel" && el.channel === channelName
  );

  if (!channelElement || channelElement.type !== "channel") {
    return null;
  }

  if ("elements" in channelElement && channelElement.elements) {
    const metaElement = channelElement.elements.find((el) => el.type === "meta");
    if (metaElement && metaElement.type === "meta") {
      return metaElement;
    }
  }

  return null;
}

/**
 * Returns the stored inbox body's locales. The canvas never carries them (see
 * getOrCreateInboxElement), so the save copies them from the stored body,
 * picked the way the canvas picks it: the first text, unless a legacy leading
 * h2 stands in for the title.
 */
function getExistingInboxBodyLocales(
  originalContent: ElementalContent | null | undefined
): ElementalLocales<object> | undefined {
  const channelElement = originalContent?.elements?.find(
    (el) => el.type === "channel" && el.channel === "inbox"
  );
  if (!channelElement || channelElement.type !== "channel" || !channelElement.elements) {
    return undefined;
  }

  const meta = channelElement.elements.find((el) => el.type === "meta");
  const hasTitle =
    Boolean(meta && "title" in meta && meta.title) ||
    Boolean(channelElement.raw && "title" in channelElement.raw && channelElement.raw.title);
  const texts = channelElement.elements.filter((el) => el.type === "text");
  const leading = texts[0];
  const leadingIsTitle =
    !hasTitle && Boolean(leading && "text_style" in leading && leading.text_style === "h2");

  const body = texts[leadingIsTitle ? 1 : 0];
  return body && "locales" in body ? body.locales : undefined;
}

/**
 * Helper to check if locales object has any entries
 */
function hasLocales<T extends object>(
  locales: ElementalLocales<T> | undefined
): locales is ElementalLocales<T> {
  return !!locales && Object.keys(locales).length > 0;
}

/**
 * Extract plain text from an ElementalNode, handling both simple format ({ content: "..." })
 * and rich format ({ elements: [{ type: "string", content: "..." }, ...] }).
 * The rich format is produced by convertTiptapToElemental for heading/paragraph nodes.
 */
/**
 * Formatting flags as the markdown In-app delivers them (backend markdown-mark helper:
 * trimmed, bold innermost, underline dropped).
 */
export function flagsToMarkdown(
  el: { bold?: boolean; italic?: boolean; strikethrough?: boolean },
  content: string
): string {
  if (!(el.bold || el.italic || el.strikethrough)) return content;
  const trimmed = content.trim();
  if (!trimmed) return content;
  let wrapped = trimmed;
  if (el.bold) wrapped = `**${wrapped}**`;
  if (el.italic) wrapped = `_${wrapped}_`;
  if (el.strikethrough) wrapped = `~~${wrapped}~~`;
  const start = content.indexOf(trimmed);
  return content.slice(0, start) + wrapped + content.slice(start + trimmed.length);
}

export function extractPlainTextFromNode(
  element: ElementalNode,
  { flagsAsMarkdown = false }: { flagsAsMarkdown?: boolean } = {}
): string {
  // Simple format: { type: "text", content: "hello" }
  if ("content" in element && typeof element.content === "string") {
    return element.content;
  }
  // Rich format: { type: "text", elements: [{ type: "string", content: "hello" }, ...] }
  if ("elements" in element && Array.isArray(element.elements)) {
    return element.elements
      .map((el: ElementalNode) => {
        if ("content" in el && typeof el.content === "string") {
          return flagsAsMarkdown && (el.type === "string" || el.type === "link")
            ? flagsToMarkdown(el, el.content)
            : el.content;
        }
        return "";
      })
      .join("");
  }
  return "";
}

/**
 * Cleans an Inbox element by removing styling properties from text and action elements.
 */
export function cleanInboxElements(elements: ElementalNode[]): ElementalNode[] {
  return elements.map((element: ElementalNode) => {
    if (element.type === "text" && "content" in element) {
      return {
        type: "text" as const,
        content: element.content,
        ...("locales" in element && element.locales && { locales: element.locales }),
      };
    }

    if (element.type === "action" && "content" in element && "href" in element) {
      return {
        type: "action" as const,
        content: element.content,
        href: element.href,
        ...(element.align && { align: element.align }),
        ...(element.background_color && { background_color: element.background_color }),
        ...(element.color && { color: element.color }),
        ...(element.style && { style: element.style }),
        ...(element.border && { border: element.border }),
        ...(element.locales && { locales: element.locales }),
      };
    }

    // For other elements, return as-is
    return element;
  });
}

/**
 * Cleans Push elements by removing styling properties from text elements.
 * Handles both simple format ({ content: "..." }) and rich format ({ elements: [...] }).
 */
export function cleanPushElements(elements: ElementalNode[]): ElementalNode[] {
  return elements.map((element: ElementalNode) => {
    if (element.type === "text") {
      if ("content" in element && typeof element.content === "string") {
        return {
          type: "text" as const,
          content: element.content,
          ...("locales" in element && element.locales && { locales: element.locales }),
        };
      }
      if ("elements" in element && Array.isArray(element.elements)) {
        const plainText = extractPlainTextFromNode(element);
        return {
          type: "text" as const,
          content: plainText || "\n",
          ...("locales" in element && element.locales && { locales: element.locales }),
        };
      }
    }

    // For other elements (like meta), return as-is
    return element;
  });
}

/**
 * Cleans SMS elements by removing styling properties from text elements.
 */
export function cleanSMSElements(elements: ElementalNode[]): ElementalNode[] {
  return elements.map((element: ElementalNode) => {
    if (element.type === "text" && "content" in element) {
      return {
        type: "text" as const,
        content: element.content,
        ...("locales" in element && element.locales && { locales: element.locales }),
      };
    }

    // For other elements, return as-is
    return element;
  });
}

/**
 * Cleans the template content by applying Inbox cleaning logic to the Inbox block being edited.
 */
export function cleanTemplateContent(content: ElementalContent): ElementalContent {
  return {
    ...content,
    elements: content.elements.map((element) => {
      if (
        element.type === "channel" &&
        element === channelBlocks(content, "inbox")[0] &&
        element.elements
      ) {
        return {
          ...element,
          elements: cleanInboxElements(element.elements),
        };
      }
      // Keep every other block as-is
      return element;
    }),
  };
}

/**
 * Determines how the subject/title was originally stored in a template
 * Returns "raw" if stored in channel.raw.subject/title, "meta" if stored in meta element
 */
export function getSubjectStorageFormat(
  content: ElementalContent | null | undefined,
  channelName: string
): "raw" | "meta" | "none" {
  if (!content?.elements) {
    return "none";
  }

  const channelElement = content.elements.find(
    (el) => el.type === "channel" && el.channel === channelName
  );

  if (!channelElement || channelElement.type !== "channel") {
    return "none";
  }

  // Check if raw properties exist with subject/title
  if ("raw" in channelElement && channelElement.raw) {
    if ("subject" in channelElement.raw && channelElement.raw.subject) {
      return "raw";
    }
    if ("title" in channelElement.raw && channelElement.raw.title) {
      return "raw";
    }
  }

  // Check if meta element exists with title
  if ("elements" in channelElement && channelElement.elements) {
    const metaElement = channelElement.elements.find((el) => el.type === "meta");
    if (metaElement && "title" in metaElement && metaElement.title) {
      return "meta";
    }
  }

  return "none";
}

/**
 * Creates the appropriate subject/title storage structure based on the detected format.
 * For Push, SMS, and Inbox channels, uses elements array.
 */
export function createTitleUpdate(
  originalContent: ElementalContent | null | undefined,
  channelName: string,
  newTitle: string,
  elementalNodes: ElementalNode[]
): {
  elements: ElementalNode[];
  raw?: { subject?: string; title?: string; text?: string };
} {
  const storageFormat = getSubjectStorageFormat(originalContent, channelName);

  // Handle Push channel: use meta.title + remaining elements (like Inbox)
  if (channelName === "push") {
    const titleFromMeta = elementalNodes.find((el) => el.type === "meta" && "title" in el);
    const actualTitle = titleFromMeta && "title" in titleFromMeta ? titleFromMeta.title : newTitle;
    const remainingElements = elementalNodes.filter((el) => el.type !== "meta");

    // Clean remaining elements using the reusable function
    const cleanedElements = cleanPushElements(remainingElements);

    // Preserve locales from original meta element
    const existingMeta = getExistingMetaElement(originalContent, channelName);

    // Push always uses meta storage (like Inbox)
    const elementsWithMeta = [
      {
        type: "meta" as const,
        title: actualTitle as string,
        ...(hasLocales(existingMeta?.locales) && { locales: existingMeta.locales }),
      },
      ...cleanedElements,
    ];

    return {
      elements: elementsWithMeta,
    };
  }

  // Handle SMS channel: use elements array
  if (channelName === "sms") {
    // SMS channels now use elements array
    return {
      elements:
        elementalNodes.length > 0 ? elementalNodes : [{ type: "text" as const, content: "\n" }],
    };
  }

  // Handle Inbox channel: use meta.title + exactly 1 body text + action buttons
  // Inbox structure is fixed: 1 Header (stored as meta.title), 1 Body paragraph, optional action buttons
  if (channelName === "inbox") {
    // Inbox has a fixed structure, so use positional logic:
    // First text element = header (title), Second text element = body
    const textElements = elementalNodes.filter((el) => el.type === "text");
    const actionElements = elementalNodes.filter((el) => el.type === "action");

    // Extract title from first text element (header), even if empty
    // Handle both simple format ({ content: "..." }) and rich format ({ elements: [...] })
    const headerElement = textElements[0];
    const actualTitle = headerElement ? extractPlainTextFromNode(headerElement).trim() || "" : "";

    // Second text element is the body
    // Handle both simple format ({ content: "..." }) and rich format ({ elements: [...] })
    const bodyElement = textElements[1];
    const bodyContent = bodyElement ? extractPlainTextFromNode(bodyElement) : "\n";
    const bodyLocales = getExistingInboxBodyLocales(originalContent);
    const cleanedBodyElement = {
      type: "text" as const,
      content: bodyContent || "\n",
      ...(hasLocales(bodyLocales) && { locales: bodyLocales }),
    };

    // Clean action elements
    const cleanedActionElements = cleanInboxElements(actionElements);

    // Preserve locales from original meta element
    const existingMeta = getExistingMetaElement(originalContent, channelName);

    // Inbox always uses meta storage with exactly 1 body text element
    const elementsWithMeta = [
      {
        type: "meta" as const,
        title: actualTitle,
        ...(hasLocales(existingMeta?.locales) && { locales: existingMeta.locales }),
      },
      cleanedBodyElement,
      ...cleanedActionElements,
    ];

    // Deliberately no `raw.title`. The backend's getTitle() checks channel `raw` BEFORE
    // recursing into `elements`, and `raw` is never run through handlebars — so a
    // raw.title shadows the working meta.title and ships the literal "{{data.x}}" to
    // the inbox. meta.title is the interpolated path; it is the only one we write.
    return {
      elements: elementsWithMeta,
    };
  }

  // For Email channel, use existing logic
  if (storageFormat === "raw") {
    // Use raw storage - don't add meta element
    const rawUpdate: { subject?: string; title?: string } = {};

    if (channelName === "email") {
      rawUpdate.subject = newTitle;
    } else {
      rawUpdate.title = newTitle;
    }

    return {
      elements: elementalNodes, // No meta element added
      raw: rawUpdate,
    };
  } else {
    // Use meta storage (default/fallback)
    // Preserve locales from original meta element
    const existingMeta = getExistingMetaElement(originalContent, channelName);

    const elementsWithMeta = [
      {
        type: "meta" as const,
        title: newTitle,
        ...(hasLocales(existingMeta?.locales) && { locales: existingMeta.locales }),
      },
      ...elementalNodes,
    ];

    return {
      elements: elementsWithMeta,
    };
  }
}

/**
 * Helper to extract the current title from a channel element regardless of storage format
 */
export function extractCurrentTitle(
  channelElement: ElementalNode | undefined,
  channelName: string
): string {
  if (!channelElement || channelElement.type !== "channel") {
    return "";
  }

  // Check raw properties first (highest priority)
  if ("raw" in channelElement && channelElement.raw) {
    if (channelName === "email" && "subject" in channelElement.raw && channelElement.raw.subject) {
      return channelElement.raw.subject as string;
    }
    if ("title" in channelElement.raw && channelElement.raw.title) {
      return channelElement.raw.title as string;
    }
  }

  // Check meta element
  if ("elements" in channelElement && channelElement.elements) {
    const metaElement = channelElement.elements.find((el) => el.type === "meta");
    if (metaElement && "title" in metaElement && typeof metaElement.title === "string") {
      return metaElement.title;
    }

    // For email channels, don't auto-extract title from content elements
    // The subject should be managed separately from the email body content
    if (channelName === "email") {
      return "";
    }

    // Fallback: Check first text element (useful for Push/Inbox)
    let firstTextContent = "";
    let firstHeadingContent = "";

    for (const element of channelElement.elements) {
      if (element.type === "text" && "content" in element && element.content) {
        const content = element.content.trim();
        if (content && content !== "\n") {
          // Prefer heading-styled text as title
          if (
            "text_style" in element &&
            (element.text_style === "h1" || element.text_style === "h2")
          ) {
            if (!firstHeadingContent) {
              firstHeadingContent = content;
            }
          } else if (!firstTextContent) {
            firstTextContent = content;
          }
        }
      }
    }

    // Return first heading, then first text content
    const fallbackTitle = firstHeadingContent || firstTextContent;
    if (fallbackTitle) {
      return fallbackTitle;
    }
  }

  return "";
}
