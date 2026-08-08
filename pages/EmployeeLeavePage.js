export class EmployeeLeavePage {
  constructor(page) {
    this.page = page;

    // URLs
    this.LEAVE_REQUEST_URL  = 'http://192.168.10.6:7474/Leave/LeaveRequest/index';
    this.LEAVE_APPROVAL_URL = 'http://192.168.10.6:7474/leave/leaverequest/index?ckedmenuid=menu.hrms.hrm.leaveerequestapproval';

    // Locators
    this.overlay           = page.locator('#overlay');
    this.addNewLink        = page.getByRole('link',   { name: ' Add New' });
    this.proceedBtn        = page.getByRole('button', { name: 'Proceed to Selection' });
    this.sickLeaveCheckbox = page
      .locator('tr', { hasText: 'Sick Leave' })
      .locator('input[type="checkbox"]');
    this.submitBtn         = page.getByRole('button', { name: ' Submit Request' });
    this.requestDescBox    = page.getByRole('textbox', { name: 'Request Description' });
  }

  // ── Helpers ──────────────────────────────────────────────

  async waitForOverlay() {
    try {
      await this.overlay.waitFor({ state: 'hidden', timeout: 10000 });
    } catch {
      // overlay absent
    }
    await this.page.waitForTimeout(500);
  }

  // The app uses the Nepali Bikram Sambat (BS) calendar: fields are
  // pre-filled with today's BS date like "2083/04/22", and the popup
  // calendar renders day numbers as Devanagari numerals (e.g. "२२").
  toDevanagariNumeral(n) {
    const digits = ['०', '१', '२', '३', '४', '५', '६', '७', '८', '९'];
    return String(n).split('').map(d => digits[Number(d)]).join('');
  }

  // Opens the BS calendar popup for a date textbox and clicks the day
  // `offsetDays` after whatever date is already in that field (read from
  // the field itself, since the form defaults every date field to today).
  // NOTE: the "rolled into next month → click day 1" fallback below is only
  // correct for offsetDays === 1 ("tomorrow"); larger offsets would need a
  // real BS calendar library to know each month's length.
  async clickCalendarDate(dateInput, offsetDays) {
    const currentValue = await dateInput.inputValue(); // e.g. "2083/04/22"
    const [, , dayStr] = currentValue.split('/');
    const targetDayText = this.toDevanagariNumeral(Number(dayStr) + offsetDays);

    await dateInput.click();
    await this.page.waitForTimeout(500);

    let dayLink = this.page.getByRole('link', { name: targetDayText, exact: true }).first();

    if ((await dayLink.count()) === 0) {
      // Target day isn't in this month's grid — it rolled into next month.
      await this.page.getByRole('link', { name: 'Next Month' }).click();
      await this.page.waitForTimeout(300);
      dayLink = this.page.getByRole('link', { name: this.toDevanagariNumeral(1), exact: true }).first();
    }

    await dayLink.waitFor({ state: 'visible', timeout: 5000 });
    await dayLink.click();
    await this.page.waitForTimeout(500);
    console.log('Selected calendar day (BS numeral):', targetDayText);
  }

  // ── Navigation ────────────────────────────────────────────

  async gotoLeaveRequest() {
    await this.page.goto(
      this.LEAVE_REQUEST_URL,
      { waitUntil: 'domcontentloaded' }
    );
    await this.waitForOverlay();
    console.log('Leave Request index loaded');
  }

  async gotoLeaveApproval() {
    await this.page.goto(
      this.LEAVE_APPROVAL_URL,
      { waitUntil: 'domcontentloaded' }
    );
    await this.waitForOverlay();
    console.log('Leave Approval page loaded');
  }

  // ── ACTION 1: Employee Apply Leave ────────────────────────

  async submitLeaveRequest(dateOffsetDays = null) {
    // Step 1 - Navigate
    await this.gotoLeaveApproval();

    // Step 2 - Click Add New
    await this.addNewLink.waitFor({ state: 'visible', timeout: 10000 });
    await this.addNewLink.click();
    await this.waitForOverlay();
    console.log('Clicked Add New');

    // Step 3 - Employee name auto-populated
    await this.page.waitForTimeout(1000);
    console.log('Employee name auto-populated');

    // Step 4 - Set leave date range (Date From and Date To → same date)
    if (dateOffsetDays !== null) {
      const dateFromInput = this.page.getByRole('textbox', { name: 'Date From' });
      const dateToInput   = this.page.getByRole('textbox', { name: 'Date To' });

      await this.clickCalendarDate(dateFromInput, dateOffsetDays);
      await this.clickCalendarDate(dateToInput, dateOffsetDays);
    }

    // Step 5 - Check Sick Leave
    await this.page.waitForTimeout(2000);
    await this.sickLeaveCheckbox.waitFor({ state: 'visible', timeout: 10000 });
    await this.sickLeaveCheckbox.check();
    console.log('Checked Sick Leave');
    await this.waitForOverlay();

    // Step 6 - Submit
    await this.submitBtn.waitFor({ state: 'visible', timeout: 10000 });
    await this.submitBtn.scrollIntoViewIfNeeded();
    await this.submitBtn.click();
    await this.waitForOverlay();
    console.log('Leave Request submitted!');

    // Step 7 - Refresh
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await this.waitForOverlay();
    console.log('Page refreshed');

    // Step 8 - Go to index
    await this.gotoLeaveRequest();
  }

  // ── ACTION 2: Employee Resubmits a Redrafted Leave ────────

  async resubmitRedraftedLeave() {
    // Step 1 - Go to leave request list
    await this.gotoLeaveRequest();

    // Step 2 - Switch to the Redrafted tab
    await this.page.getByRole('link', { name: 'Redrafted' }).click();
    await this.waitForOverlay();
    await this.page.waitForTimeout(2000);
    console.log('Switched to Redrafted tab');

    // Step 3 - Check the redrafted row, then click the page-level Edit
    // toolbar button (not a per-row link — confirmed via DevTools inspection:
    // it's a toolbar item with a stable id, "#ed-le-redraft-req").
    const redraftRow = this.page.locator('tr', { hasText: 'Redraft' })
      .or(this.page.locator('tr', { hasText: 'Draft' }))
      .first();

    await redraftRow.waitFor({ state: 'visible', timeout: 10000 });
    await redraftRow.locator('input[type="checkbox"]').check();

    const editBtn = this.page.locator('#ed-le-redraft-req');
    await editBtn.waitFor({ state: 'visible', timeout: 10000 });
    await editBtn.click();
    await this.waitForOverlay();
    console.log('Clicked Edit toolbar button on redrafted request');

    // Step 4 - Resubmit as-is, no changes
    await this.submitBtn.waitFor({ state: 'visible', timeout: 10000 });
    await this.submitBtn.scrollIntoViewIfNeeded();
    await this.submitBtn.click();
    await this.waitForOverlay();
    console.log('Leave Request resubmitted!');

    // Step 5 - Refresh
    await this.page.reload({ waitUntil: 'domcontentloaded' });
    await this.waitForOverlay();
    console.log('Page refreshed after resubmit');
  }
}