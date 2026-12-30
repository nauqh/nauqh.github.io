const { test, expect } = require("./portfolio");

const names = ["Tierra Chatbot", "T.i.", "fb-agent", "eAssess", "Minuri", "alfred"];

test("the keyboard reaches each project, and closing one returns there", async ({ page }) => {
	await page.goto("/");
	const cards = page.locator(".project-card");
	await expect(cards).toHaveCount(names.length);
	await cards.first().focus();
	for (const [i, name] of names.entries()) {
		if (i) await page.keyboard.press("Tab");
		const card = cards.nth(i);
		await expect(card).toBeFocused();
		await expect(card).toBeInViewport();
		await page.keyboard.press("Enter");
		const sheet = page.getByRole("dialog", { name });
		await expect(sheet.locator(":focus")).toHaveCount(1);
		await expect(sheet.getByText("Made for")).toBeVisible();
		await expect(sheet.getByText("Built with")).toBeVisible();
		await expect(sheet.locator("#drawerLink")).toHaveJSProperty("href", await card.evaluate(link => link.href));
		await sheet.locator("#drawerImg").evaluate(img => img.decode());
		await page.keyboard.press("Escape");
		await expect(sheet).toBeHidden();
		await expect(card).toBeFocused();
	}
	await page.keyboard.press("Tab");
	await expect(page.getByRole("link", { name: "all works here" })).toBeFocused();
});

test("the first project waits behind the Greyfall picture, then stands still until it is in place", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	for (const width of [1280, 390]) {
		await page.setViewportSize({ width, height: 800 });
		await expect.poll(() => page.evaluate(async () => {
			const box = selector => document.querySelector(selector).getBoundingClientRect();
			const picture = ".building__mount .building__shots";
			const project = ".project-card__window";
			// Scrolls until the Greyfall picture has its top at this height of the window.
			const bring = async top => {
				lenis.scrollTo(scrollY + box(picture).top - top, { immediate: true });
				for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
			};
			await bring(300);
			const [frame, page] = [box(picture), box(project)];
			const hidden = page.left >= frame.left - 1 && page.right <= frame.right + 1 && Math.abs(page.top - frame.top) < 2 && page.bottom <= frame.bottom + 9;
			const { left, top } = frame;
			const covered = document.querySelector(picture).contains(document.elementFromPoint(left + 40, top + 40));
			const stop = innerHeight * 0.24;
			const tops = [];
			for (const passed of [50, 250, 450]) {
				await bring(stop - passed);
				tops.push(box(project).top);
			}
			return { hidden, covered, still: tops.every(top => Math.abs(top - stop) < 2) };
		}), `at ${width}px`).toEqual({ hidden: true, covered: true, still: true });
	}
});
