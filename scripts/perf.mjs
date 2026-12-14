// Usage: npm run build && npm run preview, then: node scripts/perf.mjs http://localhost:4173/ <label>
// Measures load time and frame rate on a desktop and on an emulated low-end phone.
import { chromium, devices } from '@playwright/test';
import { readFileSync } from 'node:fs';
const [, , base, label] = process.argv;
const fakeYoutube = readFileSync(new URL('../e2e/fake-youtube.js', import.meta.url), 'utf8');

const counter = () => {
  const stamps = [];
  const raf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      stamps.push(performance.now());
      cb(t);
    });
  window.__frames = stamps;
  window.__lcp = 0;
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) window.__lcp = e.startTime;
  }).observe({ type: 'largest-contentful-paint', buffered: true });
};
const fps = (stamps, from, to) => {
  const s = stamps.filter((t) => t >= from && t <= to);
  if (s.length < 2) return { fps: 0, p95: 0 };
  const gaps = s
    .slice(1)
    .map((t, i) => t - s[i])
    .sort((a, b) => a - b);
  return {
    fps: +(((s.length - 1) * 1000) / (s.at(-1) - s[0])).toFixed(1),
    p95: +gaps[Math.floor(gaps.length * 0.95)].toFixed(1),
  };
};

async function run(name, launchArgs, contextOpts, throttle) {
  const browser = await chromium.launch({ args: launchArgs });
  const context = await browser.newContext(contextOpts);
  const page = await context.newPage();
  await page.addInitScript(counter);
  await page.route('https://www.youtube.com/iframe_api', (r) =>
    r.fulfill({ contentType: 'text/javascript', body: fakeYoutube }),
  );
  if (throttle) {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  await page.goto(base, { waitUntil: 'load' });
  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType('navigation')[0];
    return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd) };
  });
  await page.waitForTimeout(2500);
  const ready = await page.evaluate(() => {
    const m = performance.getEntriesByName('flip-side:first-frame')[0];
    return { lcp: Math.round(window.__lcp), firstFrame: m ? Math.round(m.startTime) : null };
  });
  const now = () => page.evaluate(() => performance.now());
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  const p0 = await now();
  await page.keyboard.press('Enter');
  await page.waitForTimeout(3000);
  const p1 = await now();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.body.dataset.deck === 'playing', null, {
    timeout: 60000,
  });
  await page.waitForTimeout(1500);
  const q0 = await now();
  await page.waitForTimeout(3000);
  const q1 = await now();
  const stamps = await page.evaluate(() => window.__frames);
  const out = {
    profile: name,
    ...nav,
    ...ready,
    pick: fps(stamps, p0, p1),
    playing: fps(stamps, q0, q1),
  };
  await browser.close();
  return out;
}

const results = [];
for (let i = 0; i < 2; i++) {
  results.push(
    await run(
      'desktop',
      ['--use-gl=angle', '--enable-gpu'],
      { viewport: { width: 1280, height: 800 } },
      false,
    ),
  );
  results.push(
    await run(
      'mobile low-end',
      ['--use-angle=swiftshader', '--use-gl=angle'],
      { ...devices['Pixel 7'] },
      true,
    ),
  );
}
console.log(label);
for (const r of results) console.log(JSON.stringify(r));
