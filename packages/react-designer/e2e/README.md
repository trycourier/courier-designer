# E2E Tests for Template Loading

This directory contains comprehensive end-to-end tests for the template loading scenarios in the Courier Designer.

## Test Files

### Core Template Loading Tests

1. **`template-loading-scenarios.spec.ts`** - Main test file covering the three requested scenarios:

   - Scenario 1: Initial TemplateEditor/TemplateProvider loading
   - Scenario 2: Load a template from a server
   - Scenario 3: Receive template data and restore the state in the editor
   - Bonus: Error handling and performance tests

2. **`template-loading.spec.ts`** - Comprehensive template loading tests with various edge cases

3. **`template-provider-integration.spec.ts`** - Integration tests between TemplateProvider and TemplateEditor

### Test Utilities

4. **`template-test-utils.ts`** - Shared utilities and mock data for template loading tests

5. **`00-sanity-check.spec.ts`** - Runs first and checks the test infrastructure (mocked API, dev server, an editor renders). Use it to troubleshoot page loading issues

## Prerequisites

### Environment Variables

The tests run against the `apps/editor-dev` app and mock the API responses, so no real credentials are needed. From the repository root, use the same dummy settings as the CI e2e job:

```bash
cp apps/editor-dev/.env.test apps/editor-dev/.env
```

That sets:

```bash
VITE_API_URL="https://api.courier.com/client/q"
VITE_TEMPLATE_ID="test-template"
VITE_TENANT_ID="test-tenant"
VITE_JWT_TOKEN="test-token"
```

To point the dev app at a real workspace instead, start from `apps/editor-dev/.env.example` and fill in a designer JWT, tenant ID and template ID. The API URL defaults to `https://api.courier.com/client/q`.

## Running the Tests

### Setup

1. **Install dependencies:**

   ```bash
   cd packages/react-designer
   pnpm install
   ```

2. **Install Playwright browsers:**

   ```bash
   pnpm exec playwright install chromium
   ```

3. **Set up environment variables** (see above)

Playwright starts the `apps/editor-dev` dev server on http://localhost:5173 itself (`webServer` in `playwright.config.ts`) and reuses one that is already running.

### Running Tests

```bash
cd packages/react-designer

# Run all template loading tests
pnpm test:e2e template-loading-scenarios.spec.ts

# Run specific test scenarios
pnpm test:e2e template-loading-scenarios.spec.ts --grep "Scenario 1"

# Run all e2e tests
pnpm test:e2e

# Run with UI mode for debugging
pnpm exec playwright test --ui

# Generate test report
pnpm exec playwright show-report
```

### Debug Mode

If tests are failing, run the sanity check first. It logs the API calls it sees and whether an editor rendered:

```bash
pnpm test:e2e 00-sanity-check.spec.ts --reporter=list
```

## Test Architecture

### Mock Server Responses

The tests use Playwright's route interception to mock GraphQL responses:

```typescript
await mockTemplateResponse(page, mockTemplateDataSamples.fullTemplate, {
  delay: 800,
  requireAuth: true,
});
```

### Template Data Structure

Tests use realistic template data that mirrors the actual GraphQL schema:

```typescript
const templateData = {
  data: {
    tenant: {
      tenantId: "test-tenant",
      notification: {
        notificationId: "test-template",
        data: {
          content: {
            version: "2022-01-01",
            elements: [
              {
                type: "channel",
                channel: "email",
                elements: [
                  /* email content */
                ],
              },
            ],
          },
        },
      },
    },
  },
};
```

### Key Test Patterns

1. **Loading State Testing:**

   ```typescript
   await waitForTemplateLoad(page);
   ```

2. **Channel Switching:**

   ```typescript
   const emailButton = page.locator("button").filter({ hasText: /email/i });
   await emailButton.click();
   ```

3. **Content Verification:**
   ```typescript
   const editor = page.locator(".tiptap.ProseMirror").first();
   await expect(editor).toBeVisible();
   await expect(editor).toHaveAttribute("contenteditable", "true");
   ```

## Troubleshooting

### Common Issues

1. **"Timeout waiting for .tiptap.ProseMirror"**

   - Check that environment variables are set
   - Verify the dev server is running on port 5173
   - Run `00-sanity-check.spec.ts` to see whether an editor renders at all

2. **"Server error 401"**

   - Check that VITE_JWT_TOKEN is set (any value works with mocked tests; a real run needs a valid designer JWT)

3. **"No template content appears"**
   - Check VITE_TENANT_ID and VITE_TEMPLATE_ID values
   - Verify the mock data matches expected structure

### Debug Commands

```bash
# Check server status
curl -I http://localhost:5173

# Check environment variables
cd apps/editor-dev && printenv | grep VITE

# Run the sanity check
pnpm test:e2e 00-sanity-check.spec.ts --reporter=list

# View test traces
pnpm exec playwright show-trace test-results/[test-name]/trace.zip
```

## Test Coverage

The template loading tests cover:

- ✅ Initial component loading and initialization
- ✅ Server communication and data fetching
- ✅ Template data parsing and state restoration
- ✅ Multi-channel content management
- ✅ Template switching and state transitions
- ✅ Error handling and recovery
- ✅ Performance under rapid operations
- ✅ Authentication and API configuration
- ✅ Brand data integration

## Writing New Tests

When adding new template loading tests:

1. Use the utilities in `template-test-utils.ts`
2. Follow the established patterns for mocking
3. Test both success and failure scenarios
4. Verify cross-channel functionality
5. Include appropriate cleanup in `beforeEach`

Example test structure:

```typescript
test("Your test name", async ({ page }) => {
  // Setup mock response
  await mockTemplateResponse(page, yourTemplateData);

  // Navigate and wait for load
  await page.goto("/");
  await waitForTemplateLoad(page);

  // Your test logic here

  // Verify results
  const editor = page.locator(".tiptap.ProseMirror").first();
  await expect(editor).toBeVisible();
});
```
