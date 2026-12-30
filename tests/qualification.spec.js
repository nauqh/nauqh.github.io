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

test("study notes land a little before their degrees end and lift on the way back", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/#qualification");
	const ruler = page.locator(".ruler");
	const [first, last] = [page.locator(".degrees .note").first(), page.locator(".degrees .note").last()];
	const coveredBy = (el) => el.evaluate((node) => {
		const box = node.getBoundingClientRect();
		return document.elementFromPoint(box.x + 20, box.y + box.height / 2).closest(".note") !== null;
	});
	const run = (months) => page.locator(".studied").evaluate((el, months) => {
		const way = parseFloat(el.style.getPropertyValue("--room")) + innerHeight * 0.05;
		lenis.scrollTo(scrollY + el.getBoundingClientRect().top - innerHeight * 0.23 + way * months / 75, { immediate: true });
	}, months);

	await run(36);
	await expect(first).toHaveCSS("opacity", "0");
	const held = (await ruler.boundingBox()).y;
	await run(39);
	await expect(first).toHaveCSS("opacity", "1");
	await expect.poll(async () => {
		const box = await first.boundingBox();
		return box.y + box.height;
	}).toBeLessThan(held);
	await run(60);
	await expect(last).toHaveCSS("opacity", "0");
	await run(63);
	await expect(last).toHaveCSS("opacity", "1");
	expect(Math.abs((await ruler.boundingBox()).y - held)).toBeLessThan(1.5);
	for (const degree of await page.locator(".degrees li:has(.note)").all()) {
		await expect.poll(() => coveredBy(degree.locator(".degrees__dates"))).toBe(true);
		expect(await coveredBy(degree.locator("h3"))).toBe(false);
	}
	await run(36);
	await expect(first).toHaveCSS("opacity", "0");
	await expect(last).toHaveCSS("opacity", "0");
});

test("without motion the projects stand under their degrees", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/");
	for (const degree of await page.locator(".degrees li:has(.note)").all()) {
		const text = await degree.locator(".degrees__dates + p").boundingBox();
		const note = degree.locator(".note");
		await expect(note).toHaveCSS("opacity", "1");
		expect((await note.boundingBox()).y).toBeGreaterThan(text.y + text.height);
	}
});
