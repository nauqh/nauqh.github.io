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
	const speech = section.locator(".github__speech");
	const look = cat.locator(".cat__look.is-on");
	const book = section.locator(".github__grid");
	await expect(cat).toBeEnabled();
	await expect(cat).toHaveCSS("opacity", "1");

	const repos = section.locator(".github__repo");
	await expect(repos).toHaveCount(2);
	await expect(repos.first()).toHaveAttribute("href", "https://github.com/nauqh/alfred");
	await expect(repos.last()).toContainText("A < B");
	await expect(section.locator(".gh-cell")).toHaveCount(365);
	await expect(section.locator(".gh-stats")).toContainText("365 contributions");

	await expect(speech).toContainText("Pick a repo");
	await expect(look).toHaveCount(0);
	await repos.first().hover();
	await expect(speech).toContainText("Discord queue");
	await expect(look).toHaveAttribute("data-look", "alfred");
	await repos.last().hover();
	await expect(speech).toContainText("a-repo-with-a-long-name");
	await expect(look).toHaveAttribute("data-look", "curious");
	await page.keyboard.press("Escape");
	await expect(speech).toContainText("Pick a repo");
	await expect(look).toHaveCount(0);

	// Without hover, the cat itself walks through the repos and wraps around.
	await cat.focus();
	for (const comment of ["Discord queue", "a-repo-with-a-long-name", "Discord queue"]) {
		await cat.press("Enter");
		await expect(speech).toContainText(comment);
	}
	await expect(repos.first()).toHaveClass(/is-picked/);
	await page.keyboard.press("Tab");
	await expect(repos.first()).toBeFocused();
	await expect(speech).toContainText("Discord queue");
	await page.keyboard.press("Tab");
	await expect(speech).toContainText("a-repo-with-a-long-name");

	for (const width of [320, 390, 768, 960, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		const chart = section.locator(".gh-heat");
		expect(await chart.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
		expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
		const rows = await chart.locator(".gh-week").evaluateAll(weeks =>
			new Set(weeks.map(week => week.offsetTop)).size);
		expect(rows).toBe(2);
		const stats = await section.locator(".github__stats").boundingBox();
		const index = await section.locator(".github__index").boundingBox();
		if (width < 960) {
			expect(index.y).toBeCloseTo(stats.y + stats.height, 0);
		} else {
			expect(index.x).toBeCloseTo(stats.x + stats.width, 0);
		}

		// The cat stays on the ledge, clear of its bubble, and no comment moves the list.
		const tops = new Set();
		for (const repo of await repos.all()) {
			await repo.hover();
			tops.add(await repos.first().evaluate(el => Math.round(el.offsetTop)));
			const [button, bubble, ledge] = await Promise.all([cat, speech, section.locator(".github__host")]
				.map(el => el.boundingBox()));
			expect(button.x + button.width).toBeLessThanOrEqual(ledge.x + ledge.width + 1);
			expect(Math.abs(button.y + button.height - ledge.y - ledge.height)).toBeLessThan(15);
			expect(bubble.x + bubble.width <= button.x || bubble.y + bubble.height <= button.y).toBe(true);
			expect(bubble.y).toBeGreaterThanOrEqual(ledge.y - 1);
		}
		expect(tops.size).toBe(1);
	}

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 1440, height: 1000 });
	const pupils = cat.locator(".cat__pupils");
	await section.locator(".gh-cell").nth(145).hover();
	await expect(pupils).toHaveAttribute("transform", /translate\(-/);
	await expect(page.locator(".cursor-tag")).toContainText("26 May 2025: 1 contribution");
	await repos.first().hover();
	await expect(look).toHaveAttribute("data-look", "alfred");
	await expect(cat).not.toHaveClass(/is-ducked/);
	await page.mouse.move(0, 0);
	await expect(pupils).not.toHaveAttribute("transform");
});

test("the GitHub cat stays asleep when GitHub is unavailable", async ({ page }) => {
	await page.goto("/");
	const cat = page.locator(".github__cat");
	await expect(page.locator(".github__speech")).toContainText("staying in bed");
	await expect(cat).toBeDisabled();
	await expect(cat.locator(".cat__nap")).toBeVisible();
	await expect(cat.locator(".cat__eyes")).toBeHidden();
});
