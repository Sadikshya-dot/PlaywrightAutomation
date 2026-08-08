export class SupervisorLeavePage {
  constructor(page) {
    this.page = page;

    // URL
    this.LEAVE_APPROVAL_URL =
      'http://192.168.10.6:7474/leave/leaverequest/index?ckedmenuid=menu.hrms.hrm.leaveerequestapproval';

    // Dropdown values for the "Level<N>Action" select in the Approval Action
    // panel. IMPORTANT: these are scoped to the tab they were confirmed from
    // — the dropdown's available options (and therefore their values) can
    // differ depending on which list/tab the request is being acted on, so a
    // value confirmed in one context must never be reused in another.
    this.ACTIONS = {
      // From "For Approvals" (see performApprovalAction) — confirmed full
      // option list: 1=Pending, 3=Reject, 4=ReDraft, 5=Approved. There is no
      // "Forward" option here at all, which is why forwardRequest uses the
      // "For Recommendation" tab instead — its dropdown's values are still
      // unconfirmed.
      REDRAFT: '4',  // confirmed
      REJECT: '3',   // confirmed

      // From "For Recommendation" (see forwardRequest) — TODO: unconfirmed.
      // The very first time this runs, selectRowAndSubmitAction's fail-fast
      // check will print the real option list if this value is wrong.
      FORWARD: '3',

      // From "Approved List" (see rejectApprovedRequest) — confirmed via a
      // real recorded session. Do NOT assume this equals FORWARD above just
      // because both are '3' — different tab, different dropdown options.
      REJECT_FROM_APPROVED: '3',

      // NOTE: deleting does NOT use this dropdown at all — see
      // deleteRejectedRequest, which uses a separate "Delete" toolbar link.
    };

    // Locators
    this.overlay = page.locator('#overlay');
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

  // A leftover filter (from earlier manual use or a previous run) can hide
  // every row in a grid, including brand new ones — always clear it before
  // trusting an empty-looking list.
  async resetFilters() {
    const resetLink = this.page.getByRole('link', { name: 'Reset filters' });
    if ((await resetLink.count()) > 0) {
      await resetLink.click();
      await this.waitForOverlay();
      console.log('Reset filters');
    }
  }

  // Re-clicking a tab isn't always enough to see a just-made change (e.g. a
  // delete) reflected — the grid's own "Refresh" control (in the pagination
  // toolbar) forces it to reload data. Always use this before trusting a
  // grid's contents right after an action.
  async refreshGrid() {
    const refreshBtn = this.page.getByTitle('Refresh').first();
    if ((await refreshBtn.count()) > 0) {
      await refreshBtn.click();
      await this.waitForOverlay();
      console.log('Refreshed grid');
    }
  }

  // ── Navigation ────────────────────────────────────────────

  async gotoLeaveApproval() {
    await this.page.goto(this.LEAVE_APPROVAL_URL, { waitUntil: 'domcontentloaded' });
    await this.waitForOverlay();
    console.log('Leave Approval page loaded');
  }

  // ── Core approval action ───────────────────────────────────

  /**
   * Checks the row for an employee (on whatever tab is currently open),
   * opens the "Approval Action" panel, optionally picks a value from the
   * Level<N>Action dropdown, fills remarks, and clicks Update.
   * Confirmed against real recorded sessions for Redraft, Approve, and
   * Reject-from-Approved-List.
   *
   * @param {string|null} actionValue - dropdown value to select, or null to
   *   leave the dropdown at its default (confirmed: Approve needs this, since
   *   the panel already defaults to Approve when opened from "For Approvals").
   */
  async selectRowAndSubmitAction(employeeName, actionValue, remarks = '') {
    const row = this.page.locator('tr', { hasText: employeeName }).first();
    await row.waitFor({ state: 'visible', timeout: 10000 });
    await row.locator('input[type="checkbox"]').check();

    // Open the approval action panel
    await this.page.getByRole('link', { name: ' Approval Action' }).click();
    await this.waitForOverlay();

    // Field name is "Level<N>Action" depending on this supervisor's position
    // in the approval chain — match by pattern rather than hardcoding "2".
    if (actionValue !== null) {
      const actionSelect = this.page.getByLabel(/Level\d*Action/);
      await actionSelect.waitFor({ state: 'visible', timeout: 10000 });

      // Fail fast (5s) instead of retrying for minutes if the value doesn't
      // exist as an option — and when it fails, print every real option
      // (value + label) so a wrong guess can be fixed in one shot.
      try {
        await actionSelect.selectOption(actionValue, { timeout: 5000 });
      } catch {
        const options = await actionSelect.locator('option').evaluateAll(
          opts => opts.map(o => ({ value: o.value, text: o.textContent.trim() }))
        );
        throw new Error(
          `Could not select value "${actionValue}" in the action dropdown — it doesn't exist. ` +
          `Available options: ${JSON.stringify(options)}`
        );
      }

      // Verify the dropdown actually landed on the value we asked for —
      // a silent mismatch here (wrong value, or the select resetting) would
      // otherwise submit the wrong action with no error thrown anywhere.
      const actualValue = await actionSelect.inputValue();
      console.log(`Action dropdown: requested "${actionValue}", actual value is now "${actualValue}"`);
      if (actualValue !== actionValue) {
        throw new Error(`Action dropdown did not accept value "${actionValue}" — it shows "${actualValue}" instead. The confirmed value is probably wrong for this context.`);
      }
    }

    if (remarks) {
      const descriptionBox = this.page.getByRole('textbox', { name: /Level\d*Description/ });
      await descriptionBox.fill(remarks);
      console.log('Filled remarks:', remarks);
    }

    await this.page.getByRole('button', { name: ' Update' }).click();
    await this.waitForOverlay();
    console.log(`Submitted action "${actionValue ?? 'default'}" for`, employeeName);
  }

  /**
   * Navigates to the given tab and submits an approval action for an
   * employee's request sitting there. A freshly-created/routed request can
   * take a moment to actually appear in this (server-rendered) grid, so if
   * the row isn't there yet, this re-clicks the tab a few times before
   * giving up — deliberately NOT page.reload(), which can bounce this app's
   * session back to the login screen (confirmed elsewhere).
   */
  async performApprovalAction(employeeName, actionValue, remarks = '', tabName = 'For Approvals') {
    await this.gotoLeaveApproval();

    const tab = this.page.getByRole('link', { name: tabName });
    await tab.click();
    await this.waitForOverlay();
    await this.resetFilters();

    const row = this.page.locator('tr', { hasText: employeeName }).first();
    for (let attempt = 1; attempt <= 4; attempt++) {
      if ((await row.count()) > 0) break;
      console.log(`Row for "${employeeName}" not found yet on "${tabName}" (attempt ${attempt}/4) — retrying...`);
      await this.page.waitForTimeout(3000);
      await tab.click();
      await this.waitForOverlay();
    }

    await this.selectRowAndSubmitAction(employeeName, actionValue, remarks);
  }

  // ── ACTION: Forward to next approver ──────────────────────
  // Confirmed the "For Approvals" dropdown has no Forward option at all
  // (see ACTIONS above) — a fresh, not-yet-forwarded request must be acted
  // on from "For Recommendation" instead. Earlier attempts at this tab
  // showed an empty grid, but that was before resetFilters() existed — a
  // leftover filter was the likely real cause, not the wrong tab.

  async forwardRequest(employeeName, remarks = '') {
    await this.performApprovalAction(employeeName, this.ACTIONS.FORWARD, remarks, 'For Recommendation');
  }

  // ── ACTION: Approve ────────────────────────────────────────
  // Confirmed: no dropdown selection needed — the panel already defaults
  // to Approve when opened from the "For Approvals" tab.

  async approveRequest(employeeName, remarks = 'Approved') {
    await this.performApprovalAction(employeeName, null, remarks);
  }

  // ── ACTION: Reject ─────────────────────────────────────────

  async rejectRequest(employeeName, remarks = 'Rejected - please review') {
    await this.performApprovalAction(employeeName, this.ACTIONS.REJECT, remarks);
  }

  // ── ACTION: Redraft (send back to employee for edits) ─────

  async redraftRequest(employeeName, remarks = 'Please update and resubmit') {
    await this.performApprovalAction(employeeName, this.ACTIONS.REDRAFT, remarks);
  }

  // ── ACTION: Delete a Rejected request ─────────────────────
  // Confirmed via a real recorded session: "Rejected List" lives under the
  // "View More" dropdown menu (not a direct tab like the others). Select
  // the row, click the "Delete" toolbar link, then confirm via "YES".

  async deleteRejectedRequest(employeeName) {
    await this.gotoLeaveApproval();

    //await this.page.getByRole('link', { name: 'Leave Request' }).click();
    await this.page.getByRole('link', { name: 'View More' }).click();
    await this.page.getByRole('menuitem', { name: 'Rejected List' }).click();
    await this.waitForOverlay();
    await this.resetFilters();

    const row = this.page.locator('tr', { hasText: employeeName }).first();
    await row.waitFor({ state: 'visible', timeout: 10000 });
    // Snapshot this specific row's content before deleting — matching by
    // employee name alone isn't specific enough once repeated test runs
    // leave multiple historical rejected requests for the same employee.
    const rowText = (await row.innerText()).trim();
    await row.locator('input[type="checkbox"]').check();

    await this.page.getByRole('link', { name: ' Delete' }).click();
    await this.page.getByRole('button', { name: ' YES' }).click();
    await this.waitForOverlay();
    console.log('Deleted rejected request for', employeeName);

    // Verify it actually worked — re-open Rejected List and confirm THIS
    // SPECIFIC row is gone (not just "no row with this employee's name",
    // which would still find older, unrelated rejected requests).
    await this.page.getByRole('link', { name: 'View More' }).click();
    await this.page.getByRole('menuitem', { name: 'Rejected List' }).click();
    await this.waitForOverlay();
    await this.resetFilters();
    await this.refreshGrid();

    const stillThere = await this.page.locator('tr', { hasText: rowText }).count();
    if (stillThere > 0) {
      throw new Error(`Delete did not take effect — the deleted row for "${employeeName}" is still present in Rejected List after deleteRejectedRequest.`);
    }
    console.log(`Confirmed: the deleted row for "${employeeName}" no longer appears in Rejected List.`);
  }

  // ── ACTION: Open Delete confirmation on a Rejected request, then cancel ──
  // Confirmed via DevTools: the modal's "×" close button is
  // <button title="close" data-dismiss="modal">×</button> — dismissing via
  // this button must NOT delete anything (unlike clicking "YES").

  async cancelDeleteRejectedRequest(employeeName) {
    await this.gotoLeaveApproval();

    await this.page.getByRole('link', { name: 'View More' }).click();
    await this.page.getByRole('menuitem', { name: 'Rejected List' }).click();
    await this.waitForOverlay();
    await this.resetFilters();

    const row = this.page.locator('tr', { hasText: employeeName }).first();
    await row.waitFor({ state: 'visible', timeout: 10000 });
    // Snapshot this specific row — matching by employee name alone in the
    // verification below could pass even if this exact row got deleted,
    // as long as some other historical rejected row for the same employee
    // happens to still exist.
    const rowText = (await row.innerText()).trim();
    await row.locator('input[type="checkbox"]').check();

    await this.page.getByRole('link', { name: ' Delete' }).click();

    // Wait for the Delete Confirmation modal to actually finish rendering
    // before dismissing it — clicking close too early races the modal's
    // fade-in animation and finds nothing to click.
    await this.page.getByText('Delete Confirmation!').waitFor({ state: 'visible', timeout: 10000 });

    // Scoped to #modal-popup — a page-wide getByTitle('close') matches 4
    // other unrelated menu-close buttons elsewhere on the page (confirmed
    // via a strict-mode violation error listing all 5 matches).
    await this.page.locator('#modal-popup').getByTitle('close').click();
    await this.waitForOverlay();
    console.log('Cancelled delete confirmation for', employeeName);

    // Verify cancelling really didn't delete anything
    await this.page.getByRole('link', { name: 'View More' }).click();
    await this.page.getByRole('menuitem', { name: 'Rejected List' }).click();
    await this.waitForOverlay();
    await this.resetFilters();
    await this.refreshGrid();

    const stillThere = await this.page.locator('tr', { hasText: rowText }).count();
    if (stillThere === 0) {
      throw new Error(`Cancel did not work as expected — the row for "${employeeName}" is no longer in Rejected List after cancelling the delete confirmation.`);
    }
    console.log(`Confirmed: the row for "${employeeName}" is still in Rejected List after cancelling delete.`);
  }

  // ── ACTION: Reject an already-Approved request ────────────
  // "Approved List" is a tab on the same tab bar as "For Approvals" etc.
  // (see performApprovalAction) — no sidebar navigation needed, since
  // gotoLeaveApproval() already lands on that tab bar directly.

  async rejectApprovedRequest(employeeName, remarks = '') {
    await this.gotoLeaveApproval();

    await this.page.getByRole('link', { name: 'Approved List' }).click({ timeout: 10000 });
    await this.waitForOverlay();
    await this.resetFilters();

    // Snapshot this specific row before acting — matching by employee name
    // alone in the verification below could pass even if this exact row is
    // still there, as long as some other historical approved record for the
    // same employee happens to have been removed instead.
    const row = this.page.locator('tr', { hasText: employeeName }).first();
    await row.waitFor({ state: 'visible', timeout: 10000 });
    const rowText = (await row.innerText()).trim();

    await this.selectRowAndSubmitAction(employeeName, this.ACTIONS.REJECT_FROM_APPROVED, remarks);

    // Verify it actually worked — re-open the Approved List and confirm THIS
    // SPECIFIC row is gone. Without this, a click sequence that runs without
    // throwing looks identical to one that silently did nothing.
    // NOTE: deliberately re-clicking the tab instead of page.reload() —
    // reloading a page that resulted from a form submit/Update on this app
    // forces a session bounce back to the login screen.
    await this.page.getByRole('link', { name: 'Approved List' }).click({ timeout: 10000 });
    await this.waitForOverlay();
    await this.resetFilters();
    await this.refreshGrid();

    const stillApproved = await this.page.locator('tr', { hasText: rowText }).count();
    if (stillApproved > 0) {
      throw new Error(`Reject did not take effect — the row for "${employeeName}" is still listed in Approved List after rejectApprovedRequest.`);
    }
    console.log(`Confirmed: the row for "${employeeName}" no longer appears in Approved List.`);
  }
}
