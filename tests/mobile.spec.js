const { test, expect } = require("./portfolio");

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test("a tap opens the project on screen, and closing returns to it", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const now = page.locator(".project-card.is-now");
	await page.evaluate(() => {
		const work = document.querySelector(".work__held");
		lenis.scrollTo(scrollY + work.getBoundingClientRect().top + work.firstElementChild.offsetHeight * 2.5, { immediate: true });
	});
	await expect(now).toHaveAttribute("aria-label", /^alfred/);
	// A tap on a picture that is still sliding in does nothing.
	await page.waitForFunction(() => !document.querySelector("#work").getAnimations({ subtree: true }).some((part) => part.playState === "running"));
	await now.locator(".project-card__window").tap();
	const sheet = page.getByRole("dialog", { name: "alfred" });
	await expect(sheet).toBeVisible();
	await sheet.getByRole("button", { name: "Close" }).tap();
	await expect(sheet).toBeHidden();
	await expect(now).toHaveCount(1);
	await expect(now).toHaveAttribute("aria-label", /^alfred/);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("project pictures have the shape their markup says", async ({ page }) => {
	await page.goto("/");
	// A wrong shape makes the page jump as a picture loads.
	const shapes = await page.locator(".project-card").evaluateAll((cards) => Promise.all(cards.flatMap((card) => [
		[card.dataset.shot, ...card.dataset.shape.split(" / ")],
		...[...card.querySelectorAll("img")].flatMap((el) => (el.srcset || el.getAttribute("src")).split(",").map((file) => [file.trim().split(" ")[0], el.getAttribute("width"), el.getAttribute("height")])),
	]).map(async ([src, width, height]) => {
		const img = Object.assign(new Image(), { src });
		await img.decode();
		return width / height / (img.naturalWidth / img.naturalHeight);
	})));
	expect(shapes).toHaveLength(24);
	for (const shape of shapes) expect(shape).toBeCloseTo(1, 2);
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
