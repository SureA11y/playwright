'use strict';

const test = require('node:test');
const assert = require('node:assert');
const playwright = require('playwright');
const bindingBase = require('@surea11y/binding-base');
const { A11yCoreBuilder } = require('../src/index.js');

const SLOT = '__surea11yEngine';
const PAGE = '<html lang="en"><head><title>t</title></head><body><main><img src="x.png"><button></button></main></body></html>';
const failIds = (results) => results.checksResults.filter((r) => r.outcome === 'fail').map((r) => r.ruleId).sort();

const cached = typeof bindingBase.createEngineDelivery === 'function';
const skip = cached ? false : 'needs @surea11y/binding-base 1.9 or later';

// A page served from a route, so it can carry response headers.
async function servePage(page, body, headers = {}) {
  await page.route('https://engine.test/**', (route) =>
    route.fulfill({ status: 200, contentType: 'text/html', headers, body: route.request().url().endsWith('/frame') ? PAGE : body })
  );
  await page.goto('https://engine.test/');
}

test('a second scan in the same document reuses the engine the first one left', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto('data:text/html,' + encodeURIComponent(PAGE));
    const first = await new A11yCoreBuilder({ page }).analyze();
    await page.evaluate((slot) => { window[slot].mark = 'kept'; }, SLOT);
    const second = await new A11yCoreBuilder({ page }).analyze();
    assert.strictEqual(await page.evaluate((slot) => window[slot].mark, SLOT), 'kept');
    assert.deepStrictEqual(failIds(second), failIds(first));
    assert.ok(failIds(first).includes('img-alt-present'));
  } finally {
    await browser.close();
  }
});

test('a navigation loads the engine again', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto('data:text/html,' + encodeURIComponent(PAGE));
    await new A11yCoreBuilder({ page }).analyze();
    await page.goto('data:text/html,' + encodeURIComponent(PAGE.replace('<button></button>', '')));
    assert.strictEqual(await page.evaluate((slot) => slot in window, SLOT), false);
    const results = await new A11yCoreBuilder({ page }).analyze();
    assert.deepStrictEqual(failIds(results).includes('button-name-present'), false);
    assert.ok(failIds(results).includes('img-alt-present'));
  } finally {
    await browser.close();
  }
});

test('an engine error keeps its code once the engine is cached', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto('data:text/html,' + encodeURIComponent(PAGE));
    await new A11yCoreBuilder({ page }).analyze();
    await assert.rejects(new A11yCoreBuilder({ page }).withRules(['img-alt-presnet']).analyze(), (err) => err.code === 'INVALID_RUN_ONLY');
  } finally {
    await browser.close();
  }
});

test('each frame of a .frames(true) scan gets its own engine', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    await servePage(page, PAGE.replace('</main>', '<iframe title="f" src="https://engine.test/frame"></iframe></main>'));
    await page.frames()[1].waitForLoadState();
    const results = await new A11yCoreBuilder({ page }).frames(true).analyze();
    assert.strictEqual(results.frames.length, 1);
    assert.ok(failIds(results.frames[0]).includes('img-alt-present'));
    for (const frame of page.frames()) assert.strictEqual(await frame.evaluate((slot) => slot in window, SLOT), true);
  } finally {
    await browser.close();
  }
});

for (const browserType of ['chromium', 'firefox', 'webkit']) {
  test(`a page whose CSP forbids eval is scanned in ${browserType}`, async () => {
    const browser = await playwright[browserType].launch();
    try {
      const page = await browser.newPage();
      await servePage(page, PAGE, { 'content-security-policy': "default-src 'self'; script-src 'self'" });
      const first = await new A11yCoreBuilder({ page }).analyze();
      const second = await new A11yCoreBuilder({ page }).analyze();
      assert.ok(failIds(first).includes('img-alt-present'));
      assert.deepStrictEqual(failIds(second), failIds(first));
    } finally {
      await browser.close();
    }
  });

  test(`a page that replaced eval is still scanned in ${browserType}`, async () => {
    const browser = await playwright[browserType].launch();
    try {
      const page = await browser.newPage();
      await page.goto('data:text/html,' + encodeURIComponent(PAGE));
      await page.evaluate(() => {
        const realEval = window.eval;
        // Playwright evaluates through the page's eval: only the engine loaded on its own is refused.
        window.eval = (code) =>
          typeof code === 'string' && /^\((function surea11yInPageScan|function \(run, toPayload\))/.test(code) ? null : realEval(code);
      });
      const results = await new A11yCoreBuilder({ page }).analyze();
      assert.ok(failIds(results).includes('img-alt-present'));
    } finally {
      await browser.close();
    }
  });
}


let ruleOutcomes = null;
try {
  ruleOutcomes = require('@surea11y/core/rule-outcomes');
} catch (e) {
  ruleOutcomes = null;
}
const skipGate = ruleOutcomes && typeof require('@surea11y/binding-base').A11yCoreBuilderBase.prototype.failGate === 'function'
  ? false
  : 'needs @surea11y/core 1.19 and @surea11y/binding-base 1.9 or later';
const GATE_PAGE = '<html lang="en"><head><title>t</title></head><body><main><img src="x.png"><button></button><input type="text"><a href="#"></a><div role="button">x</div><table><tr><td>1</td></tr></table><h3>h</h3><p style="color:#aaa;background:#fff">grey</p></main></body></html>';
const gateFails = (results) => results.checksResults.filter((r) => r.outcome === 'fail').map((r) => [r.ruleId, r.occurrences.length]).sort();

test('failGate(): the same fails as a full scan, with fewer rules run', { skip: skipGate }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto('data:text/html,' + encodeURIComponent(GATE_PAGE));
    const full = await new A11yCoreBuilder({ page }).analyze();
    const gated = await new A11yCoreBuilder({ page }).failGate().analyze();
    assert.deepStrictEqual(gateFails(gated), gateFails(full));
    assert.ok(gateFails(full).length > 0);
    assert.ok(gated.checksResults.length < full.checksResults.length);
  } finally {
    await browser.close();
  }
});

const skipPacks =
  typeof require('@surea11y/core/pack').packScriptRegistered === 'function' &&
  typeof bindingBase.A11yCoreBuilderBase.prototype._registerPacks === 'function'
    ? false
    : 'needs @surea11y/core 1.19 and @surea11y/binding-base 1.9 or later';

test('withPacks(): a second scan of the document does not send the packs again', { skip: skipPacks }, async () => {
  const pack = require('../examples/acme-policy-pack.js');
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto('data:text/html,' + encodeURIComponent(PAGE));
    const realEvaluate = page.mainFrame().evaluate.bind(page.mainFrame());
    let sent = 0;
    page.mainFrame().evaluate = (fn, arg) => {
      if (typeof fn === 'string' && fn.includes('@surea11y/core pack script')) sent += 1;
      return realEvaluate(fn, arg);
    };
    const first = await new A11yCoreBuilder({ page }).withPacks(pack).analyze();
    const second = await new A11yCoreBuilder({ page }).withPacks(pack).analyze();
    assert.strictEqual(sent, 1);
    assert.deepStrictEqual(second.engine.packs, first.engine.packs);
    assert.deepStrictEqual(failIds(second), failIds(first));
  } finally {
    await browser.close();
  }
});

test('a built-in the page breaks after the engine is kept still fails the scan with PAGE_BUILTINS_BROKEN', { skip }, async () => {
  const browser = await playwright.chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto('data:text/html,' + encodeURIComponent(PAGE));
    await new A11yCoreBuilder({ page }).analyze();
    assert.strictEqual(await page.evaluate((slot) => slot in window, SLOT), true);
    await page.evaluate(() => {
      // eslint-disable-next-line no-extend-native
      Array.prototype.filter = function () { return []; };
    });
    await assert.rejects(new A11yCoreBuilder({ page }).analyze(), (err) => err.code === 'PAGE_BUILTINS_BROKEN');
  } finally {
    await browser.close();
  }
});
