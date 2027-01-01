const { test, expect } = require("./portfolio");

test.beforeEach(({ page }) => page.clock.setFixedTime(new Date("2026-12-17T03:30:00Z"))); // 2:30 pm in Melbourne

test("the hero computer switches between the day and the local time", async ({ page }) => {
	await page.goto("/");
	const computer = page.locator(".desk__computer");
	await expect(computer.locator(".desk__day")).toBeVisible();
	await expect(computer.locator(".desk__clock")).toBeHidden();
	await computer.click();
	await expect(computer.locator(".desk__clock")).toBeVisible();
	await expect(computer.locator(".desk__day")).toBeHidden();
	await expect(page.locator("#melbourne-time")).not.toBeEmpty();
	const [navTime, screenTime] = await page.locator("#melbourne-time, .desk__computer .desk__time").allTextContents();
	expect(screenTime).toBe(navTime);
	await computer.press("Enter");
	await expect(computer.locator(".desk__day")).toBeVisible();
	await computer.press("Space");
	await expect(computer.locator(".desk__clock")).toBeVisible();
	await expect(page.locator(".desk__keys a", { hasText: "Resume" })).toHaveAttribute("href", "assets/pdf/resume.pdf");
});

test("the computer says hello first and then shows the day", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	const computer = page.locator(".desk__computer");
	await expect(computer.locator(".desk__hello")).toBeVisible();
	await expect(computer.locator(".desk__day")).toBeVisible();
	await expect(computer.locator(".desk__hello")).toBeHidden();
	await expect(page.locator("#day .is-on")).toHaveAccessibleName("working until 6 pm");
});

test("a card in the row takes the computer's screen until you leave it", async ({ page }) => {
	await page.goto("/");
	const cards = page.locator("#day .day__card");
	const lines = page.locator(".desk__day text");
	const shows = async (name, hour) => {
		await expect(lines).toHaveText([name, `til ${hour}`]);
		await expect(page.locator("#day .is-on")).toHaveAccessibleName(`${name.toLowerCase()} until ${hour}`);
		const glass = await page.locator(".desk__computer .desk__glass").boundingBox();
		for (const line of await lines.all()) {
			const { x, width } = await line.boundingBox();
			expect(x + width).toBeLessThan(glass.x + glass.width);
		}
	};
	const leave = () => page.locator(".home__intro").hover();
	// Only the card a visitor holds on the screen is larger, and it keeps clear of the text and the row's left edge.
	const grown = (...expected) => expect.poll(() => cards.evaluateAll(all => {
		const intro = document.querySelector(".home__intro").getBoundingClientRect();
		const boxes = all.map(card => card.getBoundingClientRect());
		if (Math.abs(boxes[0].left - intro.left) > 1 || boxes.some(box => box.top < intro.bottom + 8)) return "out of place";
		return boxes.flatMap((box, i) => box.width > Math.min(...boxes.map(({ width }) => width)) * 1.2 ? [i] : []);
	})).toEqual(expected);

	await shows("Working", "6 pm");
	await grown();
	await cards.nth(0).hover();
	await shows("Sleeping", "7 am");
	await grown(0);
	await leave();
	await shows("Working", "6 pm");
	await grown();
	await cards.nth(1).click();
	await leave();
	await shows("Coffee-ing", "9 am");
	await grown(1);
	await page.keyboard.press("Tab");
	await page.keyboard.press("Tab");
	await shows("Off the clock", "11 pm");
	await grown(3);
	await page.keyboard.press("Tab");
	await shows("Working", "6 pm");
	await grown();
});
