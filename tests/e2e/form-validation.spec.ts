import { test, expect } from '../../fixtures/test-fixtures';
import { ContactPage } from '../../pages/ContactPage';
import { DemoPage } from '../../pages/DemoPage';

// E2E-5. Client-side validation only. `formMock` is active as a safety net: if validation
// ever let a request through, the mock would catch it and the "nothing sent" checks fail.
//
// Rules (from the site's formConstants.js):
//   EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
//   PHONE = /^\+?[\d\s\-\(\)]{8,20}$/
//   required fields are trimmed, so "   " counts as empty.

const INVALID_EMAILS = [
  'plainaddress',
  'john@',
  '@example.com',
  'john@example', // no dot in the domain: the browser accepts this, the site must not
  'john doe@example.com',
  'john@@example.com',
];
const VALID_EMAILS = ['john@example.com', 'john.smith+tag@sub.example.com.au'];

const INVALID_PHONES = [
  'abc',
  '1234567', // 7 digits, minimum is 8
  '+61 400 abc 000',
  '1'.repeat(21), // maximum is 20
  '++61400000000',
  '0400.000.000',
];
const VALID_PHONES = ['+61 400 000 000', '(03) 9999 1234', '0400-000-000', '12345678'];

test.describe('E2E-5: form validation (client side, nothing sent)', () => {
  test('contact form shows errors for empty and invalid fields', async ({ page, formMock }) => {
    const contact = new ContactPage(page);
    await contact.goto();

    await test.step('leaving required fields empty shows "required" errors', async () => {
      await contact.leaveField(contact.name);
      await expect(contact.fieldError('Name is required')).toBeVisible();
      await contact.leaveField(contact.email);
      await expect(contact.fieldError('Email is required')).toBeVisible();
      await contact.leaveField(contact.company);
      await expect(contact.fieldError('Company is required')).toBeVisible();
      await contact.leaveField(contact.phone);
      await expect(contact.fieldError('Phone number is required')).toBeVisible();
      await contact.leaveField(contact.message);
      await expect(contact.fieldError('Message is required')).toBeVisible();
    });

    await test.step('fixing the email clears its error', async () => {
      await contact.leaveField(contact.email, 'qa@example.com');
      await expect(contact.fieldError('Email is required')).toBeHidden();
    });

    await test.step('clicking submit with errors sends nothing', async () => {
      await contact.submit.click();
      await expect(contact.successHeading).toBeHidden();
      expect(formMock.requests).toHaveLength(0);
    });
  });

  test('whitespace-only values count as empty', async ({ page }) => {
    const contact = new ContactPage(page);
    await contact.goto();

    for (const [field, error] of [
      [contact.name, 'Name is required'],
      [contact.company, 'Company is required'],
      [contact.message, 'Message is required'],
    ] as const) {
      await contact.leaveField(field, '   ');
      await expect(contact.fieldError(error)).toBeVisible();
    }
  });

  for (const email of INVALID_EMAILS) {
    test(`rejects invalid email "${email}"`, async ({ page }) => {
      const contact = new ContactPage(page);
      await contact.goto();
      await contact.leaveField(contact.email, email);
      await expect(contact.fieldError('Please enter a valid email address')).toBeVisible();
    });
  }

  for (const email of VALID_EMAILS) {
    test(`accepts valid email "${email}"`, async ({ page }) => {
      const contact = new ContactPage(page);
      await contact.goto();
      await contact.leaveField(contact.email, email);
      await expect(contact.fieldError('Please enter a valid email address')).toBeHidden();
    });
  }

  for (const phone of INVALID_PHONES) {
    test(`rejects invalid phone "${phone}"`, async ({ page }) => {
      const contact = new ContactPage(page);
      await contact.goto();
      await contact.leaveField(contact.phone, phone);
      await expect(contact.fieldError('Please enter a valid phone number')).toBeVisible();
    });
  }

  for (const phone of VALID_PHONES) {
    test(`accepts valid phone "${phone}"`, async ({ page }) => {
      const contact = new ContactPage(page);
      await contact.goto();
      await contact.leaveField(contact.phone, phone);
      await expect(contact.fieldError('Please enter a valid phone number')).toBeHidden();
    });
  }

  test('a full submit with an email the browser allows but the site rejects sends nothing', async ({ page, formMock }) => {
    // "john@example" passes the browser's built-in type=email check, so the submit event fires;
    // only the site's own validation stands between it and the backend.
    const contact = new ContactPage(page);
    await contact.goto();
    await contact.fillRequired({ name: 'QA', email: 'john@example', company: 'QA Co', phone: '+61 400 000 000' });
    await contact.message.fill('Automated test - please ignore');
    await contact.submit.click();

    await expect(contact.fieldError('Please enter a valid email address')).toBeVisible();
    await expect(contact.successHeading).toBeHidden();
    expect(formMock.requests).toHaveLength(0);
  });

  test('demo form applies the same rules', async ({ page, formMock }) => {
    const demo = new DemoPage(page);
    await demo.goto();

    await demo.leaveField(demo.name, '   ');
    await expect(demo.fieldError('Name is required')).toBeVisible();
    await demo.leaveField(demo.email, 'john@');
    await expect(demo.fieldError('Please enter a valid email address')).toBeVisible();
    await demo.leaveField(demo.phone, '123');
    await expect(demo.fieldError('Please enter a valid phone number')).toBeVisible();

    await demo.submit.click();
    await expect(demo.successHeading).toBeHidden();
    expect(formMock.requests).toHaveLength(0);
  });
});
