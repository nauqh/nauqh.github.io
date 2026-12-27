const { test, expect } = require("@playwright/test");

const errors = [];

test.beforeEach(async ({ page }) => {
	errors.length = 0;
	page.on("pageerror", error => errors.push(error.message));
	// The network below the story needs d3 from a CDN, so only the story runs here.
	await page.route(/^https:/, route => route.abort());
	await page.route("**/network.js", route => route.fulfill({ contentType: "text/javascript", body: "" }));
	await page.goto("/visualisation.html");
	await expect(page.locator(".numbers tbody tr")).toHaveCount(11);
});

test.afterEach(() => expect(errors, "Uncaught browser errors").toEqual([]));

test("Page Down plays the story one drawing at a time", async ({ page }) => {
	const steps = page.locator(".step");
	const drawings = new Set();
	for (let i = 0; i < 16; i++) {
		if (i) await page.keyboard.press("PageDown");
		await expect(steps.nth(i)).toHaveClass(/is-on/);
		drawings.add(await page.locator(".stage__art").evaluate(canvas => canvas.toDataURL()));
		// The big figure is hidden from screen readers, which get this heading instead.
		if (i) expect((await page.locator(".figure").textContent()).trim()).toBe(await steps.nth(i).locator("h3").textContent());
	}
	await expect(steps).toHaveCount(16);
	// The cover comes back once, when the record is wound up again.
	expect(drawings.size).toBe(15);
});

test("the numbers in the story match the data", async ({ page }) => {
	const [head, ...rows] = await page.locator(".numbers tr").evaluateAll(all => all.map(row => [...row.cells].map(cell => cell.textContent)));
	const cell = (decade, column) => rows.find(row => row[0] === decade)[head.indexOf(column)];
	const number = (decade, column) => Number(cell(decade, column).replace(",", "").replace("\u2212", "-"));
	const story = (await page.locator(".steps").textContent()).replace(/\s+/g, " ");
	const total = rows.reduce((sum, [decade]) => sum + number(decade, "Songs"), 0);

	for (const words of [
		`${total.toLocaleString("en")} songs, drawn as one long groove`,
		`The 1920s left ${cell("1920s", "Songs")} of them`,
		`That is ${cell("2010s", "Songs")} songs in ten years`,
		`${cell("1920s", "Genres")} genres`,
		`${cell("2010s", "Genres")} genres`,
		`from ${number("1920s", "Beats a minute").toFixed()} to ${number("2010s", "Beats a minute").toFixed()} a minute`,
		`The 2010s are ${(number("2010s", "Loudness, dB") - number("1920s", "Loudness, dB")).toFixed()} decibels above the 1920s`,
		`At ${(number("1970s", "Acousticness") * 100).toFixed()} percent acoustic, the 1970s`,
		`${cell("1980s", "Beats a minute")} waves a turn`,
		`These are ${cell("1920s", "Artists")} artists from the 1920s. All ${cell("1920s", "Threads")} threads`,
		`By the 1950s there are ${cell("1950s", "Threads")}`,
		`${cell("2010s", "Threads")} threads`,
	]) expect(story).toContain(words);

	const turns = ["1950s", "1980s", "2010s"].map(decade => Math.round(number(decade, "Turns")));
	expect(turns, "almost seven, nineteen and thirty-three turns").toEqual([7, 19, 33]);
});
