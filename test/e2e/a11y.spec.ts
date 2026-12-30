import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test('/ has no axe violations', async ({ page }) => {
    await page.goto('/')
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
})

test('/grants/ has no axe violations', async ({ page }) => {
    await page.goto('/grants/')
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
})

test('the invalid signup form has no axe violations', async ({ page }) => {
    await page.goto('/')
    await page.locator('#signup-submit').click()
    await expect(page.locator('#signup-email')).toBeFocused()

    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
})

test('an event permalink page has no axe violations', async ({ page }) => {
    await page.clock.setFixedTime(new Date('2030-01-01T12:00:00'))
    await page.goto('/events/2027-01-08-gameboy-loops-soundry/')
    await expect(page.locator('#past-event-message')).toBeVisible()
    const results = await new AxeBuilder({ page }).analyze()
    expect(results.violations).toEqual([])
})
