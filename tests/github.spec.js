const { test, expect } = require("./portfolio");

const contributions = Array.from({ length: 365 }, (_, i) => ({
	date: new Date(Date.UTC(2025, 0, i + 1)).toISOString().slice(0, 10),
	count: i === 145 ? 10 : i % 2,
	level: 1,
}));
const serveYear = page => page.route("https://github-contributions-api.jogruber.de/**", route =>
	route.fulfill({ json: { contributions } }));

test("GitHub draws the full year and links to recent public repos", async ({ page }) => {
	await serveYear(page);
	await page.route("https://api.github.com/users/nauqh/repos**", route =>
		route.fulfill({ json: [
			{ name: "nauqh.github.io", pushed_at: "2025-04-01" },
			{ name: "someone-elses-list", fork: true, pushed_at: "2025-03-01" },
			{ name: "a-repo-with-a-long-name", language: "Jupyter Notebook", description: "A < B", pushed_at: "2025-01-01" },
			{ name: "alfred", language: "Python", pushed_at: "2025-02-01" },
		] }));
	await page.goto("/");
	const section = page.locator("#github");
	const drawing = section.getByRole("img", { name: /Contributions per day/ });
	const days = drawing.locator(".github__day");

	// 182 odd days of one, and one of them has ten.
	await expect(section.locator(".github__lead")).toContainText("191 contributions in the past year, on 182 different days.");
	await expect(days).toHaveCount(365);
	await expect(drawing.locator(".github__week")).toHaveCount(53);
	await expect(drawing.locator("text:not(.github__note)")).toHaveCount(12);
	await expect(drawing).toHaveAccessibleName(/busiest day was 26 May 2025, with 10 contributions/);
	await expect(drawing.locator(".github__note")).toHaveText("10 on 26 May, my busiest day");

	const base = section.locator(".github__base");
	await expect(base.getByRole("link", { name: "see all repositories" })).toHaveAttribute("href", "https://github.com/nauqh?tab=repositories");
	const repos = section.locator(".github__repo");
	await expect(repos).toHaveCount(2);
	await expect(repos.first()).toHaveAttribute("href", "https://github.com/nauqh/alfred");
	await expect(repos.last()).toContainText("A < B");
	await expect(section.getByRole("heading", { name: "what I pushed last" })).toBeVisible();
	await expect(repos.first().locator("time")).toHaveText(/ago$/);

	for (const width of [320, 390, 480, 600, 767, 768, 992, 1440, 2048]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
		// The slab spans the column and shows every day. Narrow windows get the year in two slabs.
		await expect(drawing.locator(":scope > path"), `at ${width}`).toHaveCount(width < 600 ? 6 : 3);
		await expect(days).toHaveCount(365);
		const [column, slab] = await Promise.all([section.locator(".github__repos"), drawing]
			.map(el => el.evaluate(el => {
				const boxes = [...(el.matches("svg") ? el.querySelectorAll(":scope > path") : [el])].map(part => part.getBoundingClientRect());
				return { left: Math.min(...boxes.map(b => b.left)), right: Math.max(...boxes.map(b => b.right)) };
			})));
		expect(Math.abs(slab.right - column.right), `at ${width}`).toBeLessThan(3);
		expect(Math.abs(slab.left - column.left), `at ${width}`).toBeLessThan(3);

		// The front face starts flush with the last month strip. No link reaches onto the sloping side.
		const rim = await drawing.locator("rect").last().evaluate(el => el.getBoundingClientRect().toJSON());
		const panel = await base.boundingBox();
		expect(Math.abs(rim.bottom - panel.y), `at ${width}`).toBeLessThan(1);
		const right = await base.locator("a").evaluateAll(links => Math.max(...links.map(link => link.getBoundingClientRect().right)));
		expect(right, `at ${width}`).toBeLessThanOrEqual(rim.right + 1);
	}

	await page.emulateMedia({ reducedMotion: "no-preference" });
	await days.nth(145).hover();
	await expect(page.locator(".cursor-tag")).toContainText("26 May 2025: 10 contributions");
});

test("an early peak clears the heading and recent pushes stay pinned to the rim", async ({ page }) => {
	await page.route("https://github-contributions-api.jogruber.de/**", route =>
		route.fulfill({ json: { contributions: contributions.map((day, i) => i === 0 ? { ...day, count: 20 } : day) } }));
	await page.route("https://api.github.com/users/nauqh/repos**", route =>
		route.fulfill({ json: [{ name: "greyfall", pushed_at: "2025-12-20" }, { name: "alfred", pushed_at: "2025-10-01" }] }));
	await page.goto("/");
	const section = page.locator("#github");
	await expect(section.locator(".github__branch")).toHaveCount(2);
	for (const width of [1280, 390, 834]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		await expect.poll(() => section.evaluate(el => {
			const rim = [...el.querySelectorAll("#githubYear rect")].at(-1);
			const pins = [...el.querySelectorAll(".github__branch path:first-child")].map(line =>
				line.getPointAtLength(0).matrixTransform(line.getScreenCTM()).matrixTransform(rim.getScreenCTM().inverse()));
			const edge = rim.getBBox();
			return pins[0].x > pins[1].x && pins.every(pin => Math.abs(pin.y - edge.y - edge.height) < 1);
		}), { message: `pins at ${width}px` }).toBe(true);
		const note = await section.locator(".github__note").boundingBox();
		const head = await section.locator(".github__head").boundingBox();
		expect(note.y).toBeGreaterThan(head.y + head.height);
	}
});

test("the GitHub drawing stays when only the repo list fails", async ({ page }) => {
	await serveYear(page);
	await page.goto("/");
	const section = page.locator("#github");
	await expect(section.locator(".github__repo")).toHaveCount(4);
	await expect(section.locator(".github__repo").first()).toHaveAttribute("href", "https://github.com/nauqh/greyfall");
	await expect(section.locator(".github__repo time")).toHaveCount(0);
	await expect(section.locator(".github__branch path:first-child[d]")).toHaveCount(0);
	await expect(section.getByRole("heading", { name: "some of my repos" })).toBeVisible();
	await expect(section.locator(".github__day")).toHaveCount(365);
	await expect(section.getByRole("link", { name: "see all repositories" })).toBeVisible();
});

test("GitHub says so when nothing loads", async ({ page }) => {
	await page.goto("/");
	const section = page.locator("#github");
	await expect(section.locator(".github__lead")).toContainText("didn’t load");
	await expect(section.locator(".github__year")).toBeHidden();
	await expect(section.locator(".github__base .github__repo")).toHaveCount(4);
});
