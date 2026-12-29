import { TemplateProvider, TemplateEditor } from "@trycourier/react-designer";

/**
 * AutofocusTestApp - E2E test page for the `autofocus` prop.
 *
 * A host form field sits above the editor and takes focus on load, the way a
 * compose page's recipient field would. `?autofocus=false` mounts the editor
 * with `autofocus={false}`; without it the editor uses its default.
 * `?hostfocus=false` leaves focus on the page body instead. A second host field
 * sits after the editor, to check that Tab can get past it.
 */
function AutofocusTestApp() {
  const params = new URLSearchParams(window.location.search);
  const autofocusParam = params.get("autofocus");
  const autofocus = autofocusParam === null ? undefined : autofocusParam !== "false";

  const hostFocus = params.get("hostfocus") !== "false";

  return (
    <div style={{ minWidth: "800px", width: "70%", height: "90%", margin: "0 auto" }}>
      <label>
        Recipient
        <input data-testid="host-recipient" autoFocus={hostFocus} />
      </label>
      <TemplateProvider
        templateId="ZB0TXK16W55V1TRQHQCXJTADQTMW"
        tenantId="aa45b945-69de-42c5-8324-317a2c09c80b"
        token={import.meta.env.VITE_JWT_TOKEN || "test-token"}
        apiUrl={import.meta.env.VITE_API_URL || "https://api.courier.com/client/q"}
      >
        <TemplateEditor
          autofocus={autofocus}
          routing={{ method: "single", channels: ["email", "sms"] }}
        />
      </TemplateProvider>
      <label>
        Notes
        <input data-testid="host-notes" />
      </label>
    </div>
  );
}

export default AutofocusTestApp;
