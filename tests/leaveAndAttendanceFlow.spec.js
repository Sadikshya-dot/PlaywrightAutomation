import { test } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage.js';
import { LogoutPage } from '../pages/LogoutPage.js';
import { EmployeeLeavePage } from '../pages/EmployeeLeavePage.js';
import { EmployeeAttendancePage } from '../pages/EmployeeAttendancePage.js';
import { SupervisorLeavePage } from '../pages/SupervisorLeavePage.js';

const REQUESTER    = { username: '10049', password: 'S!ht92pcFM' };
const SUPERVISOR   = { username: '00017', password: 'I!so41xtFL' };
const SUPERVISOR_2 = { username: 'super', password: 'ONLYQA@@' };

// TODO: confirm this is the display name shown for 10049's requests in the approval list
const REQUESTER_NAME = 'Sadikshya Khanal';

test('Requester applies leave (tomorrow) + attendance (today); Supervisor submits own attendance and redrafts the leave', async ({ page }) => {
  // Step 1 - Requester (10049) logs in and applies for leave tomorrow
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(REQUESTER.username, REQUESTER.password);
  await new EmployeeLeavePage(page).submitLeaveRequest(1); // 1 = tomorrow

  // Step 2 - Requester submits an attendance request for today
  // (Quick/self-service attendance has no date field — it applies to today by default)
  await new EmployeeAttendancePage(page).submitAttendance(
    'Work From Home', 'Check In', 'attendance for today'
  );
  await new LogoutPage(page).logout();

  // Step 3 - Supervisor (00017) logs in and submits their own attendance
  await new LoginPage(page).login(SUPERVISOR.username, SUPERVISOR.password);
  await new EmployeeAttendancePage(page).submitAttendance(
    'Work From Home', 'Check In', 'supervisor own attendance'
  );

  // Step 4 - Supervisor redrafts the requester's leave request
  await new SupervisorLeavePage(page).redraftRequest(REQUESTER_NAME);
  await new LogoutPage(page).logout();

  // Step 5 - Requester logs back in on the same page and resubmits the
  // redrafted leave
  await new LoginPage(page).login(REQUESTER.username, REQUESTER.password);
  await new EmployeeLeavePage(page).resubmitRedraftedLeave();
  await new LogoutPage(page).logout();

  // Step 6 - Supervisor 2 ("super") logs in and gives the final approval —
  // a different account from the one that redrafted, confirmed via a real
  // recorded session (only needs the "For Approvals" tab + remarks + Update,
  // no dropdown selection required).
  await new LoginPage(page).login(SUPERVISOR_2.username, SUPERVISOR_2.password);
  await new SupervisorLeavePage(page).approveRequest(REQUESTER_NAME);
  await new LogoutPage(page).logout();
});
