import { test } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage.js';
import { EmployeeAttendancePage } from '../pages/EmployeeAttendancePage.js';

test('Employee Submit Attendance', async ({ page }) => {

  // Step 1 - Login as employee
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login('00017', 'I!so41xtFL');

  // Step 2 - Submit Attendance
  // Parameters: workLocation, direction, remarks
  const attendancePage = new EmployeeAttendancePage(page);
  await attendancePage.submitAttendance(
    'Work From Home',   // or 'Work From Office'
    'Check In',         // or 'Check Out'
    'work from home'    // remarks
  );

});