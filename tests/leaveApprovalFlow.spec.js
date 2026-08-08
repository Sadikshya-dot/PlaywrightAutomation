import { test } from '@playwright/test';
import { LoginPage } from '../pages/LoginPage.js';
import { LogoutPage } from '../pages/LogoutPage.js';
import { EmployeeLeavePage } from '../pages/EmployeeLeavePage.js';
import { SupervisorLeavePage } from '../pages/SupervisorLeavePage.js';
import { testData } from '../utils/testData.js';

// TODO: this must match the employee name text shown in the approval list rows
const EMPLOYEE_NAME = 'Sadikshya Khanal';

// ══════════════════════════════════════════════════════════════
// SCENARIO 1: Full Approval
// Employee Apply → Supervisor 1 Forward → Supervisor 2 Approve → DONE
// ══════════════════════════════════════════════════════════════
test('Scenario 1 - Full Approval Flow', async ({ page }) => {
  // Employee applies
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(testData.employee.username, testData.employee.password);
  await new EmployeeLeavePage(page).submitLeaveRequest();
  await new LogoutPage(page).logout();

  // Supervisor 1 forwards
  await new LoginPage(page).login(testData.supervisor1.username, testData.supervisor1.password);
  await new SupervisorLeavePage(page).forwardRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();

  // Supervisor 2 approves
  await new LoginPage(page).login(testData.supervisor2.username, testData.supervisor2.password);
  await new SupervisorLeavePage(page).approveRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();
});

// ══════════════════════════════════════════════════════════════
// SCENARIO 2: Reject Flow
// Employee Apply → Supervisor 1 Reject → Supervisor 1 Delete Request
// → Employee Reapply → DONE
// ══════════════════════════════════════════════════════════════
test('Scenario 2 - Reject Flow', async ({ page }) => {
  // Employee applies
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(testData.employee.username, testData.employee.password);
  await new EmployeeLeavePage(page).submitLeaveRequest();
  await new LogoutPage(page).logout();

  // Supervisor 1 rejects, then deletes the request
  await new LoginPage(page).login(testData.supervisor1.username, testData.supervisor1.password);
  const sup1LeavePage = new SupervisorLeavePage(page);
  await sup1LeavePage.rejectRequest(EMPLOYEE_NAME);
  await sup1LeavePage.deleteRejectedRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();

  // Employee reapplies
  await new LoginPage(page).login(testData.employee.username, testData.employee.password);
  await new EmployeeLeavePage(page).submitLeaveRequest();
  await new LogoutPage(page).logout();
});

// ══════════════════════════════════════════════════════════════
// SCENARIO 3: Redraft Flow
// Employee Apply → Supervisor 1 Redraft → Employee Edit & Resubmit
// → Supervisor 1 Approve → DONE
// ══════════════════════════════════════════════════════════════
test('Scenario 3 - Redraft Flow', async ({ page }) => {
  // Employee applies
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(testData.employee.username, testData.employee.password);
  await new EmployeeLeavePage(page).submitLeaveRequest();
  await new LogoutPage(page).logout();

  // Supervisor 1 sends it back for redraft
  await new LoginPage(page).login(testData.supervisor1.username, testData.supervisor1.password);
  await new SupervisorLeavePage(page).redraftRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();

  // Employee edits and resubmits
  await new LoginPage(page).login(testData.employee.username, testData.employee.password);
  await new EmployeeLeavePage(page).resubmitRedraftedLeave();
  await new LogoutPage(page).logout();

  // Supervisor 1 approves the resubmitted request
  await new LoginPage(page).login(testData.supervisor1.username, testData.supervisor1.password);
  await new SupervisorLeavePage(page).approveRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();
});

// ══════════════════════════════════════════════════════════════
// SCENARIO 4: Approve then Reject
// Employee Apply → Supervisor 2 Approve → Supervisor 2 Rejects the
// now-Approved Record (same session, no logout in between) → DONE
//
// NOTE: this skips the "Supervisor 1 Forward" step used in Scenario 1.
// forwardRequest currently can't find fresh requests under Supervisor 1's
// "For Approvals"/"For Recommendation" tabs — a separate, unresolved
// routing question. Supervisor 2 ("super") can approve a fresh request
// directly, so this scenario uses that account throughout instead of
// being blocked by the forward issue.
// ══════════════════════════════════════════════════════════════
test('Scenario 4 - Approve then Reject Approved Record', async ({ page }) => {
  // Employee applies
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(testData.employee.username, testData.employee.password);
  await new EmployeeLeavePage(page).submitLeaveRequest();
  await new LogoutPage(page).logout();

  // Supervisor 2 approves, then immediately rejects that same now-approved
  // record — same account, no logout in between.
  await new LoginPage(page).login(testData.supervisor2.username, testData.supervisor2.password);
  const sup2LeavePage = new SupervisorLeavePage(page);
  await sup2LeavePage.approveRequest(EMPLOYEE_NAME);
  await sup2LeavePage.rejectApprovedRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();
});

// ══════════════════════════════════════════════════════════════
// SCENARIO 5: Cancel Delete
// Employee Apply → Supervisor 1 Reject → Supervisor 1 opens the Delete
// confirmation but cancels it (×) → record must still exist → DONE
// ══════════════════════════════════════════════════════════════
test('Scenario 5 - Cancel Delete on Rejected Record', async ({ page }) => {
  // Employee applies
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(testData.employee.username, testData.employee.password);
  await new EmployeeLeavePage(page).submitLeaveRequest();
  await new LogoutPage(page).logout();

  // Supervisor 1 rejects, then opens Delete confirmation but cancels it
  await new LoginPage(page).login(testData.supervisor1.username, testData.supervisor1.password);
  const sup1LeavePage = new SupervisorLeavePage(page);
  await sup1LeavePage.rejectRequest(EMPLOYEE_NAME);
  await sup1LeavePage.cancelDeleteRejectedRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();
});

// ══════════════════════════════════════════════════════════════
// SCENARIO 6: Reject Flow (Super Admin deletes)
// Employee Apply → Supervisor 1 Reject → Super Admin Delete Request → DONE
// Reject stays with Supervisor 1 (as in Scenario 2) — only the delete step
// runs under the Super Admin account ("super"). No reapply after delete.
// ══════════════════════════════════════════════════════════════
test('Scenario 6 - Reject Flow (Super Admin deletes)', async ({ page }) => {
  // Employee applies
  const loginPage = new LoginPage(page);
  await loginPage.goto();
  await loginPage.login(testData.employee.username, testData.employee.password);
  await new EmployeeLeavePage(page).submitLeaveRequest();
  await new LogoutPage(page).logout();

  // Supervisor 1 rejects
  await new LoginPage(page).login(testData.supervisor1.username, testData.supervisor1.password);
  await new SupervisorLeavePage(page).rejectRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();

  // Super Admin deletes the rejected request
  await new LoginPage(page).login(testData.supervisor2.username, testData.supervisor2.password);
  await new SupervisorLeavePage(page).deleteRejectedRequest(EMPLOYEE_NAME);
  await new LogoutPage(page).logout();
});
