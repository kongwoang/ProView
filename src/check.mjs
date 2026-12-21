// Usage: node src/check.mjs /path/to/demo-checkout http://localhost:8080/
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';

const requireProject = createRequire(resolve(process.argv[2], 'package.json'));
const { chromium } = requireProject('@playwright/test');
const base = new URL(process.argv[3]);
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(10000);
  const issues = [];
  page.on('pageerror', (error) => issues.push(error.message));
  page.on('response', (response) => {
    if (response.status() >= 400) issues.push(response.url());
  });
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (!/^https?:/.test(url.protocol)) return;
    if (
      request.method() !== 'GET' ||
      url.origin !== base.origin ||
      !(url.pathname === base.pathname || url.pathname.startsWith(base.pathname + 'assets/'))
    )
      issues.push(request.url());
  });
  page.on('dialog', (dialog) => dialog.accept());
  const press = (name) => page.getByRole('button', { name, exact: true }).click();
  const switchTo = (role) => page.getByLabel('Switch demo role').selectOption('demo.' + role);
  await page.goto(base.href);
  await press('Try as Instructor');
  const note = 'Temporary grade feedback';
  await page.locator('[name=feedback]').fill(note);
  await press('Save private draft');
  await page.getByText('Private grade draft saved.').waitFor();
  await press('Publish grade');
  await page.getByText('Grade published.').waitFor();
  await switchTo('author');
  await page.getByRole('link', { name: 'My grade', exact: true }).click();
  await page.getByText(note).waitFor();
  await page.reload();
  await page.getByText('Your published grade').waitFor();
  assert.equal(await page.getByText(note).count(), 0);
  await switchTo('reviewer');
  await page.locator('iframe[src^="blob:"]').waitFor();
  await switchTo('admin');
  await page.getByRole('heading', { name: 'User Accounts' }).waitFor();
  await press('Reset demo');
  await page.getByRole('heading', { name: 'Try ProView' }).waitFor();
  assert.deepEqual(issues, []);
  console.log('Four roles, grade publication, refresh, PDF, reset and static requests passed.');
} finally {
  await browser.close();
}
