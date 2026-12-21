const { test: base, expect } = require("@playwright/test");

// Keep the real CDN script tags and integrity checks, but serve locked npm files.
const scripts = new Map([
	["https://cdn.jsdelivr.net/npm/lenis@1.3.30/dist/lenis.min.js", "node_modules/lenis/dist/lenis.min.js"],
	["https://cdn.jsdelivr.net/npm/motion@15.0.2/dist/motion.js", "node_modules/motion/dist/motion.js"],
]);

const test = base.extend({
	page: async ({ page, baseURL }, use) => {
		const errors = [];
		page.on("pageerror", error => errors.push(error.message));

		await page.route("https://**/*", route => {
			const url = route.request().url();
			if (scripts.has(url)) {
				return route.fulfill({ path: scripts.get(url), headers: { "Access-Control-Allow-Origin": "*" } });
			}
			if (url.startsWith("https://fonts.googleapis.com/css2?")) {
				const fonts = {
					poppins: [300, 400, 500, 600, 800, "400-italic", "800-italic"],
					"shantell-sans": [300, 400, 500],
				};
				const body = Object.entries(fonts).flatMap(([family, weights]) =>
					weights.map(weight => `@import url("${baseURL}/node_modules/@fontsource/${family}/latin-${weight}.css");`)
				).join("\n");
				return route.fulfill({ contentType: "text/css", body });
			}
			if (route.request().resourceType() === "script") errors.push("Unmapped script: " + new URL(url).pathname);
			return route.abort();
		});
		await use(page);
		expect(errors, "Uncaught browser errors").toEqual([]);
	},
});

module.exports = { test, expect };
