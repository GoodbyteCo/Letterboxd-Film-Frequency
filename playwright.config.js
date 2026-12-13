const { defineConfig } = require('@playwright/test')

const baseURL = 'http://127.0.0.1:5189'

module.exports = defineConfig({
	testDir: './e2e',
	use: {
		baseURL,
		launchOptions: { executablePath: process.env.CHROMIUM_PATH }
	},
	webServer: {
		command: 'npm run dev -- --host 127.0.0.1 --port 5189 --strictPort',
		url: baseURL
	}
})
