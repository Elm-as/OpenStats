import { test, expect } from '@playwright/test';
import {
  captureVisual,
  initSnapSession,
  trackRuntimeErrors,
  type ThemeMode,
} from './workspace-session';

const THEMES: readonly ThemeMode[] = ['light', 'dark'];

for (const theme of THEMES) {
  test.describe(`Canvas Nodal & Palette Ctrl+K [${theme}]`, () => {
    test('canvas (/canvas): modèle Analyse des Ventes, minimap, contrôles & exécution', async ({ page }) => {
      const tracker = trackRuntimeErrors(page);
      await initSnapSession(page, { theme, density: 'compact', datasetId: '74d95f9f' });
      await page.goto('/canvas?dataset=74d95f9f');

      await page.getByRole('button', { name: /Partir d’un gabarit/i }).click();
      await page.getByText('Analyse des Ventes').first().click();

      await expect
        .poll(async () => page.locator('.react-flow__node').count(), { timeout: 15_000 })
        .toBeGreaterThanOrEqual(5);
      await expect
        .poll(async () => page.locator('.react-flow__edge').count(), { timeout: 15_000 })
        .toBeGreaterThanOrEqual(4);

      await expect(page.locator('.react-flow__minimap')).toBeVisible();
      await expect(page.locator('.react-flow__controls')).toBeVisible();

      await page.getByRole('button', { name: /^Exécuter$/i }).click();
      await expect(page.getByRole('button', { name: /^Exécuter$/i })).toBeEnabled({ timeout: 60_000 });
      await expect(page.getByText(/En cours\.\.\.|En cours…/i)).toHaveCount(0);
      await expect(page.locator('.react-flow__node .animate-spin')).toHaveCount(0);
      await expect(page.getByText('Résultat prêt').first()).toBeVisible({ timeout: 15_000 });

      await captureVisual(page, `08-canvas-${theme}.png`);
      tracker.assertClean();
    });

    test('palette de commandes Ctrl+K: ouverture, filtre et fermeture', async ({ page }) => {
      const tracker = trackRuntimeErrors(page);
      await initSnapSession(page, { theme, density: 'compact', datasetId: '74d95f9f' });
      await page.goto('/');

      await expect(page.locator('table.ui-table tbody tr').first()).toBeVisible();
      await page.keyboard.press('Control+k');

      const dialog = page.getByRole('dialog', { name: 'Palette de commandes' });
      await expect(dialog).toBeVisible();

      const searchBox = dialog.getByRole('textbox', { name: 'Rechercher une commande' });
      await searchBox.fill('Canvas');
      await expect
        .poll(async () => dialog.locator('ul li button[data-index]').count())
        .toBeGreaterThanOrEqual(1);

      await captureVisual(page, `10-palette-ctrl-k-${theme}.png`);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      tracker.assertClean();
    });
  });
}
