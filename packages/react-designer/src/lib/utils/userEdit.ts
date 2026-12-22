/**
 * Dispatched on `document` once a user edit that finishes asynchronously (an
 * image upload, measured after its URL loads) has been written to the editor.
 * Hosts that only save content changes following a user action listen for it,
 * since that write can land long after the click or drop that started it.
 */
export const USER_EDIT_EVENT = "courier-designer:user-edit";

export const signalUserEdit = (): void => {
  if (typeof document === "undefined") return;
  document.dispatchEvent(new Event(USER_EDIT_EVENT));
};
