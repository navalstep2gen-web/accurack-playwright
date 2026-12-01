import { Locator, Page } from '@playwright/test';
import { Enquiry, EnquiryFormPage } from './EnquiryFormPage';

export class ContactPage extends EnquiryFormPage {
  static readonly endpoint = '**/ContactEnquiry/submit';
  readonly message: Locator;

  constructor(page: Page) {
    super(page, '/contact', { submit: 'Send Message', sending: 'Sending...', success: 'Message Sent!' });
    this.message = page.getByLabel('Message *');
  }

  /** Contact also requires a message. */
  async fillRequired(data: Enquiry & { message?: string }): Promise<void> {
    await super.fillRequired(data);
    await this.message.fill(data.message ?? 'Automated test - please ignore');
  }
}
