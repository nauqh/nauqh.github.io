const { test, expect } = require("./portfolio");

// The ruler's first track is October 2020.
const track = date => (Number(date.slice(0, 4)) - 2020) * 12 + Number(date.slice(5)) - 9;

test("ruler strips match the dates written in both sections", async ({ page }) => {
	await page.goto("/");
	const strips = await page.locator(".ruler__strips span").evaluateAll(els => els.map(el => [
		el.dataset.cursor,
		Number(el.style.getPropertyValue("--from")),
		Number(el.style.getPropertyValue("--months")),
	]));
	const written = await page.locator(".degrees li, .job-head, .roles li").evaluateAll(els => els.map(el => [
		el.querySelector(".degrees__dates, .job-dates").textContent.split(",")[0].trim(),
		...[...el.querySelectorAll("time")].map(time => time.dateTime),
	]));
	const last = await page.locator(".ruler__strips").evaluate(el => getComputedStyle(el).gridTemplateColumns.split(" ").length);
	const expected = written.map(([text, from, to]) => [text, track(from), (to ? track(to) : last) - track(from) + 1]);
	expect(strips).toHaveLength(7);
	expect(strips.sort()).toEqual(expected.sort());
});

test("ruler stays to scale and every label is readable", async ({ page }) => {
	await page.goto("/");
	for (const width of [320, 360, 390, 600, 767, 768, 992, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		const result = await page.locator(".ruler").evaluate(ruler => {
			const all = ruler.querySelector(".ruler__strips").getBoundingClientRect();
			const strips = [...ruler.querySelectorAll("span")];
			const inside = (a, b) => a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom;
			const clear = (a, b) => a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom;
			// A label fits its own space or, when that is too short, sits clear of every strip.
			const readable = el => {
				const range = document.createRange();
				range.selectNodeContents(el);
				const text = range.getBoundingClientRect();
				return text.left >= 0 && text.right <= innerWidth
					&& (inside(text, el.getBoundingClientRect()) || strips.every(strip => clear(text, strip.getBoundingClientRect())));
			};
			return {
				unreadable: [...ruler.querySelectorAll("b, span, em")].filter(el => !readable(el)).map(el => el.textContent),
				drift: Math.max(...strips.map(el => Math.abs((el.getBoundingClientRect().left - all.left) / all.width - (el.style.getPropertyValue("--from") - 1) / 75))),
				overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			};
		});
		expect(result.unreadable, `${width}px`).toEqual([]);
		expect(result.drift, `${width}px`).toBeLessThan(0.004);
		expect(result.overflow, `${width}px`).toBeLessThanOrEqual(0);
	}
});
