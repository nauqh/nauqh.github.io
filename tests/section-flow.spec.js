const { test, expect } = require("./portfolio");

const visit = async (page, selector, fraction = 0) => page.locator(selector).evaluate(async (el, fraction) => {
	lenis.scrollTo(scrollY + el.getBoundingClientRect().top - fraction * innerHeight, { immediate: true });
	await new Promise(requestAnimationFrame);
	await new Promise(requestAnimationFrame);
}, fraction);

const start = async page => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	await page.evaluate(() => document.fonts.ready);
};

test("the postcard opens from Systems, settles under use and returns on scroll back", async ({ page }) => {
	await start(page);
	const card = page.locator("#about");
	const marks = selector => card.evaluate((el, selector) => {
		const box = el.getBoundingClientRect();
		const ink = new DOMMatrix(getComputedStyle(el, "::before").transform);
		const word = document.querySelector(selector).getBoundingClientRect();
		const x = box.left + ink.e, y = box.top + ink.f;
		return x <= word.left && x + box.width * ink.a >= word.right - 1
			&& y > word.top && y + box.height * ink.d <= word.bottom;
	}, selector);
	for (const [width, height] of [[1280, 720], [834, 1112], [390, 790]]) {
		await page.setViewportSize({ width, height });
		await page.evaluate(() => document.fonts.ready);
		await expect.poll(() => marks(".home__name-hand > span"), { message: `${width}px` }).toBe(true);
		await visit(page, "#about");
		expect(await card.evaluate(el => getComputedStyle(el, "::before").transform)).toBe("none");
		await visit(page, "#skills");
		await expect.poll(() => marks("#skills em")).toBe(true);
		await visit(page, "#home");
		await expect.poll(() => marks(".home__name-hand > span")).toBe(true);
	}
});

for (const width of [1280, 390]) {
	test(`the ruler fills through the same month on every strip at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 800 });
		await start(page);
		await visit(page, ".ruler", 0.73);
		const { scale, drift } = await page.locator(".ruler").evaluate(el => {
			const fill = node => parseFloat(getComputedStyle(node).backgroundSize.split(", ").at(-1)) / 100;
			const scale = fill(el.querySelector(".ruler__scale"));
			const edge = el.getBoundingClientRect().left + scale * el.clientWidth;
			const drift = [...el.querySelectorAll("span")].map(strip => {
				const box = strip.getBoundingClientRect();
				return Math.abs(box.left + fill(strip) * box.width - Math.max(box.left, Math.min(edge, box.right)));
			});
			return { scale, drift };
		});
		expect(scale).toBeCloseTo(0.5, 2);
		expect(Math.max(...drift)).toBeLessThan(3);
		await expect(page.locator(".ruler__strips")).toHaveCSS("clip-path", "none");
	});
}

test("a slow script does not spend the sticky notes' entrance before the reader arrives", async ({ page }) => {
	await page.route("**/assets/js/main.js", async route => {
		await page.locator(".note").first().evaluate(async el => {
			await Promise.all(el.getAnimations({ subtree: true }).map(animation => animation.finished));
		});
		await route.continue();
	});
	await start(page);
	await expect(page.locator(".note").first()).toHaveCSS("opacity", "0");
});

test("reduced motion leaves the colours and the full timeline in place", async ({ page }) => {
	await page.goto("/");
	await visit(page, ".ruler", 0.75);
	const moving = await page.locator(".section--card").evaluateAll(cards => cards.filter(card =>
		getComputedStyle(card, "::before").animationName !== "none").map(card => card.id));
	expect(moving).toEqual([]);
	await expect(page.locator(".ruler__strips span").first()).toHaveCSS("animation-name", "none");
});
