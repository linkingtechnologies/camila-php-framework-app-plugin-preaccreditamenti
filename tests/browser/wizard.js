// The pre-accreditation of an event, in two steps: the only organization of the test, then its
// volunteer, vehicle and equipment. With input.accredit they are ticked for the first shift and
// the summary is read; without, they are unticked.
'use strict';

const { run } = require('./lib');

run('admin1', async (page, input, problems, settled) => {
  const click = async (locator) => {
    await locator.click();
    await settled();
  };
  const button = (name) => page.getByRole('button', { name });

  await page.goto(input.base + 'index.php?dashboard=pre-accreditations-manager&custom=' + input.event);
  await page.waitForLoadState('load');
  await settled();
  await click(button(/Modifica preaccreditamento/));
  await click(button(/Continua/));

  for (const tab of [1, 2, 3]) {
    await click(page.locator(`#app .tabs li:nth-child(${tab}) a`));
    const row = page.locator('#app tbody tr').first();
    // the first checkbox of a row is its first shift
    const shift = row.locator('input[type=checkbox]').first();
    if (input.accredit) {
      await shift.check();
      await row.locator('select').first().selectOption({ label: 'OPERATORE RADIO' });
    } else {
      await shift.uncheck();
    }
    await settled();
  }
  await click(button(/^\s*Salva/));
  // saving reloads the page
  await page.waitForLoadState('load');
  await settled();

  await page.goto(input.base + 'index.php?dashboard=pre-accreditations-summary&custom=' + input.event);
  await page.waitForLoadState('load');
  await settled();
  const summary = (await page.locator('#app').innerText()).replace(/\s+/g, ' ').slice(0, 600);
  let file = null;
  if (input.accredit) {
    const [download] = await Promise.all([page.waitForEvent('download'), button(/Esporta in Excel/).click()]);
    await download.saveAs(input.xlsx);
    file = download.suggestedFilename();
  }
  return { summary, file, problems: problems.slice(0, 5) };
});
