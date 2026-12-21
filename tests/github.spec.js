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
	const book = section.locator(".github__grid");
	await expect(cat).toHaveCSS("opacity", "0");
	await book.hover();
	await expect(cat).toHaveCSS("opacity", "1");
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
	await expect(cat.locator("img")).toHaveAttribute("src", /#alfred$/);
	await repos.last().hover();
	await expect(cat.locator("img")).toHaveAttribute("src", /#curious$/);
	await repos.last().evaluate(link => {
		window.scrollBy({ top: link.getBoundingClientRect().top - 160, behavior: "instant" });
	});
	await repos.last().hover();
	await expect(speech).toContainText("a-repo-with-a-long-name");
	await expect(cat).not.toBeInViewport();
	await expect(speech).not.toBeInViewport();
	await page.keyboard.press("Escape");
	await expect(speech).toBeHidden();
	await expect(cat.locator("img")).toHaveAttribute("src", /github-cat\.svg$/);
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

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await book.hover();
	await cat.click();
	for (const width of [1440, 390]) {
		await page.setViewportSize({ width, height: 720 });
		await book.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
		await expect(book).toHaveClass(/on-side/);
		await expect.poll(async () => {
			const box = await book.boundingBox();
			const button = await cat.boundingBox();
			return Math.abs(button.x + button.width / 2 - box.x - box.width);
		}).toBeLessThan(4);
		await expect(cat).toBeInViewport({ ratio: 0.95 });
		await section.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
		await expect(book).not.toHaveClass(/on-side/);
		await book.hover();
		await expect(cat).toHaveCSS("opacity", "1");
		await page.mouse.move(0, 0);
		await expect(cat).toHaveCSS("opacity", "0");
	}

	await page.setViewportSize({ width: 1440, height: 1000 });
	await expect.poll(async () => {
		await section.evaluate(el => el.scrollIntoView({ block: "start", behavior: "instant" }));
		return (await book.boundingBox()).y;
	}).toBeGreaterThan(210);
	await expect(book).not.toHaveClass(/on-side/);
	const days = section.locator(".gh-cell");
	for (const [index, date] of [[0, "1 Jan"], [145, "26 May"]]) {
		const day = days.nth(index);
		await day.hover();
		await expect(speech).toHaveText(`${date} 2025: 1 contribution`);
		await expect.poll(async () => {
			const cell = await day.boundingBox();
			const button = await cat.boundingBox();
			return Math.abs(button.x + button.width / 2 - cell.x - cell.width / 2);
		}).toBeLessThan(5);
	}
});
