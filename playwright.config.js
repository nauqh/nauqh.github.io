const { existsSync } = require("node:fs");
const { defineConfig } = require("@playwright/test");

// Support a repo-local browser install without changing other projects' caches.
if (existsSync("node_modules/playwright-core/.local-browsers")) {
	process.env.PLAYWRIGHT_BROWSERS_PATH ??= "0";
}

const port = Number(process.env.PW_PORT || 4174);
const baseURL = `http://127.0.0.1:${port}`;

module.exports = defineConfig({
	testDir: "./tests",
	outputDir: `test-results/${port}`,
	forbidOnly: !!process.env.CI,
	updateSnapshots: "none",
	workers: 2,
	reporter: "list",
	use: {
		baseURL,
		reducedMotion: "reduce",
		screenshot: "only-on-failure",
		trace: "retain-on-failure",
	},
	webServer: {
		command: "npm run dev -- --quiet",
		env: { HOST: "127.0.0.1", PORT: String(port) },
		url: baseURL,
		reuseExistingServer: false,
	},
});
