const { test, expect } = require("./portfolio");

test("every job and every part of the current one shows without a click", async ({ page }) => {
	await page.goto("/");
	const section = page.locator("#experience");
	for (const width of [320, 390, 768, 834, 1024, 1199, 1200, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		for (const name of [
			"Automation Engineer", "Learning platform", "Data management", "AI teaching assistant",
			"Operations Executive", "Operations Lead", "Peer Mentor",
		]) {
			await expect(section.getByRole("heading", { name })).toBeVisible();
		}
		const astray = await section.evaluate((el) => {
			const parts = [...el.querySelectorAll(".pass :is(h3, h4, p)")];
			// As wide as the words: a heading's own box runs the whole width of its row.
			const box = (part) => {
				const { top, bottom } = part.getBoundingClientRect();
				const words = document.createRange();
				words.selectNodeContents(part);
				const { left, right } = words.getBoundingClientRect();
				return { top, bottom, left, right };
			};
			return parts.filter((a, i) => {
				const pass = a.closest(".pass").getBoundingClientRect();
				return box(a).left < pass.left || box(a).right > pass.right || box(a).bottom > pass.bottom || parts.slice(i + 1).some((b) =>
					box(a).left < box(b).right && box(b).left < box(a).right && box(a).top < box(b).bottom - 0.5 && box(b).top < box(a).bottom - 0.5,
				);
			}).map((part) => part.textContent.trim());
		});
		expect(astray, `out of its place at ${width}px`).toEqual([]);
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	}
	expect(await section.getByRole("link").evaluateAll((els) => els.map((el) => el.href))).toEqual([
		"https://eassess.vercel.app/",
		"https://github.com/nauqh/ti",
	]);
});

test("all four passes hang from one rail in one window, and from each other where it is narrow", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await page.goto("/");
	await page.evaluate(() => document.fonts.ready);
	const hang = () => page.locator(".roles").evaluate((list) => {
		const top = list.getBoundingClientRect().top;
		const passes = [...list.querySelectorAll(".pass")].map((el) => el.getBoundingClientRect());
		return {
			// Where each strap comes from: the rail, or the number of the pass above.
			from: [...list.children].map((el) => {
				const start = el.getBoundingClientRect().top;
				const pass = el.querySelector(".pass");
				const strap = getComputedStyle(pass, "::before");
				const end = pass.getBoundingClientRect().bottom - pass.clientTop - parseFloat(strap.bottom) - parseFloat(strap.height);
				if (!(end <= start)) return "nothing";
				return Math.abs(start - top) < 1 ? "rail" : passes.findIndex((pass) => Math.abs(pass.bottom - start) < 1);
			}),
			bottom: Math.max(...passes.map((pass) => pass.bottom)),
		};
	});
	const wide = await hang();
	expect(wide.from).toEqual(["rail", "rail", "rail", "rail"]);
	const title = await page.locator("#experience .section__title").evaluate((el) => el.getBoundingClientRect().top);
	expect(wide.bottom - title).toBeLessThan(680);
	await page.setViewportSize({ width: 834, height: 1112 });
	expect((await hang()).from).toEqual(["rail", 0, 0, 0]);
	await page.setViewportSize({ width: 390, height: 664 });
	expect((await hang()).from).toEqual(["rail", 0, 1, 2]);
});

test("the passes drop once you reach them, and swing when the mouse brushes past", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const jobs = page.locator(".roles > li");
	const passes = page.locator(".pass");
	for (const job of await jobs.all()) await expect(job).toHaveCSS("opacity", "0");
	await page.mouse.move(5, 340);
	// The keyboard gets there too: focus brings the link, and with it the passes, into view.
	const link = page.getByRole("link", { name: "sit the demo exam" });
	await link.focus();
	for (const job of await jobs.all()) await expect(job).toHaveCSS("opacity", "1");
	await expect.poll(() => passes.evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length)).toBe(0);
	await expect(link).toBeFocused();
	await expect(link).toBeInViewport({ ratio: 1 });

	const { x, y } = await passes.nth(1).boundingBox();
	await page.mouse.move(x - 8, y + 200);
	await page.mouse.move(x + 8, y + 200);
	const turns = await passes.nth(1).evaluate(async (el) => {
		const turns = [];
		do {
			turns.push(parseFloat(getComputedStyle(el).rotate) || 0);
			await new Promise(requestAnimationFrame);
		} while (el.getAnimations().length);
		return turns;
	});
	// Pushed from the left it goes right first, which is a negative turn around its hook.
	expect(Math.min(...turns)).toBeLessThan(-1);
	expect(Math.min(...turns)).toBeGreaterThan(-4);
	await expect(passes.nth(1)).toHaveCSS("rotate", "none");
});
