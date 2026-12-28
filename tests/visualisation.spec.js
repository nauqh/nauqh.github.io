const { test, expect } = require("@playwright/test");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const errors = [];
const rows = file =>
	readFileSync(path.join(__dirname, "../data", file), "utf8").trim().split(/\r?\n/).slice(1).map(row => row.split(","));

// Moves the text beside a chart until the given step is the one being read
const read = (page, scene, step) =>
	page.locator(`${scene} .step`).nth(step).evaluate(element => {
		const box = element.getBoundingClientRect();
		scrollBy({ top: box.top + box.height / 2 - innerHeight / 2, behavior: "instant" });
	});

test.beforeEach(async ({ page }) => {
	errors.length = 0;
	page.on("pageerror", error => errors.push(error.message));
	await page.setViewportSize({ width: 1280, height: 680 });
	await page.route(/^https:\/\/(?!cdn\.jsdelivr\.net)/, route => route.abort());
	await page.goto("/visualisation.html");
	await expect(page.locator("#genre-bar-chart-container rect")).toHaveCount(165);
});

test.afterEach(() => expect(errors, "Uncaught browser errors").toEqual([]));

test("the bars turn from tracks into genres and open every decade", async ({ page }) => {
	const title = page.locator("#genres-scene .chart-title");
	const values = page.locator("#genre-bar-chart-container .value");
	const names = page.locator("#genre-bar-chart-container .genre-name:not([display])");

	await read(page, "#genres-scene", 0);
	await expect(title).toHaveText("Tracks by Decade");
	const tracks = rows("tracks_by_decade.csv").slice(1).map(([, count]) => Number(count).toLocaleString("en"));
	await expect(values).toHaveText(tracks);

	await page.locator("#tracks-genres-toggle").check();
	await expect(title).toHaveText("Genres by Decade");
	const genres = rows("genre_counts.csv");
	const decades = rows("tracks_by_decade.csv").slice(1).map(([decade]) => decade);
	await expect(values).toHaveText(decades.map(decade => new Set(genres.filter(row => row[0] === decade).map(row => row[1])).size.toLocaleString("en")));

	for (const [i, decade] of decades.entries()) {
		await read(page, "#genres-scene", i + 3);
		await expect(page.locator("#genres-scene .is-on h3")).toHaveText(decade);
		await expect(names).toHaveText(genres.filter(row => row[0] === decade).slice(0, 15).map(row => row[1]));
	}
	await expect(title).toHaveText("Top Genres by Decade");
});

test("a chart left halfway between two steps still shows real data", async ({ page }) => {
	const genres = rows("genre_counts.csv");
	const heights = page.locator("#genre-bar-chart-container g[fill]:nth-child(6) rect"); // the 1970s
	const measure = () => heights.evaluateAll(all => all.map(bar => Number(bar.getAttribute("height"))));
	const counts = genres.filter(row => row[0] === "1970s").slice(0, 15).map(row => Number(row[2]));

	for (const [way, expected] of [[0.45, counts.map(() => 1)], [0.55, counts.map(count => count / counts[0])]]) {
		await page.locator("#genres-scene .step").nth(1).evaluate((step, share) => {
			const middle = element => element.getBoundingClientRect().top + element.getBoundingClientRect().height / 2;
			const [from, to] = [middle(step), middle(step.nextElementSibling)];
			scrollBy({ top: from + (to - from) * share - innerHeight / 2, behavior: "instant" });
		}, way);
		await expect.poll(async () => {
			const all = await measure();
			return all.map(height => (height / all[0]).toFixed(3));
		}).toEqual(expected.map(share => share.toFixed(3)));
	}

	// Radar: between the 1950s and the 1960s
	await page.locator("#charts-container").evaluate(track => {
		const box = track.getBoundingClientRect();
		scrollBy({ top: box.top + (box.height - innerHeight) * 0.34, behavior: "instant" });
	});
	await expect(page.locator(".century-decade")).toHaveText("1950s");
	const audio = rows("decade_audio.csv").find(row => row[0] === "1950s");
	await expect(page.locator(".axisvalue").first()).toHaveText(Number(audio[7]).toFixed(2));
});

test("radar, loudness and tempo show the numbers in the data", async ({ page }) => {
	const audio = rows("decade_audio.csv").slice(1);
	await page.locator("#audio-tempo-chart-container").scrollIntoViewIfNeeded();
	await expect(page.locator("#audio-loudness-chart-container .row-value")).toHaveText(audio.map(row => Number(row[4]).toFixed(2).replace("-", "\u2212")));
	await expect(page.locator("#audio-tempo-chart-container .value")).toHaveText(audio.map(row => Number(row[11]).toFixed(1)));

	for (const [k, decade] of [[0, "1920s"], [10, "2020s"]]) {
		await page.locator("#charts-container").evaluate((track, step) => {
			const box = track.getBoundingClientRect();
			scrollBy({ top: box.top + ((box.height - innerHeight) * step) / 10, behavior: "instant" });
		}, k);
		await expect(page.locator(".century-decade")).toHaveText(decade);
		await expect(page.locator(".axisvalue").first()).toHaveText(Number(audio[k][7]).toFixed(2));
	}
	// Pointing at a loudness bar borrows its decade
	await page.locator(".row-label").first().hover();
	await expect(page.locator(".century-decade")).toHaveText("1920s");
});

test("each feature step lights its own line", async ({ page }) => {
	const steps = page.locator("#features-scene .step");
	await expect(steps).toHaveCount(8);
	for (let i = 1; i < 8; i++) {
		await read(page, "#features-scene", i);
		const name = (await steps.nth(i).locator("h3").textContent()).toLowerCase();
		await expect(page.locator('.line-name[font-weight="700"]')).toHaveText(name);
	}
});

test("a decade changes the network and its playlist", async ({ page }) => {
	const lead = page.locator(".network__lead");
	await expect(lead).toContainText("226 collaborations between 305 artists of the 1950s");
	const before = await page.locator(".playlist").getAttribute("src");
	await page.locator('.picker input[value="1980s"]').check({ force: true });
	await expect(lead).toContainText("artists of the 1980s");
	await expect(page.locator(".network__decade")).toHaveText("1980s");
	expect(await page.locator(".playlist").getAttribute("src")).not.toBe(before);
});

test("without its data the page is a plain article", async ({ page }) => {
	await page.route("**/data/**", route => route.abort());
	await page.reload();
	await expect(page.locator("html")).not.toHaveClass(/js/);
	await expect(page.locator(".stage").first()).toBeHidden();
	await expect(page.getByText("The defining sound of the emergent youth culture")).toBeVisible();
	errors.length = 0; // the failed loads are the point here
});
