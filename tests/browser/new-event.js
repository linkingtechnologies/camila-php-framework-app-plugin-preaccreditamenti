// "Nuovo evento" from the home: one service and one shift.
'use strict';

const { run } = require('./lib');

run('admin1', async (page, input, problems, settled) => {
  await page.goto(input.base + 'index.php?dashboard=home');
  await page.waitForLoadState('load');
  await settled();
  await page.getByRole('link', { name: /Nuovo evento/ }).click();
  await page.waitForLoadState('load');
  await settled();

  const form = page.locator('.modal.is-active');
  // code, name, service to add, shift to add
  const texts = form.locator('input[type=text]');
  await texts.nth(1).fill(input.name);
  await form.locator('input[type=date]').first().fill(input.start);
  await form.locator('input[type=date]').nth(1).fill(input.end);
  const add = form.getByRole('button', { name: /Aggiungi/ });
  await texts.nth(2).fill('OPERATORE RADIO');
  await add.first().click();
  await texts.nth(3).fill('SABATO');
  await add.nth(1).click();
  await form.getByRole('button', { name: /Crea evento/ }).click();
  // once saved, the application reloads itself on the new event
  await page.waitForURL(/custom=\d+/, { timeout: 30000 }).catch(() => {
    problems.push('the event page did not open');
  });
  await settled();
  const shown = await page.locator('#app').innerText();
  if (problems.length) problems.push('on screen: ' + shown.replace(/\s+/g, ' ').slice(0, 600));
  return { problems: problems.slice(0, 5) };
});
