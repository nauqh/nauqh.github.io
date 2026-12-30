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

test("study notes link to the corresponding projects", async ({ page }) => {
	await page.goto("/");
	const notes = page.locator("#qualification .note");
	expect(await notes.evaluateAll(links => links.map(link => link.getAttribute("href")))).toEqual(["visualisation.html", "https://www.minuri.tech/"]);
	for (const picture of await notes.locator("img").all()) {
		await picture.scrollIntoViewIfNeeded();
		await expect.poll(() => picture.evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
	}
});
