const { test, expect } = require('@playwright/test')
const { AxeBuilder } = require('@axe-core/playwright')

async function checkAccessibility(page) {
	const { violations } = await new AxeBuilder({ page }).analyze()
	expect(violations.map(v => [v.id, v.nodes.map(n => n.target)])).toEqual([])
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(page.viewportSize().width)
}

const diary = {
	name: 'diary.csv',
	mimeType: 'text/csv',
	buffer: Buffer.from('Watched Date\n2024-02-29\n2024-02-29\n2022-01-01\n')
}

for (const width of [1200, 390]) {
	test.describe(width + 'px viewport', () => {
		test.use({ viewport: { width, height: 800 } })

		test('profile errors, partial results and keyboard access to daily links', async ({ page }) => {
			await page.route('**/api?*', route => route.fulfill({
				json: { partial: true, source: 'rss', data: { 2024: { '2/28': 1 } } }
			}))
			await page.goto('/')
			await checkAccessibility(page)
			const username = page.getByLabel('Letterboxd username or link')
			await username.fill('bad!')
			await username.press('Enter')
			await expect(username).toBeFocused()
			await expect(username).toHaveAttribute('aria-invalid', 'true')
			await expect(username).toHaveAccessibleDescription(/Enter a valid Letterboxd username/)
			await username.fill('holopollock')
			await username.press('Enter')
			await expect(page.getByRole('status')).toContainText('1 film in 2024 (partial). Only recent watches')
			await expect(page.getByRole('status')).toHaveCSS('width', '1px')
			await expect(username).not.toHaveAttribute('aria-invalid')
			await checkAccessibility(page)

			const february = page.getByRole('button', { name: 'Feb 1 film' })
			await february.press('Enter')
			const dialog = page.getByRole('dialog', { name: 'February 2024' })
			await expect(dialog).toBeVisible()
			await expect(dialog.getByRole('radio', { name: /February 28, 2024, 1 film/ })).toBeFocused()
			await page.keyboard.press('ArrowRight')
			const leapDay = dialog.getByRole('radio', { name: 'Thursday, February 29, 2024, No data' })
			await expect(leapDay).toBeFocused()
			await expect(leapDay).toBeChecked()
			await page.keyboard.press('Tab')
			const link = dialog.getByRole('link', { name: /February 29, 2024/ })
			await expect(link).toBeFocused()
			await expect(link).toHaveAttribute('href', 'https://letterboxd.com/holopollock/diary/films/for/2024/02/29/')
			await checkAccessibility(page)
			await page.keyboard.press('Escape')
			await expect(february).toBeFocused()
			await page.getByRole('button', { name: /Dec No data/ }).press('Tab')
			if (width === 1200) {
				await expect(page.getByRole('link', { name: 'Film Frequency', exact: true })).toBeFocused()
				await page.locator('svg.graph rect').first().hover()
				await expect(page.getByRole('tooltip')).toContainText('January 1, 2024, No data')
			} else {
				await expect(page.getByRole('link', { name: 'Export from Letterboxd' })).toBeFocused()
			}
		})

		test('local import, empty years, saved diary and focus recovery', async ({ page }) => {
			await page.route('**/api?*', route => route.fulfill({
				json: { entries: [{ id: 'example', date: '2024-02-29' }] }
			}))
			await page.goto('/')
			const picker = page.getByLabel(/Choose a file, Letterboxd/)
			await picker.setInputFiles({ ...diary, buffer: Buffer.from('invalid') })
			await expect(picker).toHaveAccessibleDescription(/No usable watch dates/)
			await picker.setInputFiles(diary)
			const heading = page.getByRole('heading', { name: '2 films in 2024' })
			await expect(heading).toBeVisible()
			if (width === 390) {
				await expect(heading).toBeFocused()
				await expect(page.getByRole('status')).toHaveText('3 watches imported')
			} else {
				await expect(page.getByRole('status')).toHaveText('3 watches imported. 2 films in 2024')
			}
			await expect(page.getByRole('alert')).toHaveCount(0)
			await checkAccessibility(page)
			await page.getByLabel('Year').selectOption('2023')
			await expect(page.getByRole('status')).toContainText('0 films in 2023')
			await page.getByRole('button', { name: 'Feb 0 films' }).press('Enter')
			await expect(page.getByRole('radio', { name: /February 1, 2023, 0 films/ })).toBeFocused()
			await expect(page.getByRole('dialog').getByRole('link')).toHaveCount(0)
			await page.keyboard.press('Escape')

			const sync = page.getByLabel('Letterboxd username for updates')
			await sync.fill('example')
			await sync.press('Enter')
			await expect(page.getByRole('button', { name: 'Check now' })).toBeFocused()
			await page.getByRole('button', { name: 'Forget saved diary' }).press('Enter')
			await expect(page.getByLabel('Letterboxd username or link')).toBeFocused()
		})
	})
}

test('a rejected replacement keeps the local graph and never calls the lookup API', async ({ page }) => {
	const { zipSync } = require('fflate')
	const requests = []
	await page.route('**/api?*', route => {
		requests.push(route.request().url())
		return route.abort()
	})
	await page.goto('/')
	const picker = page.locator('input[type=file]')
	await picker.setInputFiles({
		name: 'export.zip',
		mimeType: 'application/zip',
		buffer: Buffer.from(zipSync({ 'diary.csv': diary.buffer }))
	})
	const heading = page.getByRole('heading', { name: '2 films in 2024' })
	await expect(heading).toBeVisible()
	await picker.setInputFiles({ ...diary, buffer: Buffer.from('Watched Date\n2025-01-01\n2025-02-29') })
	await expect(picker).toHaveAccessibleDescription(/No usable watch dates/)
	await expect(heading).toBeVisible()
	expect(requests).toEqual([])
})
