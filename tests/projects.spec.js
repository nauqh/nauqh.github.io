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
	const pane = (card) => card.querySelector(".project-card__window");
	const shown = [...section.querySelectorAll(".project-card")].filter((card) => style(pane(card)).visibility === "visible" && style(pane(card)).translate === "none");
	const card = section.querySelector(".is-now");
	const [question, line, shot, title, meta] = ["question", "line", "shot", "title", "meta"].map((part) => card.querySelector(`.project-card__${part}`));
	for (const img of [line, shot]) while (!img.complete || !img.naturalWidth) await new Promise(requestAnimationFrame);
	// The words alone, without the room their box has.
	const words = (el) => {
		const range = document.createRange();
		range.selectNodeContents(el);
		return rect(range);
	};
	// The product as it is drawn: all of it, in the room it has.
	const drawn = (img) => {
		const box = rect(img);
		const top = box.top + parseFloat(style(img).paddingTop);
		const scale = Math.min(box.width / img.naturalWidth, (box.bottom - top) / img.naturalHeight);
		const [width, height] = [img.naturalWidth * scale, img.naturalHeight * scale];
		return new DOMRect(box.left + (box.width - width) * parseFloat(style(img).objectPosition) / 100, top + (box.bottom - top - height) / 2, width, height);
	};
	const panel = rect(pane(card));
	const product = drawn(shot);
	const parts = [words(question), rect(line), product, rect(title), words(meta)];
	const sides = [panel.left, panel.top, document.documentElement.clientWidth - panel.right, innerHeight - panel.bottom];
	return {
		shown: shown.map((card) => card.querySelector(".project-card__title").textContent),
		// The same narrow room on all four sides.
		full: Math.max(...sides) - Math.min(...sides) < 1 && sides[0] > 10 && sides[0] < 42,
		large: style(shot).objectFit === "contain" && (product.width > panel.width / 3 || product.height > panel.height / 3),
		apart: parts.every((a, i) => parts.every((b, j) => i === j || Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom) >= -1)),
		inside: parts.every((part) => part.left >= panel.left + 10 && part.right <= panel.right - 10 && part.top >= panel.top + 10 && part.bottom <= panel.bottom - 10),
		// The name takes one line, the others two at most.
		readable: [title, question, meta].every((el, i) => style(el).opacity === "1" && parseFloat(style(el).fontSize) >= 14 && words(el).height < (i ? 3 : 2) * parseFloat(style(el).fontSize)),
		// A wider box would stretch the name on its way into the opened project.
		tight: rect(title).width < words(title).width + 4,
		product: product.top >= rect(line).bottom - 1 ? "below" : "beside",
		sideways: document.documentElement.scrollWidth - innerWidth,
	};
});

for (const [width, height, product] of [[1280, 680, "beside"], [1920, 950, "beside"], [1440, 900, "beside"], [1024, 700, "beside"], [1180, 560, "beside"], [834, 1112, "below"], [767, 900, "below"], [640, 680, "below"], [390, 664, "below"], [320, 568, "below"]]) {
	test(`the scroll brings one project after another at ${width} x ${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await open(page);
		const still = { full: true, large: true, apart: true, inside: true, readable: true, tight: true, product, sideways: 0 };
		await scrollTo(page, 0);
		const gap = await page.evaluate(() => document.querySelector(".is-now .project-card__window").getBoundingClientRect().top
			- document.querySelector("#work .section__title").getBoundingClientRect().bottom);
		expect(gap, "from the title to the panel").toBeGreaterThan(40);
		for (const step of [1, 2, 3, 4, 5, 6, 3, 1]) {
			await scrollTo(page, step);
			expect(await sceneNow(page), names[step - 1]).toEqual({ ...still, shown: [names[step - 1]] });
		}
		// The page last moved up, so the header is back. On a phone it lies over the question.
		await expect(page.locator("#header")).toHaveCSS("transform", "none");
		const [header, question, ...rest] = await page.evaluate(() => [document.querySelector("#header").getBoundingClientRect().bottom,
			...["question", "line", "shot"].map((part) => document.querySelector(`.is-now .project-card__${part}`).getBoundingClientRect().top)]);
		expect(header).toBeGreaterThan(40);
		expect(Math.min(...rest), "clear of the header").toBeGreaterThanOrEqual(header);
		if (width >= 768) expect(question, "clear of the header").toBeGreaterThanOrEqual(header);
	});
}

test("a picture stays until the next one covers it, also when the scroll turns back", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	await scrollTo(page, 1);
	await sceneNow(page);
	for (const step of [2, 6, 1]) {
		// Looks before the scroll starts, so a busy computer misses no part of the slide.
		const look = page.evaluate(async () => {
			const held = document.querySelector(".work__held");
			const panes = [...held.querySelectorAll(".project-card__window")];
			const sliding = () => held.getAnimations({ subtree: true }).some((part) => part.playState === "running");
			while (!sliding()) await new Promise(requestAnimationFrame);
			let [bare, frames] = [0, 0];
			for (; sliding(); frames++) {
				if (!panes.some((pane) => getComputedStyle(pane).visibility === "visible" && getComputedStyle(pane).translate === "none")) bare++;
				await new Promise(requestAnimationFrame);
			}
			return { bare, frames };
		});
		await scrollTo(page, step);
		const seen = await look;
		expect(seen.frames).toBeGreaterThan(5);
		expect(seen.bare, "frames with paper showing through").toBe(0);
	}
	await scrollTo(page, 4);
	await page.waitForTimeout(200);
	await scrollTo(page, 2);
	expect(await sceneNow(page)).toMatchObject({ shown: ["eAssess"] });
});

test("a normal scroll skips no project", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	await scrollTo(page, 1);
	await page.evaluate(() => {
		window.arrived = new Set();
		const look = () => {
			const card = document.querySelector(".project-card.is-now");
			if (getComputedStyle(card.querySelector(".project-card__window")).translate === "none") arrived.add(card.querySelector(".project-card__title").textContent);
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
			await expect(card.locator("img:visible")).toHaveCount(2);
		}
		await expect(page.locator(".projects-grid")).toHaveCSS("position", "static");
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
	});
}
