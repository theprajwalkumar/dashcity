import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'

const url = process.argv[2] || 'http://localhost:5182/'
const errors = []
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
const shot = (p, name) => p.screenshot({ path: `verification/${name}.jpg`, quality: 94 })
async function open(viewport, touch) {
  const p = await browser.newPage({ viewport, isMobile: touch, hasTouch: touch })
  p.on('pageerror', e => errors.push(e.message))
  p.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await p.goto(url)
  await p.waitForSelector('#start:visible, #loading button')
  assert.deepEqual(errors.slice(0, 3), [])
  return p
}
async function desktop() {
  const p = await open({ width: 1440, height: 900 }, false)
  await shot(p, 'desktop')
  await p.click('#help')
  await p.click('#resume')
  await p.click('#sound')
  await p.click('#sound')
  await p.click('#start')
  await p.keyboard.down('w')
  await p.waitForFunction(() => parseInt(document.querySelector('#waypoint b').textContent) < 41)
  await shot(p, 'racing')
  await p.waitForFunction(() => document.querySelector('#time').textContent > '00:06')
  await p.keyboard.up('w')
  await p.keyboard.press('p')
  assert.match(await p.locator('dialog').innerText(), /race paused/i)
  await p.click('#resume')
  await p.keyboard.down('w')
  await p.keyboard.down('Shift')
  await p.waitForFunction(() => document.querySelector('#time').textContent > '00:09')
  await p.keyboard.press('v')
  await p.keyboard.down('a')
  await p.waitForTimeout(430)
  await p.keyboard.up('a')
  await p.keyboard.up('Shift')
  await p.waitForFunction(() => document.querySelector('#time').textContent > '00:11')
  await p.keyboard.press('v')
  await p.keyboard.down('d')
  await p.waitForTimeout(560)
  await p.keyboard.up('d')
  await p.keyboard.down('Shift')
  await p.waitForFunction(() => document.body.dataset.state === 'results', undefined, { timeout: 110000 })
  await p.keyboard.up('w')
  await p.keyboard.up('Shift')
  await p.waitForSelector('dialog[open]')
  const summary = await p.locator('dialog').innerText()
  await shot(p, 'results')
  await p.click('#resume')
  await p.click('#pause')
  await p.click('#home')
  await p.waitForSelector('#start')
  assert.ok((await p.evaluate(() => localStorage.getItem('dash-best-0'))) > 0)
  await p.close()
  return summary
}
async function mobile() {
  const p = await open({ width: 390, height: 844 }, true)
  await shot(p, 'mobile')
  await p.tap('#kit button:nth-child(2)')
  await p.tap('#next')
  await p.setViewportSize({ width: 844, height: 390 })
  await p.waitForFunction(() => document.querySelector('#city').width > document.querySelector('#city').height)
  await shot(p, 'bridge')
  await p.tap('#next')
  await p.setViewportSize({ width: 390, height: 844 })
  await p.waitForFunction(() => document.querySelector('#city').width < document.querySelector('#city').height)
  await shot(p, 'market')
  await p.tap('#start')
  await p.waitForFunction(() => parseInt(document.querySelector('#speed').textContent) > 42)
  await p.tap('[data-key="a"]')
  await p.tap('[data-key="shift"]')
  await p.waitForFunction(() => parseInt(document.querySelector('#speed').textContent) > 68)
  await shot(p, 'touch')
  await p.tap('#pause')
  await p.tap('#retry')
  await p.tap('#pause')
  await p.tap('#home')
  await p.tap('#next')
  await p.setViewportSize({ width: 320, height: 568 })
  await p.waitForFunction(() => document.querySelector('#city').width === 320)
  await shot(p, 'small')
  await p.close()
}
try {
  const [result] = await Promise.all([desktop(), mobile()])
  assert.deepEqual(errors.slice(0, 3), [])
  const files = ['index.html', 'style.css', 'package-lock.json', ...readdirSync('.').filter(n => n.endsWith('.js')),
    ...readdirSync('public/art').map(n => `public/art/${n}`)]
  const sha256 = Object.fromEntries(files.map(f => [f, createHash('sha256').update(readFileSync(f)).digest('hex')]))
  const checks = {
    browser: `Chrome ${browser.version()}`, result,
    desktop: '1440x900: launch, help, audio toggle, full Marine Drive race, steering, pause/resume, boost, switch view, results, saved best, replay and exit.',
    emulatedTouch: '390x844, 844x390, 320x568: route and kit switching, Colaba start, steering and boost taps, retry, exit.',
    errors, sha256,
  }
  writeFileSync('verification/checks.json', JSON.stringify(checks, null, 2) + '\n')
  console.log(result)
} finally {
  await browser.close()
}
