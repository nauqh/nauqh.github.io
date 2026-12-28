const { test, expect } = require("./portfolio");

test("the status deck comes and goes with the nav in every section", async ({ page }) => {
	await page.goto("/");
	const nav = page.locator("#header");
	const deck = page.locator("#deck");
	const turn = (id, step) => page.evaluate(async ([id, step]) => {
		// From one side of the point to the other, so the last move has a direction.
		const top = document.getElementById(id).getBoundingClientRect().top + scrollY + 200;
		lenis.scrollTo(top - step, { immediate: true });
		await new Promise((done) => setTimeout(done, 60));
		lenis.scrollTo(top, { immediate: true });
	}, [id, step]);
	await expect(nav).toBeInViewport();
	await expect(deck).toBeInViewport();
	for (const id of ["home", "skills", "agents", "experience", "work"]) {
		await turn(id, 120);
		await expect(nav, id).not.toBeInViewport();
		await expect(deck, id).toBeHidden();
		await turn(id, -120);
		await expect(nav, id).toBeInViewport();
		await expect(deck, id).toBeInViewport();
	}
	// The nav stays away at the very end of the page, and so does the deck.
	await page.evaluate(() => lenis.scrollTo("bottom", { immediate: true }));
	await expect(nav).not.toBeInViewport();
	await expect(deck).toBeHidden();
	await turn("work", -120);
	await expect(deck).toBeInViewport();
	// An opened project takes the whole window, so the deck steps aside.
	await page.locator("#tierra").click();
	await expect(page.locator("#project-drawer")).toHaveClass(/active/);
	await expect(deck).toBeHidden();
});

// Melbourne is 11 hours ahead of these. Every day has the same four cards, weekends too.
const day = ["sleeping til 7 am", "coffee-ing til 9 am", "working til 6 pm", "off the clock til 11 pm"];
for (const [when, status] of [
	["2026-12-17T20:30:00Z", "coffee-ing"],
	["2026-12-19T01:30:00Z", "working"],
	["2026-12-20T09:30:00Z", "off the clock"],
	["2026-12-20T12:30:00Z", "sleeping"],
	["2026-12-20T15:30:00Z", "sleeping"],
]) {
	test(`the deck says "${status}" at ${when} and fans out that day`, async ({ page }) => {
		await page.clock.setFixedTime(new Date(when));
		await page.goto("/");
		const deck = page.getByRole("button", { name: `Quan is ${status}`, exact: true });
		const cards = deck.locator(".deck__card");
		const lefts = () => cards.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().left));
		await expect(deck.locator(".is-now svg")).toBeInViewport({ ratio: 0.99 });
		await expect(deck.locator(".is-now b")).toHaveText(status);
		await deck.click({ position: { x: 20, y: 50 } });
		expect(await cards.evaluateAll((els) => els.map((el) => `${el.querySelector("b").textContent} ${el.querySelector("small").textContent}`))).toEqual(day);
		const dealt = await lefts();
		for (let i = 1; i < dealt.length; i++) expect(dealt[i] - dealt[i - 1]).toBeGreaterThan(60);
		await page.keyboard.press("Escape");
		await expect(deck).toHaveAttribute("aria-expanded", "false");
		await deck.click({ position: { x: 20, y: 50 } });
		await page.mouse.wheel(0, 200);
		await expect(deck).toHaveAttribute("aria-expanded", "false");
	});
}

test("the fanned deck fits every window, and the stack stays clear of the page on desktop", async ({ page }) => {
	await page.clock.setFixedTime(new Date("2026-12-18T01:30:00Z"));
	await page.goto("/");
	const deck = page.locator("#deck");
	for (const [width, height] of [[320, 568], [390, 664], [844, 390], [834, 1112], [1280, 680], [1920, 950]]) {
		await page.setViewportSize({ width, height });
		await expect(deck.locator(".is-now svg")).toBeInViewport({ ratio: 0.99 });
		// Tucked partly behind the edge, with its drawing still whole.
		const hidden = await deck.locator(".is-now").evaluate((el) => (el.getBoundingClientRect().right - innerWidth) / el.getBoundingClientRect().width);
		expect(hidden, `${width}`).toBeGreaterThan(0.15);
		expect(hidden, `${width}`).toBeLessThan(0.45);
		const [left, column] = await page.evaluate(() => [
			Math.min(...[...document.querySelectorAll(".deck__card")].map((el) => el.getBoundingClientRect().left)),
			document.querySelector(".roles").getBoundingClientRect().right,
		]);
		if (width >= 1280) expect(left).toBeGreaterThan(column + 5);
		if (width < 768) expect(width - left).toBeLessThan(80);
		await deck.press("Enter");
		await expect(deck).toHaveAttribute("aria-expanded", "true");
		const cut = await deck.locator("b").evaluateAll((els) => els.filter((el) => el.scrollWidth > el.parentElement.clientWidth - 4).map((el) => el.textContent));
		expect(cut, `${width}`).toEqual([]);
		for (const card of await deck.locator(".deck__card").all()) await expect(card).toBeInViewport({ ratio: 0.99 });
		await deck.press("Enter");
		await deck.blur();
	}
});

test("a press opens the deck while the page still moves, and only a new scroll closes it", async ({ page }) => {
	await page.goto("/");
	// Lenis only glides with motion on.
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const deck = page.locator("#deck");
	await page.evaluate(() => new Promise((onComplete) => {
		lenis.scrollTo(2000, { immediate: true });
		lenis.scrollTo(1500, { duration: 0.3, onComplete });
		document.querySelector("#deck").click();
	}));
	await expect(deck).toHaveAttribute("aria-expanded", "true");
	await page.mouse.wheel(0, -3);
	await expect.poll(() => page.evaluate(() => scrollY)).toBe(1497);
	await expect(deck).toHaveAttribute("aria-expanded", "true");
	await page.mouse.wheel(0, -200);
	await expect(deck).toHaveAttribute("aria-expanded", "false");
});

test("a double click on the deck counts as one", async ({ page }) => {
	await page.goto("/");
	const deck = page.locator("#deck");
	await deck.dblclick();
	await expect(deck).toHaveAttribute("aria-expanded", "true");
});
