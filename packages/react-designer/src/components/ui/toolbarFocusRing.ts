/**
 * A visible ring for keyboard focus only (WCAG 2.4.7). The base button turns
 * its outline off, so without this a focused control looks like any other.
 * Shared by the text menu's own triggers, which are not Toolbar.Button. Kept
 * in its own module so they can import it without importing the toolbar.
 */
export const TOOLBAR_FOCUS_RING =
  "focus-visible:courier-ring-2 focus-visible:courier-ring-ring focus-visible:courier-ring-offset-1";
