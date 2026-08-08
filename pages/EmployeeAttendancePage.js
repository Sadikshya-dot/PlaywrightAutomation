export class EmployeeAttendancePage {
  constructor(page) {
    this.page = page;
  }

  async waitForOverlay() {
    try {
      await this.page.locator('#overlay')
        .waitFor({ state: 'hidden', timeout: 10000 });
    } catch {
      // overlay not present, continue
    }
    await this.page.waitForTimeout(500);
  }

  async gotoSubmitAttendance() {
    // ✅ Go directly to the submit attendance URL
    await this.page.goto(
      'http://192.168.10.6:7474/attendance/attendancerequest/quickattendancerequest?ckedmenuid=menu.hrms.hrm-selfservice.quickattendance',
      { waitUntil: 'domcontentloaded' }
    );
    await this.waitForOverlay();
    console.log('Submit Attendance page loaded');
  }

  async submitAttendance(workLocation, direction, remarks) {
    // Step 1 - Navigate to Submit Attendance
    await this.gotoSubmitAttendance();

    // Step 2 - Select Work Location (Work From Home or Work From Office)
    if (workLocation === 'Work From Home') {
      await this.page.getByRole('radio', { name: 'Work From Home' }).click();
      console.log('Selected: Work From Home');
    } else {
      await this.page.getByRole('radio', { name: 'Work From Office' }).click();
      console.log('Selected: Work From Office');
    }

    // Step 3 - Select Direction (Check In / Check Out)
    await this.page.selectOption('select', direction);
    console.log('Direction set to:', direction);

    // Step 4 - Fill Remarks
    await this.page.getByRole('textbox', { name: 'Remarks' })
      .waitFor({ state: 'visible', timeout: 10000 });
    await this.page.getByRole('textbox', { name: 'Remarks' }).click();
    await this.page.getByRole('textbox', { name: 'Remarks' }).fill(remarks);
    console.log('Remarks filled:', remarks);

    // Step 5 - Click Submit
    await this.page.getByRole('button', { name: 'Submit' })
      .waitFor({ state: 'visible', timeout: 10000 });
    await this.page.getByRole('button', { name: 'Submit' }).click();
    await this.waitForOverlay();
    console.log('Attendance Submitted!');

    // ✅ Refresh page after submit
await this.page.reload({ waitUntil: 'domcontentloaded' });
await this.waitForOverlay();
console.log('Page refreshed after Employee Attendance submit');
  }
}