// Opens every page: for each one, what went wrong.
'use strict';

const { run } = require('./lib');

run(JSON.parse(process.env.BROWSER_TEST).user, async (page, input, problems, settled) => {
  const result = {};
  for (const [name, url] of Object.entries(input.pages)) {
    problems.length = 0;
    await page.goto(input.base + url);
    await page.waitForLoadState('load');
    await settled();

    const found = [...problems];
    const app = page.locator('#app');
    if (await app.count()) {
      if (!(await app.innerText()).trim()) found.push('the page drew nothing');
    }
    for (const text of await page.locator('.notification.is-danger, article.message.is-danger').allInnerTexts()) {
      found.push('message: ' + text.replace(/\s+/g, ' ').slice(0, 200));
    }
    result[name] = found.slice(0, 5);
  }
  return result;
});
