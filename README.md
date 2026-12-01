# AccuRack: Playwright E2E & API Tests

Automated tests for the public site **https://accurack.com.au** (pallet racking inspection and AS 4084 compliance platform), written with Playwright and TypeScript.

**60 tests**: 2 API test groups (27 tests) and 5 E2E test groups (33 tests). All pass against the live site. 4 of them are `test.fail()` "known bug" tests: they are expected to fail until the site is fixed (see Findings).

## Quick start

```bash
npm install
npx playwright install chromium
npm test                    # run everything
npm run report              # open the HTML report
```

To run against another environment (for example staging):

```bash
BASE_URL=https://staging.example.com npm test          # macOS / Linux
$env:BASE_URL="https://staging.example.com"; npm test  # Windows PowerShell
```

## Project layout

```
playwright.config.ts      BASE_URL, retries 1, workers 1, trace/screenshot settings
fixtures/
  test-fixtures.ts        custom fixtures: cleanPage, mobilePage, formMock
pages/                    Page Objects: the only place locators live
  BasePage.ts             shared nav bar, burger menu, H1, footer, links, overflow check
  HomePage.ts             hero CTAs
  EnquiryFormPage.ts      shared logic for both forms (fields, errors, hydration wait)
  ContactPage.ts          /contact
  DemoPage.ts             /demo (with optional ?plan=)
tests/
  api/health.spec.ts          API-1
  api/form-contract.spec.ts   API-2
  e2e/home.spec.ts            E2E-1
  e2e/navigation.spec.ts      E2E-2
  e2e/links.spec.ts           E2E-3
  e2e/mobile.spec.ts          E2E-4
  e2e/form-validation.spec.ts E2E-5
```

## What each test covers

| ID | File | What it proves |
|----|------|----------------|
| **API-1** | `api/health.spec.ts` | `GET /` returns 200, `text/html`, and responds in under 2000 ms. `/robots.txt` returns 200 `text/plain`. `/non-existent-test-route` returns 404. Uses the `request` fixture (HTTP only, no browser). Also: robots.txt keeps search engines allowed, `http://` → `https://` 301, HSTS / `nosniff` / referrer-policy headers, an unknown blog post returns 404, and 4 known-bug tests (see Findings). |
| **API-2** | `api/form-contract.spec.ts` | Both forms POST JSON to `platform.accurack.com.au/{Contact,Demo}Enquiry/submit`. `page.route()` intercepts the call, checks method, URL, content type and every payload field, then mocks a **200** (success screen) and every failure reply: 400, 500, `succeeded:false`, unexpected body and network failure (error banner). **On both forms** it also checks that the button locks while sending (a double-click or Enter sends only one enquiry), that a retry after an error succeeds, and that the 30-second timeout shows the error (using `page.clock`, so no real waiting). A script-injection payload is sent verbatim and never executes. The demo test also checks that `?plan=white-label` pre-selects the deployment option and reaches the payload. |
| **E2E-1** | `e2e/home.spec.ts` | Title, hero heading, both CTAs, and that the primary CTA opens `/demo`. The `cleanPage` fixture fails the test if any uncaught JS error or 5xx response occurred, including lazy-loaded sections. |
| **E2E-2** | `e2e/navigation.spec.ts` | One test per nav link (8 links): clicking it gives HTTP 200, the right URL and the right H1. |
| **E2E-3** | `e2e/links.spec.ts` | Every footer link has a real href that returns 200. Every image on the home page returns 200 with an `image/*` type. Google Play / App Store links are checked if present (see Findings). |
| **E2E-4** | `e2e/mobile.spec.ts` | At 375×812, the burger opens and closes the menu (`aria-expanded` and link visibility), `scrollWidth <= clientWidth`, and a menu link navigates. |
| **E2E-5** | `e2e/form-validation.spec.ts` | Negative-input tables (see below): empty, whitespace-only, 6 invalid emails, 6 invalid phones, and valid boundary values that must be accepted. The form mock confirms **zero** requests were sent for invalid input. |

## Negative (false-input) testing

The forms check input in the browser before sending it. The rules, taken from the site's own `formConstants.js`, are:

| Field | Rule | Rejected in tests | Accepted in tests |
|-------|------|-------------------|-------------------|
| Required fields | Trimmed, must not be empty | `""`, `"   "` | any text |
| Email | `/^[^\s@]+@[^\s@]+\.[^\s@]+$/` | `plainaddress`, `john@`, `@example.com`, `john@example`, `john doe@example.com`, `john@@example.com` | `john@example.com`, `john.smith+tag@sub.example.com.au` |
| Phone | `/^\+?[\d\s\-\(\)]{8,20}$/` | `abc`, `1234567` (7 chars), 21 digits, `++61…`, `+61 400 abc 000`, `0400.000.000` | `+61 400 000 000`, `(03) 9999 1234`, `0400-000-000`, `12345678` (8 chars) |

`john@example` matters most. The browser's built-in `type="email"` check **accepts** it, so the submit really fires, and only the site's own JavaScript stops it. One test does a full submit with that value and proves nothing reaches the backend.

API-2 also checks how the UI handles every way the backend can say "no". Each one must show the error banner, never the success screen:
- 400 with validation errors
- 500
- 200 with `{ "succeeded": false }`
- 200 with an unexpected body
- network failure

A further test sends `<script>` tags and quotes. They arrive in the payload unchanged and never execute.

**Limitation.** These tests prove the **browser** validates input and reacts correctly to every server reply. They cannot prove the **server** itself rejects bad data: that would mean POSTing invalid enquiries to production, which this assignment forbids. To test server-side validation, point `BASE_URL` at a staging environment and send invalid payloads directly with `request.post()`.

## How the assignment's constraints are met

| Constraint | How |
|------------|-----|
| 2+ custom fixtures via `test.extend()` | `cleanPage`, `mobilePage`, `formMock` in `fixtures/test-fixtures.ts`. |
| Selectors only in Page Objects | Specs only call Page Object properties and methods. |
| Resilient locators | `getByRole`, `getByLabel`, `getByText` everywhere. One deliberate exception is documented below. |
| No hard-coded waits | No `waitForTimeout` anywhere. Only web-first assertions (`toBeVisible`, `toHaveURL`, `toHaveText`, `toHaveAttribute`). |
| Isolation and readability | Each test opens its own page, so tests can run alone or in any order. Multi-step flows use `test.step()`, which shows as collapsible steps in the report. |
| Config and diagnostics | `BASE_URL` from `process.env.BASE_URL ?? 'https://accurack.com.au'`, `trace: 'on-first-retry'`, `screenshot: 'only-on-failure'`, `retries: 1`, `workers: 1`. |
| Safe public-domain etiquette | `formMock` routes **all** of `platform.accurack.com.au/**`, so no form data can reach production. No load or stress loops, and only one worker. |

## Findings and decisions

1. **No Google Play / App Store links exist on the site** (checked 1 Dec 2026). E2E-3 does not fail on this. It adds a `note` annotation that is visible in the HTML report, and it starts validating the links automatically if they are added later.
2. **Known site bugs, recorded with `test.fail()`.** The run stays green while each bug exists, and Playwright flags the test as soon as the bug is fixed (checked 1 Dec 2026):
   - **`https://www.accurack.com.au` returns 521** (Cloudflare "web server is down"). Anyone typing `www.` gets an error page.
   - **No clickjacking protection.** There is no `X-Frame-Options` header and no CSP `frame-ancestors`.
   - **HSTS `preload` is ineffective.** The `max-age` is 126 days, but the preload list requires at least 1 year.
   - **`/sitemap.xml` returns 404.** The assignment says "robots.txt *or* sitemap.xml", so API-1 tests `robots.txt`.
3. **Hydration race on the forms.** The forms are React components that Astro loads only when they scroll into view (`client:visible`). Typing before that finishes gets wiped. `EnquiryFormPage.goto()` scrolls to the form and waits until `<astro-island>` loses its `ssr` attribute. This is the one CSS locator in the project: there is no role or label for "component finished loading". The wait is a web-first assertion, not a timer.
4. **Validation runs on blur.** Error messages appear when you leave a field, and the browser's native `required` check blocks an empty submit. E2E-5 therefore tabs out of each field, like a user would.
5. **Success requires `{ "succeeded": true }`.** This was found in the form's JavaScript. Any other 200 body shows the error banner, so the mock returns exactly that shape.
6. **Privacy and Terms pages have no site nav or footer**, only a "Back to Home" link. This is outside the assignment scope, but worth flagging as a possible UX gap.

## Report screenshot

Run `npm test` and then `npm run report`, and take a screenshot of the report page showing all tests passing.
