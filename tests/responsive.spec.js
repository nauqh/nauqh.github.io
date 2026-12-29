const { test, expect } = require("./portfolio");

test("hero clearance and layout transitions", async ({ page }) => {
	await page.goto("/");
	const loadedFonts = await page.evaluate(async () => {
		await document.fonts.ready;
		return [...document.fonts].filter(font => font.status === "loaded").map(font => font.family);
	});
	expect(loadedFonts).toEqual(expect.arrayContaining(["Poppins", "Shantell Sans"]));

	for (const [width, height] of [[320, 568], [767, 375], [768, 1024], [992, 640], [1440, 900]]) {
		await test.step(`${width} x ${height}`, async () => {
			await page.setViewportSize({ width, height });
			const layout = await page.evaluate(async () => {
				await document.fonts.ready;
				const box = selector => document.querySelector(selector).getBoundingClientRect();
				const intro = box(".home__intro");
				const desk = box(".desk__setup");
				const heading = box(".home__name");
				const cards = [...document.querySelectorAll(".project-card")];
				return {
					overflow: document.documentElement.scrollWidth - innerWidth,
					headerGap: intro.top - box(".nav").bottom,
					deskGap: innerWidth < 768 ? desk.top - intro.bottom : desk.left - intro.right,
					titleGap: heading.top - Math.max(intro.bottom, box(".desk__keys").bottom),
					columns: new Set(cards.map(card => card.offsetLeft)).size,
				};
			});
			expect(layout.overflow).toBeLessThanOrEqual(0);
			expect(layout.headerGap).toBeGreaterThan(0);
			expect(layout.deskGap).toBeGreaterThan(0);
			expect(layout.titleGap).toBeGreaterThan(0);
			expect(layout.columns).toBe(width < 768 ? 1 : width < 1200 ? 2 : 3);
		});
	}
});
