const { test, expect } = require("./portfolio");

test("Projects keeps the status deck hidden in both scroll directions", async ({ page }) => {
	await page.goto("/#work");
	const deck = page.locator("#deck");
	const work = page.locator("#work");
	await expect(work).toBeInViewport();
	await expect(deck).toBeHidden();

	for (const edge of ["end", "start"]) {
		await work.evaluate((section, edge) => {
			const box = section.getBoundingClientRect();
			window.scrollBy(0, edge === "end" ? box.bottom - 40 : box.top - innerHeight + 40);
		}, edge);
		await expect(work).toBeInViewport();
		await expect(deck).toBeHidden();
	}

	await page.evaluate(() => window.scrollTo(0, 0));
	await expect(deck).toBeVisible();
});

// Melbourne is 11 hours ahead of these: Friday, Saturday, then the early hours of Monday.
for (const [when, status, now, day] of [
	["2026-12-18T01:30:00Z", "Quan is working", 5.5 / 24, ["7 am coffee-ing", "9 am working", "6 pm off the clock", "11 pm sleeping"]],
	["2026-12-19T01:30:00Z", "Quan is off the clock", 5.5 / 24, ["7 am coffee-ing", "9 am off the clock", "11 pm sleeping"]],
	["2026-12-20T15:30:00Z", "Quan is sleeping", 19.5 / 24, ["7 am coffee-ing", "9 am working", "6 pm off the clock", "11 pm sleeping"]],
]) {
	test(`the corner says "${status}" at ${when} and opens that day`, async ({ page }) => {
		await page.clock.setFixedTime(new Date(when));
		await page.goto("/");
		const object = page.getByRole("button", { name: status, exact: true });
		const bubble = page.locator(".deck__day");
		await expect(object).toBeInViewport();
		await expect(bubble).toBeHidden();
		await object.click();
		await expect(bubble.getByText(status)).toBeInViewport({ ratio: 0.99 });
		expect(await bubble.getByRole("listitem").evaluateAll((els) => els.map((el) => el.ariaLabel))).toEqual(day);
		// The marker stands on the current stretch, at the right share of the day.
		const marker = await bubble.locator("ul").evaluate((list) => {
			const { left, width } = list.getBoundingClientRect();
			const at = parseFloat(getComputedStyle(list, "::after").left);
			const current = list.querySelector("[aria-current]").getBoundingClientRect();
			return { share: at / width, on: left + at >= current.left && left + at <= current.right };
		});
		expect(marker.share).toBeCloseTo(now, 2);
		expect(marker.on).toBe(true);
		await page.keyboard.press("Escape");
		await expect(bubble).toBeHidden();
		await object.click();
		await page.mouse.wheel(0, 200);
		await expect(bubble).toBeHidden();
	});
}

test("the status bubble fits every window, and the object stays clear of the page on desktop", async ({ page }) => {
	await page.clock.setFixedTime(new Date("2026-12-19T01:30:00Z"));
	await page.goto("/");
	for (const [width, height] of [[320, 568], [390, 664], [844, 390], [834, 1112], [1280, 680], [1920, 950]]) {
		await page.setViewportSize({ width, height });
		const object = page.locator(".deck__tab");
		await expect(object).toBeInViewport({ ratio: 0.99 });
		await object.click();
		await expect(page.locator(".deck__day")).toBeInViewport({ ratio: 0.99 });
		await object.click();
		const [left, column] = await page.evaluate(() => [
			Math.min(...[...document.querySelectorAll(".deck__tab, .deck__tab *")].map((el) => el.getBoundingClientRect()).filter((box) => box.width).map((box) => box.left)),
			document.querySelector(".roles").getBoundingClientRect().right,
		]);
		if (width >= 1280) expect(left).toBeGreaterThan(column + 7);
		if (width < 768) expect(width - left).toBeLessThan(62);
	}
});
