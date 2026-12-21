const { test, expect } = require("./portfolio");

test("GitHub shows the full year and links to recent public repos", async ({ page }) => {
	const contributions = Array.from({ length: 365 }, (_, i) => ({
		date: new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10),
		count: 1,
		level: 1,
	}));
	await page.route("https://github-contributions-api.jogruber.de/**", route =>
		route.fulfill({ json: { contributions } }));
	await page.route("https://api.github.com/users/nauqh/repos**", route =>
		route.fulfill({ json: [
			{ name: "nauqh.github.io" },
			{ name: "a-repo-with-a-long-name", language: "Jupyter Notebook", description: "A < B", pushed_at: "2025-01-01" },
			{ name: "alfred", language: "Python", pushed_at: "2025-02-01" },
		] }));
	await page.goto("/");
	const section = page.locator("#github");
	const cat = section.getByRole("button", { name: /cat/ });
	await cat.click();
	await expect(cat).toHaveAccessibleName("Wake the cat");
	await expect(cat.locator("img")).toHaveAttribute("src", /#nap$/);
	await cat.press("Enter");
	await expect(cat).toHaveAccessibleName("Let the cat nap");
	await expect(cat.locator("img")).toHaveAttribute("src", /github-cat\.svg$/);

	const repos = section.locator(".github__repo");
	await expect(repos).toHaveCount(2);
	await expect(repos.first()).toHaveAttribute("href", "https://github.com/nauqh/alfred");
	await expect(repos.last()).toContainText("A < B");
	await expect(section.locator(".gh-cell")).toHaveCount(365);
	await expect(section.locator(".gh-stats")).toContainText("365 contributions");

	const speech = section.locator(".github__speech");
	await repos.first().hover();
	await expect(speech).toContainText("Discord queue");
	await repos.last().evaluate(link => link.scrollIntoView({ block: "start", behavior: "instant" }));
	await repos.last().hover();
	await expect(speech).toContainText("a-repo-with-a-long-name");
	await expect(cat).not.toBeInViewport();
	await expect(speech).not.toBeInViewport();
	await page.keyboard.press("Escape");
	await expect(speech).toBeHidden();
	await cat.focus();
	await page.keyboard.press("Tab");
	await page.keyboard.press("Tab");
	await expect(repos.first()).toBeFocused();
	await expect(speech).toContainText("Discord queue");
	await cat.click();
	await repos.first().hover();
	await expect(speech).toBeHidden();

	for (const width of [320, 390, 768, 960, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		const chart = section.locator(".gh-heat");
		expect(await chart.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
		expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
		const rows = await chart.locator(".gh-week").evaluateAll(weeks =>
			new Set(weeks.map(week => week.offsetTop)).size);
		expect(rows).toBe(2);
		const button = await cat.boundingBox();
		const stats = await section.locator(".github__stats").boundingBox();
		expect(button.y + button.height).toBeLessThan(stats.y);
		const index = await section.locator(".github__index").boundingBox();
		if (width < 960) {
			expect(index.y).toBeCloseTo(stats.y + stats.height, 0);
		} else {
			expect(index.x).toBeCloseTo(stats.x + stats.width, 0);
		}
	}
});
