export class LoginPage {
  constructor(page) {
    this.page = page;
  }

  async goto() {
    await this.page.goto('http://192.168.10.6:7474/Security');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async login(username, password) {
    await this.page.getByRole('textbox', { name: 'Login Id or Email' }).fill(username);
    await this.page.getByRole('textbox', { name: 'Password' }).fill(password);
    await this.page.getByRole('button', { name: 'Sign In' }).click();

    // Works for both admin and employee login
    await this.page.waitForFunction(
      () => !window.location.href.includes('/Security'),
      { timeout: 15000 }
    );
    await this.page.waitForTimeout(2000);
    console.log('Logged in. URL:', this.page.url());
  }
}