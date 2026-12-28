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
	// On phones each degree's own line marks the same months.
	const marks = await page.locator(".degrees li").evaluateAll(els => els.map(el => [
		Number(el.style.getPropertyValue("--from")),
		Number(el.style.getPropertyValue("--months")),
	]));
	expect(marks).toHaveLength(3);
	expect(marks).toEqual(expected.slice(0, 3).map(([, ...months]) => months));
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
			const lines = el => {
				const range = document.createRange();
				range.selectNodeContents(el);
				return range.getClientRects().length;
			};
			return {
				unreadable: [...ruler.querySelectorAll("b, span, em")].filter(el => !readable(el)).map(el => el.textContent),
				drift: Math.max(...strips.map(el => Math.abs((el.getBoundingClientRect().left - all.left) / all.width - (el.style.getPropertyValue("--from") - 1) / 75))),
				wrapped: strips.filter(el => lines(el) > 1).map(el => el.textContent),
				named: strips.filter(el => getComputedStyle(el).fontSize !== "0px").length,
				overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
			};
		});
		expect(result.unreadable, `${width}px`).toEqual([]);
		expect(result.wrapped, `${width}px`).toEqual([]);
		// On phones the strips are plain lines without names.
		expect(result.named, `${width}px`).toBe(width < 768 ? 0 : 7);
		expect(result.drift, `${width}px`).toBeLessThan(0.004);
		expect(result.overflow, `${width}px`).toBeLessThanOrEqual(0);
	}
});

test("on phones each degree keeps its title on one line, with where and when side by side", async ({ page }) => {
	await page.goto("/");
	for (const width of [320, 390, 600]) {
		await page.setViewportSize({ width, height: 844 });
		await page.evaluate(() => document.fonts.ready);
		const degrees = await page.locator(".degrees li").evaluateAll(els => els.map(el => {
			const range = document.createRange();
			range.selectNodeContents(el.querySelector("h3").lastChild);
			const place = el.querySelector("h3 + p").getBoundingClientRect();
			const dates = el.querySelector(".degrees__dates").getBoundingClientRect();
			return { lines: range.getClientRects().length, level: place.top === dates.top, apart: place.right <= dates.left };
		}));
		expect(degrees, `${width}px`).toEqual(Array(3).fill({ lines: 1, level: true, apart: true }));
	}
});

test("each project note keeps its own words on the paper and lies clear of everyone else's", async ({ page }) => {
	await page.goto("/");
	for (const width of [320, 390, 600, 767, 768, 900, 1024, 1199, 1200, 1440, 2048]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		const notes = await page.locator("#qualification .note").evaluateAll(els => {
			const words = el => {
				const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
				const boxes = [];
				while (walker.nextNode()) {
					if (!walker.currentNode.data.trim()) continue;
					const range = document.createRange();
					range.selectNodeContents(walker.currentNode);
					boxes.push(...[...range.getClientRects()].map(box => ({ box, text: walker.currentNode.data.trim(), note: walker.currentNode.parentElement.closest(".note") })));
				}
				return boxes.filter(({ box }) => box.width);
			};
			// The paper is tilted, so measure on the paper itself.
			const onPaper = (note, x, y) => {
				const sheet = note.querySelector("svg").getScreenCTM().inverse();
				const at = new DOMPoint(x, y).matrixTransform(sheet);
				return at.x >= 0 && at.x <= 300 && at.y >= 0 && at.y <= 200;
			};
			const all = [...words(document.querySelector("#qualification")), ...[...document.querySelectorAll(".ruler__strips span")].map(el => ({ box: el.getBoundingClientRect(), text: el.textContent }))];
			return els.map(note => {
				const corners = ({ left, right, top, bottom }) => [[left, top], [right, top], [left, bottom], [right, bottom], [(left + right) / 2, (top + bottom) / 2]];
				const box = note.getBoundingClientRect();
				return {
					covered: all.filter(word => word.note !== note && corners(word.box).some(at => onPaper(note, ...at))).map(({ text }) => text),
					spilled: all.filter(word => word.note === note && !corners(word.box).every(at => onPaper(note, ...at))).map(({ text }) => text),
					inPage: box.left >= 0 && box.right <= innerWidth,
				};
			});
		});
		expect(notes, `${width}px`).toEqual(Array(2).fill({ covered: [], spilled: [], inPage: true }));
	}
	expect(await page.locator("#qualification .note").evaluateAll(els => els.map(el => el.getAttribute("href")))).toEqual(["visualisation.html", "https://www.minuri.tech/"]);
});

test("the notes wait out of sight, then stick to the page as you reach them", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.setViewportSize({ width: 390, height: 664 });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const notes = page.locator("#qualification .note");
	await expect(notes).toHaveCount(2);
	for (const note of await notes.all()) {
		await expect(note).toHaveCSS("opacity", "0");
		await note.evaluate(el => lenis.scrollTo(scrollY + el.getBoundingClientRect().top - innerHeight / 3, { immediate: true }));
		await expect(note).toHaveCSS("opacity", "1");
		await expect.poll(() => note.evaluate(el => el.getAnimations({ subtree: true }).length)).toBe(0);
		await expect(note.locator(".note__paper")).toHaveCSS("transform", "none");
	}
});
