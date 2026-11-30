import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import { expect } from '@playwright/test'

const require = createRequire(import.meta.url)
const axeSource = await fs.readFile(
  require.resolve('axe-core/axe.min.js'),
  'utf8',
)
const options = {
  runOnly: {
    type: 'tag',
    values: [
      'wcag2a',
      'wcag2aa',
      'wcag21a',
      'wcag21aa',
      'wcag22aa',
      'best-practice',
    ],
  },
  resultTypes: ['violations', 'incomplete'],
}

export async function auditPage(
  page,
  name,
  testInfo,
  { overlay = false } = {},
) {
  await page.evaluate(axeSource + ';void 0')
  const context = overlay
    ? { fromShadowDom: ['cognipace-overlay', '[data-cp-overlay-mode]'] }
    : documentContext
  const results = await page.evaluate(
    ({ context, options }) => window.axe.run(context, options),
    { context, options },
  )
  await assertAudit(name, results, testInfo)
  const headingLevels = await page.evaluate((overlay) => {
    const scope = overlay
      ? document.querySelector('cognipace-overlay').shadowRoot
      : document
    return [...scope.querySelectorAll('h1,h2,h3,h4,h5,h6')]
      .filter(
        (heading) =>
          heading.getClientRects().length > 0 &&
          getComputedStyle(heading).visibility !== 'hidden',
      )
      .map((heading) => ({
        level: Number(heading.tagName.slice(1)),
        text: heading.textContent,
      }))
  }, overlay)
  await testInfo.attach(`headings-${name}`, {
    body: JSON.stringify(headingLevels),
    contentType: 'application/json',
  })
  expect
    .soft(
      headingLevels.filter((heading) => heading.level === 1).length,
      `HEADING_GATE:${name}; embedded Markdown must preserve the surface outline`,
    )
    .toBe(overlay ? 0 : 1)
}

const documentContext = 'html'

export async function auditNative(popup, name, testInfo) {
  await popup.evaluate(axeSource + ';void 0')
  const results = await popup.evaluate(
    `axe.run(document, ${JSON.stringify(options)})`,
  )
  await assertAudit(name, results, testInfo)
}

async function assertAudit(name, results, testInfo) {
  await testInfo.attach(`axe-${name}`, {
    body: JSON.stringify(
      {
        name,
        engine: results.testEngine,
        violations: results.violations,
        incomplete: results.incomplete,
        humanReview:
          'Screen-reader and installed-extension smoke remain separate.',
      },
      null,
      2,
    ),
    contentType: 'application/json',
  })
  expect
    .soft(
      results.violations.map((violation) => ({
        id: violation.id,
        impact: violation.impact,
        nodes: violation.nodes.map((node) => ({
          target: node.target,
          summary: node.failureSummary,
        })),
      })),
      `AXE_GATE:${name}; no ignored rules or unreviewed exceptions`,
    )
    .toEqual([])
}
