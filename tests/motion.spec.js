const { test, expect } = require("./portfolio");

test.use({ viewport: { width: 1280, height: 680 } });

const start = async (page, reducedMotion) => {
	await page.emulateMedia({ reducedMotion });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
};

// Nothing may stay inert or named once a project is closed, or the page stops responding.
const expectClosed = async (page, card) => {
	await expect(page.locator("#project-drawer")).toHaveJSProperty("inert", true);
	await expect(page.locator("html")).not.toHaveClass(/is-turning/);
	await expect(page.locator(".project-card.is-open")).toHaveCount(0);
	await expect(page.locator("main")).toHaveJSProperty("inert", false);
	await expect(card).toBeFocused();
};

for (const reducedMotion of ["no-preference", "reduce"]) {
	test(`a project opens and gives focus back with motion ${reducedMotion}`, async ({ page }) => {
		await start(page, reducedMotion);
		const card = page.locator(".project-card").first();
		const sheet = page.getByRole("dialog", { name: "Tierra Chatbot" });
		await card.click();
		await expect(sheet).toBeVisible();
		await expect(sheet.locator(":focus")).toHaveCount(1);
		await expect(sheet.locator("#drawerImg")).toHaveJSProperty("complete", true);
		await page.keyboard.press("Escape");
		await expectClosed(page, card);

		await card.dblclick();
		await expect(sheet).toBeVisible();
		await page.keyboard.press("Escape");
		await expectClosed(page, card);
	});
}

test("closing a project before it has finished opening leaves the page usable", async ({ page }) => {
	await start(page, "no-preference");
	const card = page.locator(".project-card").first();
	await card.scrollIntoViewIfNeeded();
	await card.focus();
	await card.evaluate((el) => {
		el.click();
		document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
	});
	await expectClosed(page, card);
});

test("every opened project states its facts and keeps its button within reach", async ({ page }) => {
	await start(page, "reduce");
	const sheet = page.getByRole("dialog");
	const buttons = sheet.locator(".stack-btn:visible");
	for (const [width, height] of [[1280, 680], [1280, 480], [390, 664]]) {
		await page.setViewportSize({ width, height });
		const titleTops = new Set();
		for (const card of await page.locator(".project-card").all()) {
			await card.evaluate((el) => el.click());
			await expect(sheet.getByText("Made for")).toBeVisible();
			await expect(sheet.getByText("Built with")).toBeVisible();
			expect(await sheet.locator("dd:visible").allTextContents()).not.toContain("");
			titleTops.add(await sheet.locator("#drawerTitle").evaluate((el) =>
				(el.getBoundingClientRect().top - el.parentElement.getBoundingClientRect().top).toFixed(1)));
			expect(await buttons.allTextContents()).not.toContain("");
			const links = await buttons.evaluateAll((els) => els.map((el) => el.href));
			expect(new Set(links).size).toBe(links.length);
			await buttons.last().scrollIntoViewIfNeeded();
			await expect(buttons.last()).toBeInViewport({ ratio: 1 });
			await page.keyboard.press("Escape");
		}
		expect(titleTops.size).toBe(1);
	}
});

test("drawings that play once wait until you reach them", async ({ page }) => {
	await start(page, "no-preference");
	const waiting = await page.evaluate(() => {
		const drawings = [...document.querySelectorAll('[data-play=""]')];
		const parts = drawings.flatMap((el) => el.getAnimations({ subtree: true })).filter((part) => part instanceof CSSAnimation);
		return { drawings: drawings.length, running: parts.filter((part) => part.playState !== "paused").length, parts: parts.length };
	});
	expect(waiting.drawings).toBeGreaterThan(5);
	expect(waiting.parts).toBeGreaterThanOrEqual(waiting.drawings);
	expect(waiting.running).toBe(0);
});

test("nothing stays hidden after scrolling past it", async ({ page }) => {
	await start(page, "no-preference");
	const words = await page.locator(".section__title").first().evaluate((el) => el.textContent.trim());
	expect(words).toBe("about me");
	await page.evaluate(async () => {
		const frame = () => new Promise(requestAnimationFrame);
		for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
			lenis.scrollTo(y, { immediate: true });
			for (let i = 0; i < 4; i++) await frame();
		}
	});
	await expect(page.locator("[data-reveal]:not(.revealed)")).toHaveCount(0);
	await expect(page.locator('[data-play=""]')).toHaveCount(0);
	await expect(page.locator(".agents__step.is-now h3")).toHaveText("Review & merge");
	await expect(page.locator(".agents__lead .word > span").last()).toHaveCSS("opacity", "1");
});

test("each project picture is full size while its card is in front", async ({ page }) => {
	await start(page, "no-preference");
	const scales = await page.evaluate(async () => {
		const frame = () => new Promise(requestAnimationFrame);
		const cards = [...document.querySelectorAll(".project-card")];
		const grid = document.querySelector(".projects-grid");
		const top = grid.getBoundingClientRect().top + scrollY;
		const pitch = cards[0].offsetHeight + parseFloat(getComputedStyle(grid).rowGap);
		const stuck = parseFloat(getComputedStyle(cards[0]).top);
		const scale = (card) => Number(getComputedStyle(card.querySelector(".project-card__window")).scale);
		const seen = [];
		for (const [i, card] of cards.entries()) {
			lenis.scrollTo(top + i * pitch - stuck, { immediate: true });
			for (let n = 0; n < 3; n++) await frame();
			seen.push([scale(card), i ? scale(cards[i - 1]) : 0]);
		}
		return seen;
	});
	expect(scales).toHaveLength(6);
	for (const [front, covered] of scales) {
		expect(front).toBe(1);
		expect(covered).toBeLessThan(0.7);
	}
});
