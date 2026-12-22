import type {
  ElementalChannelNode,
  ElementalContent,
  ElementalNode,
} from "../../../types/elemental.types";

// New interfaces for updateElemental options
interface ElementalChannelSpecificProps {
  channel?: string;
  [key: string]: unknown; // Allow other specific channel attributes
}

export interface UpdateElementalOptions {
  elements?: ElementalNode[]; // The content elements (optional for channels like Push that use raw)
  channel?: string | ElementalChannelSpecificProps;
}

/** Every top-level block for a channel. The editors show and change only the first. */
export function channelBlocks(
  content: ElementalContent | null | undefined,
  channel: string
): ElementalChannelNode[] {
  return (content?.elements ?? []).filter(
    (el): el is ElementalChannelNode => el.type === "channel" && el.channel === channel
  );
}

// Utility function to update an ElementalContent document
export function updateElemental(
  doc: ElementalContent | null | undefined,
  updates: UpdateElementalOptions
): ElementalContent {
  const currentDoc = doc || { version: "2022-01-01", elements: [] };

  // Start with the original document structure to preserve all properties
  const resultDoc: ElementalContent = {
    ...currentDoc,
    elements: [], // Initialize with an empty array, to be populated
  };

  // Determine targetChannelName based on updates.channel type
  let targetChannelName: string | undefined;
  if (typeof updates.channel === "string") {
    targetChannelName = updates.channel;
  } else if (updates.channel && typeof updates.channel.channel === "string") {
    targetChannelName = updates.channel.channel;
  } else if (updates.channel) {
    // Case: updates.channel is an object but doesn't have a .channel string property
    // targetChannelName remains undefined, meaning "update first channel found / create default"
    // but apply attributes from this object.
  }

  let channelHandled = false; // Flag to track if the target/first channel was updated or added

  if (currentDoc.elements && Array.isArray(currentDoc.elements)) {
    currentDoc.elements.forEach((existingElement) => {
      // Filter out meta entries from top-level elements - meta is only allowed within channels
      if (existingElement.type === "meta") {
        return; // Skip this element, don't push it to resultDoc.elements
      }

      if (existingElement.type === "channel") {
        const existingChannel = existingElement as ElementalNode & {
          elements?: ElementalNode[];
          channel?: string;
          [key: string]: unknown;
        };

        let shouldUpdateThisChannel = false;
        // Only the first block is on the canvas; later ones for the same channel stay as stored.
        if (!channelHandled) {
          shouldUpdateThisChannel =
            !targetChannelName || existingChannel.channel === targetChannelName;
        }

        if (shouldUpdateThisChannel) {
          const updatedChannelAttributes: { [key: string]: unknown } = {};
          // Only iterate if updates.channel is an object
          if (updates.channel && typeof updates.channel === "object") {
            for (const key in updates.channel) {
              if (
                key !== "type" &&
                key !== "elements" &&
                key !== "channel" && // Do not take channel name from here for attribute updates
                Object.prototype.hasOwnProperty.call(updates.channel, key)
              ) {
                updatedChannelAttributes[key] = (updates.channel as ElementalChannelSpecificProps)[
                  key
                ];
              }
            }
          }

          const updatedChannel: ElementalNode = {
            type: "channel",
            channel: existingChannel.channel!,
            ...Object.fromEntries(
              Object.entries(existingChannel).filter(
                ([key]) => !["type", "channel", "elements"].includes(key)
              )
            ),
            ...updatedChannelAttributes,
          };

          // An attribute explicitly set to `undefined` means "remove this from the channel",
          // not "leave the carried-over value alone". Without this, a channel attribute can
          // never be unset once written — the spread above always resurrects it from
          // `existingChannel`. Inbox relies on this to shed a stale `raw.title`.
          for (const key of Object.keys(updatedChannelAttributes)) {
            if (updatedChannelAttributes[key] === undefined) {
              delete (updatedChannel as unknown as Record<string, unknown>)[key];
            }
          }

          // Only add elements if they are provided in the update
          if (updates.elements !== undefined) {
            const newSubElements: ElementalNode[] = [];

            // Handle meta - ensure only one meta entry exists
            // First, extract any meta entries from updates.elements
            const metaFromElements = updates.elements.find((el) => el.type === "meta");

            if (metaFromElements) {
              // If meta is found in updates.elements, use the first one
              newSubElements.push(metaFromElements);
            } else {
              // If no new meta provided, keep existing meta from the channel
              const existingMetaNode = existingChannel.elements?.find((el) => el.type === "meta");
              if (existingMetaNode) {
                newSubElements.push(existingMetaNode);
              }
            }

            // Filter out meta entries from updates.elements since meta should only be added once above
            const filteredUpdateElements = updates.elements.filter((el) => el.type !== "meta");
            newSubElements.push(...filteredUpdateElements);

            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (updatedChannel as any).elements = newSubElements;
          }
          resultDoc.elements.push(updatedChannel);
          channelHandled = true;
        } else {
          // Channel not being updated, keep original without spreading
          resultDoc.elements.push(existingElement);
        }
      } else {
        // Non-channel element, keep original without spreading
        resultDoc.elements.push(existingElement);
      }
    });
  }

  if (
    (targetChannelName && !channelHandled) ||
    (!currentDoc.elements?.some((el) => el.type === "channel") && !channelHandled)
  ) {
    // Determine the name for the new channel
    let newChannelName: string;
    if (targetChannelName) {
      newChannelName = targetChannelName;
    } else if (updates.channel && typeof updates.channel === "object" && updates.channel.channel) {
      newChannelName = updates.channel.channel;
    } else {
      newChannelName = "email"; // Default if no name could be derived
    }

    const baseChannelAttrs: { [key: string]: unknown } = {};
    // Only iterate if updates.channel is an object
    if (updates.channel && typeof updates.channel === "object") {
      for (const key in updates.channel) {
        if (
          key !== "type" &&
          key !== "elements" &&
          key !== "channel" && // Do not take channel name from here for attributes
          Object.prototype.hasOwnProperty.call(updates.channel, key)
        ) {
          baseChannelAttrs[key] = (updates.channel as ElementalChannelSpecificProps)[key];
        }
      }
    }

    const newChannelNode: ElementalNode = {
      type: "channel",
      channel: newChannelName,
      ...baseChannelAttrs,
    };

    // Only add elements if they are provided in the update
    if (updates.elements !== undefined) {
      const newChannelElements: ElementalNode[] = [];

      // Handle meta - ensure only one meta entry exists
      // First, extract any meta entries from updates.elements
      const metaFromElements = updates.elements.find((el) => el.type === "meta");

      if (metaFromElements) {
        // If meta is found in updates.elements, use the first one
        newChannelElements.push(metaFromElements);
      }

      // Filter out meta entries from updates.elements since meta should only be added once above
      const filteredUpdateElements = updates.elements.filter((el) => el.type !== "meta");
      newChannelElements.push(...filteredUpdateElements);

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (newChannelNode as any).elements = newChannelElements;
    }
    resultDoc.elements.push(newChannelNode);
  }

  return resultDoc;
}

/** Equal as JSON, in any key order: stored content and the editor's output list keys differently. */
export function isSameContent(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (!a || !b || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    return (
      Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((value, i) => isSameContent(value, b[i]))
    );
  }
  const defined = (value: object) => Object.entries(value).filter(([, v]) => v !== undefined);
  const left = defined(a);
  const right = Object.fromEntries(defined(b));
  return (
    left.length === Object.keys(right).length &&
    left.every(([key, value]) => key in right && isSameContent(value, right[key]))
  );
}
