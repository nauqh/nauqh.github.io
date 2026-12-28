const { test, expect } = require("./portfolio");

const names = ["Tierra Chatbot", "T.i.", "fb-agent", "eAssess", "Minuri", "alfred"];

const open = async (page, reducedMotion = "no-preference") => {
	await page.emulateMedia({ reducedMotion });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	await page.evaluate(() => document.fonts.ready);
};

for (const [width, height] of [[2048, 1010], [1920, 950], [1440, 900], [1280, 680], [1200, 700], [1199, 700], [834, 1112], [768, 900], [767, 900], [390, 664], [320, 568]]) {
	test(`the projects are as wide as the Greyfall card and the words stay off the pictures at ${width} x ${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await open(page, "reduce");
		const cards = await page.locator(".project-card").evaluateAll((els) => Promise.all(els.map(async (card) => {
			const get = (part) => card.querySelector(`.project-card__${part}`);
			const rect = (el) => el.getBoundingClientRect();
			const shot = get("shot");
			shot.loading = "eager";
			await shot.decode();
			const [box, cover, picture, title, line, tab] = [card, get("window"), shot, get("title"), get("line"), get("meta")].map(rect);
			// The plus mark is drawn by CSS, so its box comes from its style.
			const plus = getComputedStyle(get("window"), "::after");
			const plusBottom = cover.top + parseFloat(plus.top) + parseFloat(plus.height);
			const drawn = Math.min(picture.height, picture.width / (shot.naturalWidth / shot.naturalHeight));
			return {
				name: get("title").textContent,
				left: box.left,
				right: box.right,
				top: box.top,
				bottom: line.bottom,
				tabbed: Math.abs(tab.left - cover.left) < 1 && tab.top < cover.top && tab.bottom > cover.top && tab.right + 20 < cover.right,
				below: title.top >= cover.bottom && line.top >= title.bottom,
				clear: picture.top + (picture.height - drawn) / 2 > plusBottom,
				whole: Math.min(picture.left - cover.left, cover.right - picture.right, picture.top - cover.top, cover.bottom - picture.bottom) > cover.height * 0.05,
				inside: [title, line, tab].every((part) => part.left >= box.left - 1 && part.right <= box.right + 1),
				short: line.height < 2.5 * parseFloat(getComputedStyle(get("line")).lineHeight),
			};
		})));
		expect(cards.map((card) => card.name)).toEqual(names);
		for (const card of cards) {
			expect(card, card.name).toMatchObject({ tabbed: true, below: true, clear: true, whole: true, inside: true, short: true });
			expect(card.bottom - card.top, `${card.name} leaves room in the window`).toBeLessThan(height * (width < 768 ? 1 : 0.8));
		}
		// On phones that card reaches both edges, so there the projects keep to the shared column.
		const [title, edge] = await Promise.all([".work .section__title", width < 768 ? ".roles" : "#building"].map((part) => page.locator(part).evaluate((el) => el.getBoundingClientRect().toJSON())));
		expect(title.left, "the title starts on the same edge").toBeCloseTo(edge.left, 0);
		expect(Math.min(...cards.map((card) => card.left)), "the left edge").toBeCloseTo(edge.left, 0);
		expect(Math.max(...cards.map((card) => card.right)), "the right edge").toBeCloseTo(edge.right, 0);
		const columns = width < 768 ? 1 : width < 1200 ? 2 : 3;
		cards.forEach((card, i) => {
			if (i % columns) {
				expect(card.top, `${card.name} is level with its neighbour`).toBeCloseTo(cards[i - 1].top, 0);
				expect(card.left).toBeGreaterThan(cards[i - 1].right);
			} else if (i) {
				expect(card.top, `${card.name} starts a new row`).toBeGreaterThan(Math.max(...cards.slice(i - columns, i).map((above) => above.bottom)));
			}
		});
		expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
	});
}

test("the mouse lifts a project off its folder, and a click on its picture or name opens it and keeps the place", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	const card = page.locator(".project-card").nth(2);
	await card.scrollIntoViewIfNeeded();
	await expect(card).toHaveCSS("opacity", "1");
	await card.hover();
	await expect(card.locator(".project-card__img")).toHaveCSS("rotate", "-1.5deg");
	await expect(page.locator(".project-card__img").nth(3)).toHaveCSS("rotate", "none");
	const sheet = page.getByRole("dialog", { name: "fb-agent" });
	for (const part of ["window", "title"]) {
		await card.locator(`.project-card__${part}`).click();
		const before = await page.evaluate(() => scrollY);
		await expect(sheet).toBeVisible();
		await page.keyboard.press("Escape");
		await expect(sheet).toBeHidden();
		await expect(page.locator("html")).not.toHaveClass(/is-turning/);
		expect(await page.evaluate(() => scrollY)).toBe(before);
	}
});

test("the keyboard reaches each project, and closing one returns there", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	const cards = page.locator(".project-card");
	await cards.first().focus();
	for (let i = 0; i < names.length; i++) {
		if (i) await page.keyboard.press("Tab");
		await expect(cards.nth(i)).toBeFocused();
		await expect(cards.nth(i)).toBeInViewport();
		await expect(cards.nth(i)).toHaveCSS("opacity", "1");
		await expect(cards.nth(i).locator(".project-card__folder")).toHaveCSS("outline-style", "solid");
	}
	await page.keyboard.press("Enter");
	await expect(page.getByRole("dialog", { name: "alfred" })).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(cards.last()).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(page.getByRole("link", { name: "all works here" })).toBeFocused();
});
