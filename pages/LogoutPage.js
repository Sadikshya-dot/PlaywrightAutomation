export class LogoutPage {
  constructor(page) {
    this.page = page;
  }

  async logout() {
    if (this.page.isClosed()) {
      console.log('Logout skipped — page already closed');
      return;
    }

    try {
      // The link's accessible name is "User Image <employee's own name>",
      // so match by prefix rather than a hardcoded name — this works for
      // whichever employee is currently logged in.
      const userImageLink = this.page.getByRole('link', { name: /^User Image/ });
      await userImageLink.waitFor({ state: 'visible', timeout: 10000 });
      await userImageLink.click();
      await this.page.waitForTimeout(1000);

      const logOffLink = this.page.getByRole('link', { name: 'Log off' });
      await logOffLink.waitFor({ state: 'visible', timeout: 10000 });
      await logOffLink.click();

      await this.page.waitForURL('**/Security', { timeout: 10000 });
      await this.page.waitForTimeout(1000);
      console.log('Logged out successfully');
    } catch (err) {
      console.log('Logout via UI failed:', err.message);

      // Best-effort fallback only — logout is cleanup, not a scenario
      // assertion, so a failure here must never crash the whole test.
      try {
        if (!this.page.isClosed()) {
          await this.page.goto('http://192.168.10.6:7474/Security');
          console.log('Fell back to direct URL logout');
        }
      } catch (fallbackErr) {
        console.log('Fallback logout navigation also failed:', fallbackErr.message);
      }
    }
  }
}