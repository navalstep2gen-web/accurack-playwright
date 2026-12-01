import { Page } from '@playwright/test';
import { test, expect, FormMock } from '../../fixtures/test-fixtures';
import { ContactPage } from '../../pages/ContactPage';
import { DemoPage } from '../../pages/DemoPage';
import { EnquiryFormPage } from '../../pages/EnquiryFormPage';

// API-2: the forms POST JSON to https://platform.accurack.com.au/{Contact|Demo}Enquiry/submit
// (found via DevTools > Network). The `formMock` fixture intercepts those calls with page.route(),
// so these tests check the request contract and every UI state without touching production.

const enquiry = {
  name: 'QA Tester',
  email: 'qa@example.com',
  company: 'QA Co',
  phone: '+61 400 000 000',
};

// Both forms are separate components with copied logic, so every behaviour test runs on both.
const FORMS: { form: string; open: (page: Page) => EnquiryFormPage }[] = [
  { form: 'contact', open: (page) => new ContactPage(page) },
  { form: 'demo', open: (page) => new DemoPage(page) },
];

// Every way the backend can say "no". The UI must never show success for any of them.
const REJECTIONS: { reply: string; mock: (m: FormMock) => void }[] = [
  { reply: '500 Internal Server Error', mock: (m) => m.respondWith(500) },
  { reply: '400 Bad Request (server-side validation failed)', mock: (m) => m.respondWith(400, { succeeded: false, errors: { email: ['Invalid'] } }) },
  { reply: '200 but succeeded:false (business rule rejected)', mock: (m) => m.respondWith(200, { succeeded: false }) },
  { reply: '200 with an unexpected body shape', mock: (m) => m.respondWith(200, { ok: true }) },
  { reply: 'network failure (backend unreachable)', mock: (m) => m.failNetwork() },
];

test.describe('API-2: enquiry form network contract (mocked)', () => {
  test('contact form sends the expected payload and shows success on 200', async ({ page, formMock }) => {
    const contact = new ContactPage(page);

    await test.step('fill and submit the contact form', async () => {
      await contact.goto();
      await contact.fillRequired(enquiry);
      formMock.respondWith(200);
      await contact.submit.click();
    });

    await test.step('outgoing request matches the contract', async () => {
      await expect(contact.successHeading).toBeVisible();
      expect(formMock.requests).toHaveLength(1);
      const req = formMock.requests[0];
      expect(req.method()).toBe('POST');
      expect(req.url()).toMatch(/\/ContactEnquiry\/submit$/);
      expect(req.headers()['content-type']).toContain('application/json');
      expect(formMock.lastPayload()).toEqual({ ...enquiry, message: 'Automated test - please ignore' });
    });
  });

  test('demo form sends the plan from the URL and shows success on 200', async ({ page, formMock }) => {
    const demo = new DemoPage(page, 'white-label');

    await test.step('open /demo?plan=white-label and submit', async () => {
      await demo.goto();
      await expect(demo.deployment).toHaveValue('Run Accurack under your brand');
      await demo.fillRequired(enquiry);
      await demo.companyType.selectOption('Racking Supplier');
      await demo.improvement('Compliance tracking').check();
      formMock.respondWith(200);
      await demo.submit.click();
    });

    await test.step('payload carries every field the backend expects', async () => {
      await expect(demo.successHeading).toBeVisible();
      const req = formMock.requests[0];
      expect(req.url()).toMatch(/\/DemoEnquiry\/submit$/);
      expect(req.headers()['content-type']).toContain('application/json');
      expect(formMock.lastPayload()).toMatchObject({
        ...enquiry,
        companyType: 'Racking Supplier',
        whitelabel: 'Run Accurack under your brand',
        improvements: ['Compliance tracking'],
      });
    });
  });

  test('special characters and script tags are sent verbatim and never executed', async ({ page, formMock }) => {
    const contact = new ContactPage(page);
    const hostile = `O'Brien <script>alert("xss")</script> & "Co"`;
    let dialogShown = false;
    page.on('dialog', async (d) => {
      dialogShown = true;
      await d.dismiss();
    });

    await contact.goto();
    await contact.fillRequired({ ...enquiry, name: hostile, company: hostile, message: hostile });
    formMock.respondWith(200);
    await contact.submit.click();

    await expect(contact.successHeading).toBeVisible();
    expect(formMock.lastPayload()).toMatchObject({ name: hostile, company: hostile, message: hostile });
    expect(dialogShown, 'injected script must not run').toBe(false);
  });

  for (const { form, open } of FORMS) {
    test.describe(`${form} form`, () => {
      for (const { reply, mock } of REJECTIONS) {
        test(`shows the error state on ${reply}`, async ({ page, formMock }) => {
          const enquiryForm = open(page);
          await enquiryForm.goto();
          await enquiryForm.fillRequired(enquiry);
          mock(formMock);
          await enquiryForm.submit.click();

          await expect(enquiryForm.errorBanner).toBeVisible();
          await expect(enquiryForm.successHeading).toBeHidden();
          // The user's input is kept so they can simply try again.
          await expect(enquiryForm.email).toHaveValue(enquiry.email);
          expect(formMock.requests).toHaveLength(1);
        });
      }

      test('locks the button while sending, so a double submit sends only once', async ({ page, formMock }) => {
        const enquiryForm = open(page);
        await enquiryForm.goto();
        await enquiryForm.fillRequired(enquiry);
        const releaseServer = formMock.holdReplies();

        await test.step('first click: button disables and shows the sending label', async () => {
          await enquiryForm.submit.click();
          await expect(enquiryForm.sendingButton).toBeDisabled();
        });

        await test.step('impatient user clicks again and presses Enter', async () => {
          await enquiryForm.sendingButton.click({ force: true }); // force: click even though it is disabled
          await enquiryForm.email.press('Enter');
          expect(formMock.requests).toHaveLength(1);
        });

        await test.step('server finally answers: exactly one enquiry, success shown', async () => {
          await releaseServer();
          await expect(enquiryForm.successHeading).toBeVisible();
          expect(formMock.requests).toHaveLength(1);
        });
      });

      test('recovers after an error: retrying succeeds', async ({ page, formMock }) => {
        const enquiryForm = open(page);
        await enquiryForm.goto();
        await enquiryForm.fillRequired(enquiry);

        await test.step('first attempt fails with 500', async () => {
          formMock.respondWith(500);
          await enquiryForm.submit.click();
          await expect(enquiryForm.errorBanner).toBeVisible();
        });

        await test.step('second attempt succeeds', async () => {
          formMock.respondWith(200);
          await enquiryForm.submit.click();
          await expect(enquiryForm.successHeading).toBeVisible();
          await expect(enquiryForm.errorBanner).toBeHidden();
          expect(formMock.requests).toHaveLength(2);
        });
      });

      test('gives up after 30 s when the server never answers', async ({ page, formMock }) => {
        // Fake clock: we jump 30 s forward instantly instead of really waiting.
        await page.clock.install();
        const enquiryForm = open(page);
        await enquiryForm.goto();
        await enquiryForm.fillRequired(enquiry);
        formMock.holdReplies(); // never released: the server "hangs"

        await enquiryForm.submit.click();
        await expect(enquiryForm.sendingButton).toBeDisabled();

        await test.step('29 s: still waiting', async () => {
          await page.clock.runFor(29_000);
          await expect(enquiryForm.errorBanner).toBeHidden();
        });

        await test.step('30 s: request aborted, error shown, button usable again', async () => {
          await page.clock.runFor(1_000);
          await expect(enquiryForm.errorBanner).toBeVisible();
          await expect(enquiryForm.submit).toBeEnabled();
        });
      });
    });
  }
});
