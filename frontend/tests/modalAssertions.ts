import { expect } from '@playwright/test'
import type { Locator } from '@playwright/test'

const VIEWPORT_WIDTH = 900
const VIEWPORT_HEIGHT = 700
const MODAL_MARGIN = 48

export async function expectCompactModal(modal: Locator, expectedWidth: number): Promise<void> {
  await expect(modal).toBeVisible()
  await expect.poll(async () => Math.round((await modal.boundingBox())?.width ?? 0)).toBe(expectedWidth)
  const box = await modal.boundingBox()
  expect(box).not.toBeNull()
  expect(box!.height).toBeLessThanOrEqual(VIEWPORT_HEIGHT - MODAL_MARGIN)
  expect(box!.x).toBeGreaterThan(0)
  expect(box!.x + box!.width).toBeLessThan(VIEWPORT_WIDTH)
  expect(box!.y).toBeGreaterThan(0)
  expect(box!.y + box!.height).toBeLessThan(VIEWPORT_HEIGHT)
}
