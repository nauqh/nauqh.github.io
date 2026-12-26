const { test, expect } = require("./portfolio");

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("projects flip sideways with a swipe", async ({ page }) => {
	await page.goto("/");
	const track = page.locator(".projects-grid");
	const cards = track.locator(".project-card");

	await cards.first().scrollIntoViewIfNeeded();
	const touch = await page.context().newCDPSession(page);
	const send = (type, touchPoints) => touch.send("Input.dispatchTouchEvent", { type, touchPoints });
	await send("touchStart", [{ x: 330, y: 420 }]);
	for (let x = 300; x >= 60; x -= 30) await send("touchMove", [{ x, y: 420 }]);
	await send("touchEnd", []);
	await expect.poll(() => cards.nth(1).evaluate(card => Math.abs(card.getBoundingClientRect().left - 20))).toBeLessThan(4);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

	// A wrong size attribute resizes the track as a card loads, which snaps the swipe back.
	const ratios = await cards.locator("img").evaluateAll(imgs => Promise.all(imgs.map(async (img) => {
		img.loading = "eager";
		if (!img.complete) await new Promise(resolve => img.addEventListener("load", resolve, { once: true }));
		return img.getAttribute("width") / img.getAttribute("height") / (img.naturalWidth / img.naturalHeight);
	})));
	for (const ratio of ratios) expect(ratio).toBeCloseTo(1, 2);

	await page.setViewportSize({ width: 834, height: 1112 });
	expect(await track.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test("a tapped tool category changes a panel on the same screen", async ({ page }) => {
	await page.goto("/");
	for (const width of [320, 390]) {
		await page.setViewportSize({ width, height: 640 });
		for (const tab of await page.locator(".stack").getByRole("tab").all()) {
			await tab.tap();
			const layout = await page.locator(".stack__tools:not([inert])").evaluate((panel) => {
				const box = panel.getBoundingClientRect();
				const rows = document.querySelector(".stack [role=tablist]").getBoundingClientRect();
				return {
					reach: box.top - rows.top,
					// .main clips, so page overflow never reveals this.
					spill: [...panel.querySelectorAll("*")].filter(el => el.getBoundingClientRect().right > box.right + 1).length,
				};
			});
			expect(layout.reach).toBeLessThan(320);
			expect(layout.spill).toBe(0);
		}
	}
});

test("the header and status deck stay away while you read", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/#agents");
	const header = page.locator("#header");
	const deck = page.locator("#deck");
	const touch = await page.context().newCDPSession(page);
	const send = (type, touchPoints) => touch.send("Input.dispatchTouchEvent", { type, touchPoints });
	const swipe = async (from, to) => {
		const start = await page.evaluate(() => scrollY);
		await send("touchStart", [{ x: 8, y: from }]);
		for (let i = 1; i <= 10; i++) await send("touchMove", [{ x: 8, y: from + (to - from) * i / 10 }]);
		await send("touchEnd", []);
		await expect.poll(async () => Math.abs(await page.evaluate(() => scrollY) - start)).toBeGreaterThan(200);
		// Lenis reports once more when the scroll settles, and that used to bring both back.
		await page.waitForFunction("lenis.isScrolling === false");
	};

	await page.waitForFunction("scrollY > 0 && lenis.isScrolling === false");
	await expect(header).toBeInViewport();
	await swipe(780, 80);
	await expect(header).not.toBeInViewport({ timeout: 1 });
	await expect(deck).not.toBeInViewport({ timeout: 1 });
	await swipe(200, 500);
	await expect(header).toBeInViewport();
	await expect(deck).toBeInViewport();
});

test("menu jumps leave every title clear of the header", async ({ page }) => {
	await page.goto("/");
	for (const id of ["about", "experience", "building", "work"]) {
		await page.locator("#navMenuBtn").tap();
		await page.locator(`.nav-overlay__link[href="#${id}"]`).tap();
		await expect(page.locator(`#${id}`)).toBeInViewport();
		const gap = await page.evaluate((id) => {
			const title = document.querySelector(`#${id} :is(.section__title, .building__genre)`);
			return title.getBoundingClientRect().top - document.querySelector(".nav").getBoundingClientRect().bottom;
		}, id);
		expect(gap, id).toBeGreaterThan(0);
	}
});
