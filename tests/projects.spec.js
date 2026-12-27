const { test, expect } = require("./portfolio");

const names = ["Tierra Chatbot", "eAssess", "T.i.", "alfred", "fb-agent", "Minuri"];

const open = async (page, reducedMotion = "no-preference") => {
	await page.emulateMedia({ reducedMotion });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	await page.evaluate(() => document.fonts.ready);
};

// Scrolls to one project of the held scene, from 1 to 6. 0 is while the first one is still coming in.
const scrollTo = (page, step) => page.evaluate(async (step) => {
	const held = document.querySelector(".work__held");
	const stage = held.firstElementChild.offsetHeight;
	lenis.scrollTo(scrollY + held.getBoundingClientRect().top + stage * (step ? 0.8 * (step - 1) + 0.05 : -0.45), { immediate: true });
	for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
}, step);

// What a visitor sees once the change has played.
const sceneNow = (page) => page.evaluate(async () => {
	const section = document.querySelector("#work");
	for (const part of section.getAnimations({ subtree: true })) part.finish();
	const rect = (el) => el.getBoundingClientRect();
	const style = (el) => getComputedStyle(el);
	const cards = [...section.querySelectorAll(".project-card")];
	const names = (all) => all.map((card) => card.querySelector(".project-card__title").textContent);
	const pane = (card) => card.querySelector(".project-card__window");
	const shown = cards.filter((card) => style(pane(card)).visibility === "visible" && !/100%/.test(style(pane(card)).clipPath));
	const named = cards.filter((card) => [...card.querySelectorAll(".word > span")].every((word) => style(word).translate === "none"));
	const card = section.querySelector(".is-now");
	const img = card.querySelector("img");
	while (!img.complete || !img.naturalWidth) await new Promise(requestAnimationFrame);
	const panel = rect(pane(card));
	const picture = rect(img);
	const texts = ["title", "question", "meta"].map((part) => card.querySelector(`.project-card__${part}`));
	const boxes = texts.map(rect);
	return {
		shown: names(shown),
		named: names(named),
		// The same room on both sides, and none on a phone.
		wide: Math.abs(panel.left - (document.documentElement.clientWidth - panel.right)) < 1 && panel.width > innerWidth * 0.93,
		filled: picture.left <= panel.left + 0.6 && picture.right >= panel.right - 0.6 && picture.top <= panel.top + 0.6 && picture.bottom >= panel.bottom - 0.6,
		// The covers keep about 5% empty at the top and the bottom.
		whole: panel.height / panel.width > 0.89 * img.naturalHeight / img.naturalWidth && panel.height / panel.width < 1.01 * img.naturalHeight / img.naturalWidth,
		readable: texts.every((el) => style(el).opacity === "1" && el.offsetHeight < 2.2 * parseFloat(style(el).fontSize)),
		apart: boxes.every((a, i) => boxes.every((b, j) => i === j || Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom) >= -1)),
		inside: panel.top >= 0 && boxes.every((box) => box.left >= 0 && box.right <= innerWidth && box.top >= panel.bottom && box.bottom <= innerHeight),
		sideways: document.documentElement.scrollWidth - innerWidth,
	};
});

for (const [width, height, cover] of [[1280, 680, "wide"], [1920, 950, "wide"], [1440, 900, "wide"], [1024, 700, "wide"], [1180, 560, "wide"], [834, 1112, "wide"], [767, 900, "wide"], [640, 680, "wide"], [390, 664, "phone"], [320, 568, "phone"]]) {
	test(`the scroll brings one project after another at ${width} x ${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await open(page);
		const still = { wide: true, filled: true, whole: true, readable: true, apart: true, inside: true, sideways: 0 };
		await scrollTo(page, 0);
		const gap = await page.evaluate(() => document.querySelector(".is-now .project-card__window").getBoundingClientRect().top
			- document.querySelector("#work .section__title").getBoundingClientRect().bottom);
		expect(gap, "from the title to the picture").toBeGreaterThan(40);
		for (const step of [1, 2, 3, 4, 5, 6, 3, 1]) {
			await scrollTo(page, step);
			const now = [names[step - 1]];
			expect(await sceneNow(page), now[0]).toEqual({ ...still, shown: now, named: now });
		}
		expect(await page.locator(".is-now img").evaluate((img) => img.currentSrc.endsWith("-phone.webp") ? "phone" : "wide")).toBe(cover);
		// The page last moved up, so the header is back.
		if (width >= 1280) {
			const [panel, header] = await page.evaluate(() => [document.querySelector(".is-now .project-card__window").getBoundingClientRect().top, document.querySelector("#header").offsetHeight]);
			expect(panel, "clear of the header").toBeGreaterThanOrEqual(header - 1);
		}
	});
}

test("a picture stays until the next one covers it, also when the scroll turns back", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	await scrollTo(page, 1);
	await sceneNow(page);
	for (const step of [2, 6, 1]) {
		await scrollTo(page, step);
		const seen = await page.evaluate(async () => {
			const held = document.querySelector(".work__held");
			const panes = [...held.querySelectorAll(".project-card__window")];
			let [bare, frames] = [0, 0];
			for (; held.getAnimations({ subtree: true }).some((part) => part.playState === "running"); frames++) {
				if (!panes.some((pane) => getComputedStyle(pane).visibility === "visible" && /^inset\(0(px|%)? round/.test(getComputedStyle(pane).clipPath))) bare++;
				await new Promise(requestAnimationFrame);
			}
			return { bare, frames };
		});
		expect(seen.frames).toBeGreaterThan(5);
		expect(seen.bare, "frames with paper showing through").toBe(0);
	}
	await scrollTo(page, 4);
	await page.waitForTimeout(200);
	await scrollTo(page, 2);
	expect(await sceneNow(page)).toMatchObject({ shown: ["eAssess"], named: ["eAssess"] });
});

test("a normal scroll skips no project", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	await scrollTo(page, 1);
	await page.evaluate(() => {
		window.arrived = new Set();
		const look = () => {
			const card = document.querySelector(".project-card.is-now");
			if (/^inset\(0(px|%)? round/.test(getComputedStyle(card.querySelector(".project-card__window")).clipPath)) arrived.add(card.querySelector(".project-card__title").textContent);
			requestAnimationFrame(look);
		};
		look();
	});
	await page.mouse.move(640, 300);
	for (let i = 0; i < 30; i++) {
		await page.mouse.wheel(0, 100);
		await page.waitForTimeout(150);
	}
	await expect.poll(() => page.evaluate(() => [...arrived])).toEqual(names);
});

test("a click opens the project on screen, and the paper around it does nothing", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	await scrollTo(page, 3);
	await sceneNow(page);
	const before = await page.evaluate(() => scrollY);
	await page.mouse.move(500, 300);
	await page.mouse.move(520, 310);
	await expect(page.locator(".cursor-tag.is-on"), "no label over the picture").toHaveCount(0);
	await page.mouse.click(10, 340);
	await page.mouse.click(640, 672);
	await expect(page.locator("#project-drawer")).not.toHaveClass(/active/);
	const sheet = page.getByRole("dialog", { name: "T.i." });
	for (const part of ["window", "title"]) {
		// By position: Playwright's own click scrolls the page when something still moves.
		const { x, y, width, height } = await page.locator(`.is-now .project-card__${part}`).boundingBox();
		await page.mouse.click(x + width / 2, y + height / 2);
		await expect(sheet).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(sheet).toBeHidden();
		await expect(page.locator("html")).not.toHaveClass(/is-turning/);
	}
	expect(await page.evaluate(() => scrollY)).toBe(before);
	await expect(page.locator(".project-card.is-now .project-card__title")).toHaveText("T.i.");
});

test("the keyboard brings each project up, and closing it returns there", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	const now = page.locator(".project-card.is-now");
	await page.locator(".project-card").first().focus();
	for (const [i, name] of names.entries()) {
		if (i) await page.keyboard.press("Tab");
		await expect(now.locator(".project-card__title")).toHaveText(name);
		await page.waitForFunction("lenis.isScrolling === false");
		await expect(now).toBeFocused();
		await expect(now).toBeInViewport({ ratio: 0.99 });
		await expect(now.locator(".project-card__img")).toHaveCSS("outline-style", "solid");
	}
	await page.keyboard.press("Enter");
	await expect(page.getByRole("dialog", { name: "Minuri" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(now.locator(".project-card__title")).toHaveText("Minuri");
	await expect(now).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(page.getByRole("link", { name: "all works here" })).toBeFocused();
	await expect(page.getByRole("link", { name: "all works here" })).toBeInViewport({ ratio: 1 });
});

for (const [width, height, reducedMotion] of [[1280, 680, "reduce"], [390, 664, "reduce"], [844, 390, "no-preference"]]) {
	test(`the projects are a plain list at ${width} x ${height} with motion ${reducedMotion}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await open(page, reducedMotion);
		const cards = page.locator(".project-card");
		await expect(cards).toHaveCount(6);
		for (const [i, card] of (await cards.all()).entries()) {
			await card.locator(".project-card__title").scrollIntoViewIfNeeded();
			await expect(card.locator(".project-card__title")).toHaveText(names[i]);
			await expect.poll(() => card.locator(".project-card__title").evaluate((el) =>
				[el, ...el.querySelectorAll(".word > span")].every((part) => getComputedStyle(part).opacity === "1" && ["none", "0px"].includes(getComputedStyle(part).translate)))).toBe(true);
			await expect(card.locator(".project-card__question")).toBeVisible();
			await expect(card.locator(".project-card__desc")).toBeVisible();
			await expect(card.locator("img:visible")).toHaveCount(1);
		}
		await expect(page.locator(".projects-grid")).toHaveCSS("position", "static");
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
	});
}
