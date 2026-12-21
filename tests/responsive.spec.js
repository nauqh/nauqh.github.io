const { test, expect } = require("./portfolio");

test("hero clearance and layout transitions", async ({ page }) => {
	await page.goto("/");
	const loadedFonts = await page.evaluate(async () => {
		await document.fonts.ready;
		return [...document.fonts].filter(font => font.status === "loaded").map(font => font.family);
	});
	expect(loadedFonts).toEqual(expect.arrayContaining(["Poppins", "Shantell Sans"]));

	const ratios = [];
	for (const [width, height] of [
		[320, 568], [390, 844], [767, 375], [768, 1024], [834, 1112],
		[991, 768], [992, 640], [1280, 800], [1440, 900], [1920, 1080],
	]) {
		await test.step(`${width} x ${height}`, async () => {
			await page.setViewportSize({ width, height });
			const layout = await page.evaluate(async () => {
				await document.fonts.ready;
				const box = selector => document.querySelector(selector).getBoundingClientRect();
				const intro = box(".home__intro");
				const desk = box(".desk__setup");
				const heading = box(".home__name");
				const columns = getComputedStyle(document.querySelector(".agents__flow")).gridTemplateColumns;
				return {
					overflow: document.documentElement.scrollWidth - innerWidth,
					headerGap: intro.top - box(".nav").bottom,
					deskGap: innerWidth < 768 ? desk.top - intro.bottom : desk.left - intro.right,
					titleGap: heading.top - Math.max(intro.bottom, box(".desk__keys").bottom),
					columns: columns.split(" ").length,
					titleRatio: parseFloat(getComputedStyle(document.querySelector(".home__name")).fontSize) / innerWidth,
				};
			});
			expect(layout.overflow).toBeLessThanOrEqual(0);
			expect(layout.headerGap).toBeGreaterThan(0);
			expect(layout.deskGap).toBeGreaterThan(0);
			expect(layout.titleGap).toBeGreaterThan(0);
			expect(layout.columns).toBe(width < 768 ? 1 : width < 992 ? 2 : 4);
			if (width >= 1280) ratios.push(layout.titleRatio);
		});
	}
	expect(Math.max(...ratios) / Math.min(...ratios)).toBeLessThan(1.1);
});
