import { test, expect, type Page } from '@playwright/test';
import { initSnapSession, type ThemeMode } from './workspace-session';
import {
  assertNoBorderedTypeStatusPills,
  assertNoBreadcrumbsOrDoubleHeaders,
  assertNoCyberSlateLook,
  assertNoSpacedUppercaseLabels,
} from './presentation-assertions';

const THEMES: readonly ThemeMode[] = ['light', 'dark'];

async function verifyStudioWizard(page: Page, theme: ThemeMode): Promise<void> {
  await initSnapSession(page, { theme, density: 'compact', datasetId: 'ae41bcc3' });
  await page.goto('/analyzer?tab=studio&dataset=ae41bcc3');

  const main = page.locator('main');
  await main.getByRole('button', { name: /Voir toutes les analyses/i }).click();
  await main.locator('button', { hasText: /Séries temporelles \(ARIMA/i }).first().click();

  await assertNoBreadcrumbsOrDoubleHeaders(page);
  await assertNoBorderedTypeStatusPills(page);
  await assertNoSpacedUppercaseLabels(page);
  await assertNoCyberSlateLook(page);

  await expect(main.getByText(/Veuillez sélectionner/i)).toHaveCount(0);
  await main.getByRole('button', { name: /Exécuter l'analyse/i }).click();
  await expect(main.getByText(/Veuillez sélectionner/i).first()).toBeVisible();

  const formSection = main
    .locator('section, form')
    .filter({ has: page.getByRole('button', { name: /Exécuter l'analyse/i }) })
    .last();
  const formBox = await formSection.boundingBox();
  expect(formBox?.width ?? 999, 'Expected configure form column <= 640px').toBeLessThanOrEqual(660);

  const helpPanel = main
    .locator('aside, section, [data-testid="contextual-help"]')
    .filter({ hasText: /hypothèse|prérequis/i })
    .first();
  await expect(helpPanel, 'Expected contextual help panel (hypothèses/prérequis)').toBeVisible();
  const helpBox = await helpPanel.boundingBox();
  expect((helpBox?.x ?? 0) > (formBox?.x ?? 0), 'Contextual help panel must sit to the right of form').toBe(true);

  const stationarityTable = main.locator('table').filter({ hasText: /ordre/i }).first();
  await expect(stationarityTable).toBeVisible({ timeout: 15_000 });
  const thTexts = await stationarityTable.locator('thead th').allInnerTexts();
  const cols = thTexts.map((h) => h.trim().toLowerCase());
  expect(cols.some((h) => /variable/.test(h)), 'Stationarity table missing Variable column').toBe(true);
  expect(cols.some((h) => /ordre/.test(h)), 'Stationarity table missing Ordre column').toBe(true);
  expect(cols.some((h) => /\bp\b|p-val/.test(h)), 'Stationarity table missing p column').toBe(true);
  expect(await main.locator('.ui-tag').count(), 'Legacy StationarityBadge .ui-tag found').toBe(0);
}

async function verifyAnalyzerResults(page: Page, theme: ThemeMode): Promise<void> {
  await initSnapSession(page, { theme, density: 'compact', datasetId: '74d95f9f' });
  await page.goto('/analyzer?tab=overview&dataset=74d95f9f');

  const main = page.locator('main');
  await main.getByRole('button', { name: /Générer le Pipeline Personnalisé/i }).click();
  await main.getByRole('button', { name: /Lancer l'Exécution|Exécuter le Pipeline/i }).click();
  await expect(page).toHaveURL(/\/analyzer\/results/, { timeout: 60_000 });

  await assertNoBorderedTypeStatusPills(page);
  await assertNoSpacedUppercaseLabels(page);
  await assertNoCyberSlateLook(page);

  const hasTopRetour = await main.locator('button', { hasText: /^\s*Retour\s*$/i }).count();
  const hasNewAnalysis = await main.locator('button', { hasText: /Nouvelle analyse/i }).count();
  expect(hasTopRetour > 0 && hasNewAnalysis > 0, 'Stacked double header detected on /analyzer/results').toBe(false);

  await expect(main.locator('table').first()).toBeVisible();
  await main.locator('[role="tab"]', { hasText: /Corrélations|Modélisation/i }).first().click();
  const hasChart = await main.locator('.js-plotly-plot, svg').evaluateAll((els) =>
    els.some((el) => el.getBoundingClientRect().width >= 80 && el.getBoundingClientRect().height >= 40),
  );
  expect(hasChart, 'Expected Plotly/SVG chart inside /analyzer/results').toBe(true);

  const insightsTab = main.locator('[role="tab"]', { hasText: /Insights/i }).first();
  if (await insightsTab.isEnabled()) await insightsTab.click();
  const hasInterpretation = await main.locator('p').evaluateAll((ps) =>
    ps.some((p) => (p.textContent ?? '').trim().length >= 20),
  );
  expect(hasInterpretation, 'Expected interpretation sentence inside /analyzer/results').toBe(true);

  await main.locator('[role="tab"]', { hasText: /Rapport/i }).first().click();
  await expect(main.locator('button', { hasText: /PDF|DOCX|Exporter|Télécharger/i }).first()).toBeVisible();
}

async function verifyCanvasControlsTheme(page: Page, theme: ThemeMode): Promise<void> {
  await expect(page.locator('.react-flow__minimap')).toBeVisible();
  await expect(page.locator('.react-flow__controls')).toBeVisible();
  const bgs = await page.evaluate(() => {
    const mm = document.querySelector('.react-flow__minimap');
    const ctrl = document.querySelector('.react-flow__controls');
    const btn = document.querySelector('.react-flow__controls-button');
    return [mm, ctrl, btn].filter(Boolean).map((el) => getComputedStyle(el!).backgroundColor);
  });
  for (const bg of bgs) {
    const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
    if (!m || bg.endsWith(', 0)')) continue;
    const isDarkSurface = Number(m[1]) < 90 && Number(m[2]) < 90 && Number(m[3]) < 90;
    const isLightSurface = Number(m[1]) > 180 && Number(m[2]) > 180 && Number(m[3]) > 180;
    if (theme === 'dark') expect(isDarkSurface, `Dark canvas chrome too bright: ${bg}`).toBe(true);
    else expect(isLightSurface, `Light canvas chrome too dark: ${bg}`).toBe(true);
  }
}

async function verifyCanvasNodal(page: Page, theme: ThemeMode): Promise<void> {
  await initSnapSession(page, { theme, density: 'compact', datasetId: '74d95f9f' });
  await page.goto('/canvas?dataset=74d95f9f');

  await page.getByRole('button', { name: /Partir d’un gabarit/i }).click();
  await page.getByText('Analyse des Ventes').first().click();
  await expect
    .poll(async () => page.locator('.react-flow__node').count(), { timeout: 15_000 })
    .toBeGreaterThanOrEqual(5);

  await assertNoSpacedUppercaseLabels(page);
  await assertNoCyberSlateLook(page);

  const rawCategories = await page.locator('main aside h3').allInnerTexts();
  const normalized = rawCategories.map((c) => c.trim().toLowerCase());
  expect(normalized.length, `Expected 5 canvas categories, got ${JSON.stringify(rawCategories)}`).toBe(5);
  for (const expected of ['source', 'préparation', 'décrire', 'tests', 'modèles']) {
    expect(normalized.some((c) => c.includes(expected)), `Missing canvas category "${expected}"`).toBe(true);
  }

  const nodeBoxes = await page.locator('.react-flow__node').evaluateAll((nodes) =>
    nodes.map((n) => ({ width: Math.round(n.getBoundingClientRect().width), height: Math.round(n.getBoundingClientRect().height) })),
  );
  for (const box of nodeBoxes) {
    expect(box.width).toBeLessThanOrEqual(260);
    expect(box.height).toBeLessThanOrEqual(220);
  }
  const widths = nodeBoxes.map((b) => b.width);
  expect(Math.max(...widths) - Math.min(...widths), 'Expected fixed node widths').toBeLessThanOrEqual(20);

  const portMeta = await page.locator('.react-flow__handle').evaluateAll((handles) => ({
    count: handles.length,
    distinctColors: new Set(handles.map((h) => getComputedStyle(h).backgroundColor)).size,
    hasTypeAttr: handles.some((h) => Boolean(h.getAttribute('data-port-type') || h.getAttribute('title') || h.getAttribute('aria-label'))),
  }));
  expect(portMeta.count).toBeGreaterThanOrEqual(4);
  expect(portMeta.hasTypeAttr || portMeta.distinctColors > 1, 'Expected typed ports on canvas nodes').toBe(true);

  const edges = await page.locator('.react-flow__edge-path').evaluateAll((paths) =>
    paths.map((p) => ({ width: parseFloat(getComputedStyle(p).strokeWidth || '0'), filter: getComputedStyle(p).filter })),
  );
  expect(edges.length).toBeGreaterThan(0);
  for (const edge of edges) {
    expect(edge.width).toBeLessThanOrEqual(2.5);
    expect(edge.filter).toBe('none');
  }

  await verifyCanvasControlsTheme(page, theme);
  await page.getByRole('button', { name: /^Exécuter$/i }).click();
  await expect(page.getByRole('button', { name: /^Exécuter$/i })).toBeEnabled({ timeout: 60_000 });
  await expect(page.getByText('Résultat prêt').first()).toBeVisible();
}

for (const theme of THEMES) {
  test(`Tier 3 [${theme}] R4 Tests & Séries (/analyzer?tab=studio)`, async ({ page }) => {
    await verifyStudioWizard(page, theme);
  });

  test(`Tier 3 [${theme}] R4 Résultats (/analyzer/results)`, async ({ page }) => {
    await verifyAnalyzerResults(page, theme);
  });

  test(`Tier 3 [${theme}] R4 Canvas Nodal (/canvas)`, async ({ page }) => {
    await verifyCanvasNodal(page, theme);
  });
}
