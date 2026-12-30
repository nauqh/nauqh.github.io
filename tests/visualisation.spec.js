const { test, expect } = require("@playwright/test");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const rows = file =>
	readFileSync(path.join(__dirname, "../data", file), "utf8").trim().split(/\r?\n/).slice(1).map(row => row.split(","));

const tracks = rows("tracks_by_decade.csv").slice(1);
const decades = tracks.map(([decade]) => decade);
const totals = Object.fromEntries(tracks);
const genres = rows("genre_counts.csv");

const read = (page, scene, step) =>
	page.locator(`${scene} .step`).nth(step).evaluate(el => el.scrollIntoView({ block: "center", behavior: "instant" }));

test.use({ viewport: { width: 1280, height: 680 } });

test.beforeEach(async ({ page }) => {
	await page.route(/^https:/, route => route.abort());
	await page.goto("/visualisation.html");
	await expect(page.locator(".row-label").first()).toBeVisible();
});

test.afterEach(async ({ page }) => expect(await page.pageErrors()).toEqual([]));

test("the thumb scrolls the story without reserving a track", async ({ page }) => {
	const thumb = page.getByRole("scrollbar", { name: "Page position" });
	const { x, y, width, height } = await thumb.boundingBox();
	const viewport = page.viewportSize();
	expect(x + width).toBe(viewport.width);
	await expect(thumb).toHaveCSS("border-right-width", "0px");
	await expect(page.locator("html")).toHaveCSS("scrollbar-width", "none");
	expect(await page.locator(".header").evaluate(el => el.getBoundingClientRect().right)).toBe(viewport.width);

	await page.mouse.move(x + width / 2, y + height / 2);
	await page.mouse.down();
	await page.mouse.move(x + width / 2, viewport.height - height / 2);
	await page.mouse.up();
	await expect(thumb).toHaveAttribute("aria-valuenow", "100");
	await expect(page.locator(".footer")).toBeInViewport();

	await page.keyboard.press("Home");
	await expect(thumb).toHaveAttribute("aria-valuenow", "0");
});

test("the first painting hangs on the wall of the title page, and the text stays readable on the next one", async ({ page }) => {
	const lyrics = page.locator(".lyrics");
	const wall = await page.locator(".header").evaluate(header => getComputedStyle(header).backgroundColor);
	await expect(page.locator(".painting").first()).toHaveCSS("background-color", wall);
	await expect(lyrics).toHaveCSS("color", "rgb(27, 27, 27)");
	await page.locator(".opening").evaluate(opening => scrollTo({ top: opening.offsetTop + (opening.offsetHeight - innerHeight) / 3, behavior: "instant" }));
	await expect(page.locator(".lyrics .is-on")).toHaveText(/songs from our childhood/);
	await expect(lyrics).toHaveCSS("color", "rgb(245, 244, 240)");
});

test("the bars turn from tracks into genres and open every decade", async ({ page }) => {
	const title = page.locator("#genres-scene .chart-title");
	const values = page.locator("#genre-bar-chart-container .value");
	const names = page.locator("#genre-bar-chart-container .genre-name:not([display])");

	await read(page, "#genres-scene", 0);
	await expect(title).toHaveText("Tracks by Decade");
	await expect(values).toHaveText(tracks.map(([, count]) => Number(count).toLocaleString("en")));

	await page.locator("#tracks-genres-toggle").check();
	await expect(title).toHaveText("Genres by Decade");
	await expect(values).toHaveText(decades.map(decade => new Set(genres.filter(row => row[0] === decade).map(row => row[1])).size.toLocaleString("en")));

	for (const [i, decade] of decades.entries()) {
		await read(page, "#genres-scene", i + 3);
		await expect(page.locator("#genres-scene .is-on h3")).toHaveText(decade);
		const top = genres.filter(row => row[0] === decade).slice(0, 15);
		await expect(names).toHaveText(top.map(row => row[1]));
		await expect(page.locator("#genre-bar-chart-container .genre-count")).toHaveText(top.map(row => Number(row[2]).toLocaleString("en")));
	}
	await expect(title).toHaveText("Top Genres by Decade");
});

test("radar, loudness and tempo show the numbers in the data", async ({ page }) => {
	const audio = rows("decade_audio.csv").slice(1);
	await page.locator("#audio-tempo-chart-container").scrollIntoViewIfNeeded();
	await expect(page.locator("#audio-loudness-chart-container .row-value")).toHaveText(audio.map(row => Number(row[4]).toFixed(2).replace("-", "\u2212")));
	await expect(page.locator("#audio-tempo-chart-container .value")).toHaveText(audio.map(row => Number(row[11]).toFixed(1)));

	// Stop between two decades: the radar must show an actual reading, not an interpolation.
	await page.locator("#charts-container").evaluate(track => {
		const box = track.getBoundingClientRect();
		scrollBy({ top: box.top + (box.height - innerHeight) * 0.34, behavior: "instant" });
	});
	await expect(page.locator(".century-decade")).toHaveText("1950s");
	await expect(page.locator(".axisvalue").first()).toHaveText(Number(audio.find(row => row[0] === "1950s")[7]).toFixed(2));
});

test("each wave is as high as its genre was at its peak", async ({ page }) => {
	const peak = genre => Math.round(Math.max(...genres.filter(row => row[1] === genre).map(([decade, , count]) => 100 * count / totals[decade])));
	const labels = page.locator('#waves-chart-container .wave-peak:not([opacity="0"])');
	const all = ["tango", "classic bollywood", "adult standards", "rock", "pop"];

	for (const [i, genres] of [[], ["tango"], ["classic bollywood"], ["jazz"], ["rock"], ["pop"], all].entries()) {
		await read(page, "#waves-scene", i);
		await expect(labels).toHaveText(genres.map(genre => `${genre} ${peak(genre)}%`));
	}
});

test("the story of the network and the ending show the numbers in the data", async ({ page }) => {
	const artists = JSON.parse(readFileSync(path.join(__dirname, "../data/decade_artists.json"), "utf8"));
	const known = new Set(rows("network_nodes.csv").map(([id]) => id));
	const pairs = rows("network_edges.csv");
	const networkOf = decade => {
		const ids = new Set(artists[decade].filter(id => known.has(id)));
		const links = pairs.filter(([a, b]) => ids.has(a) && ids.has(b));
		return { links: links.length, artists: ids.size, tied: new Set(links.flatMap(([a, b]) => [a, b])).size };
	};

	for (const step of await page.locator("#ties-scene .step").all()) {
		const { links } = networkOf(await step.locator("h3").textContent());
		await expect(step.locator(".find")).toHaveText(`${links.toLocaleString("en")} collaborations.`);
	}
	const biggest = decade => 100 * Math.max(...genres.filter(row => row[0] === decade).map(row => row[2])) / totals[decade];
	const tied = decade => (100 * networkOf(decade).tied) / networkOf(decade).artists;
	await expect(page.locator(".ending-value")).toHaveText(
		[biggest("1920s"), biggest("2020s"), tied("1920s"), tied("2020s")].map(value => `${Math.round(value)}%`)
	);
});

test("on a large screen the charts grow with the text and still answer the pointer", async ({ page }) => {
	const label = page.locator(".row-label").first();
	// Resizing replaces the SVG. A detached label measures zero until the next poll.
	const height = () => label.evaluate(el => el.getBoundingClientRect().height);
	const before = await height();
	expect(before).toBeGreaterThan(0);
	await page.setViewportSize({ width: 2560, height: 1440 });
	await expect.poll(async () => (await height()) / before).toBeGreaterThan(1.3);
	await page.locator("#charts-container").evaluate(track => track.scrollIntoView({ block: "end", behavior: "instant" }));
	await expect(page.locator(".century-decade")).toHaveText("2020s");
	await label.hover();
	await expect(page.locator(".century-decade")).toHaveText("1920s");
});

// A silent song, as long as asked for
function silence(seconds) {
	const length = 8000 * seconds;
	const wav = Buffer.alloc(44 + length, 128);
	wav.write("RIFF", 0);
	wav.writeUInt32LE(36 + length, 4);
	wav.write("WAVEfmt ", 8);
	wav.writeUInt32LE(16, 16);
	wav.writeUInt32LE(0x00010001, 20); // plain samples, one channel
	wav.writeUInt32LE(8000, 24);
	wav.writeUInt32LE(8000, 28);
	wav.writeUInt32LE(0x00080001, 32); // one byte a sample
	wav.write("data", 36);
	wav.writeUInt32LE(length, 40);
	return { contentType: "audio/wav", body: wav };
}

test("the music waits for a click, follows the decade being read and says what is playing", async ({ page }) => {
	const asked = [];
	await page.route("https://audio-ssl.itunes.apple.com/**", route => {
		asked.push(route.request().url());
		return route.fulfill(silence(200));
	});
	await page.evaluate(() => {
		const { play } = HTMLMediaElement.prototype;
		HTMLMediaElement.prototype.play = function () {
			this.playbackRate = 10; // nobody waits ten seconds for each song here
			return play.call(this);
		};
	});
	const record = page.locator(".record");
	const title = page.locator(".credits-title");
	const artist = page.locator(".credits-artist");
	await read(page, "#genres-scene", 9);
	await expect(page.locator("#genres-scene .is-on h3")).toHaveText("1980s");
	await expect(record).toHaveAttribute("aria-pressed", "false");
	await expect(page.locator(".credits")).toBeHidden();
	expect(asked).toEqual([]);

	await record.click();
	await expect(artist).toHaveText(/, 198\d$/);
	await expect(page.locator(".credits")).toBeVisible();
	await page.mouse.move(300, 300);
	await expect(page.locator(".credits")).toBeHidden({ timeout: 9000 });
	await expect(page.locator(".credits")).toHaveAttribute("href", /^https:\/\/music\.apple\.com\//);
	const first = await title.textContent();
	await read(page, "#genres-scene", 5);
	await expect(artist).toHaveText(/, 194\d$/);
	await read(page, "#genres-scene", 9);
	await expect(artist).toHaveText(/, 198\d$/);
	await expect(title).not.toHaveText(first);

	await page.locator("#audio-tempo-chart-container").evaluate(chart => chart.scrollIntoView({ block: "center", behavior: "instant" }));
	await page.locator("#audio-tempo-chart-container rect").nth(10).click();
	await expect(artist).toHaveText(/, 202\d$/);
	await record.click();
	await expect(page.locator(".credits")).toBeHidden();
	expect(new Set(asked).size).toBe(asked.length);
});

test("a song that ends makes way for the next one, and songs that do not load stop the record", async ({ page }) => {
	const audio = "https://audio-ssl.itunes.apple.com/**";
	const record = page.locator(".record");
	const title = page.locator(".credits-title");
	await page.route(audio, route => route.fulfill(silence(1)));
	await record.click();
	const first = await title.textContent();
	await expect(title).not.toHaveText(first);
	await page.route(audio, route => route.abort());
	await expect(record).toHaveAttribute("aria-pressed", "false");
});

test("every song is credited, once, in its own decade", async ({ page }) => {
	const songs = await page.locator(".songs li").evaluateAll(items => items.map(({ dataset, textContent }) => ({ ...dataset, text: textContent.trim() })));
	expect([...new Set(songs.map(song => song.decade))]).toEqual(decades);
	expect(new Set(songs.map(song => song.preview)).size).toBe(songs.length);
	for (const { decade, year, artist, preview, cover, text } of songs) {
		expect(`${year.slice(0, 3)}0s`, text).toBe(decade);
		expect(text).toContain(artist);
		expect(text).toContain(year);
		expect(preview).toMatch(/^https:/);
		expect(cover).toMatch(/^https:/);
	}
});

test.describe("on a phone", () => {
	test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 664 } });

	test("charts fit, a tap reads a line and picking a decade changes the network and playlist", async ({ page }) => {
		const overflow = await page.locator(".stage, .chart-head, .chart svg").evaluateAll(parts =>
			parts.filter(el => el.getBoundingClientRect().right > innerWidth).map(el => el.id));
		expect(overflow).toEqual([]);
		await page.locator("#features-scene .stage").evaluate(stage => stage.scrollIntoView({ behavior: "instant" }));
		const chart = page.locator("#features-scene .chart svg");
		await expect(chart.locator(".line-name").first()).toHaveAttribute("opacity", "1");
		await chart.tap({ position: { x: 60, y: 60 } });
		await expect(page.locator(".tooltip")).toHaveClass(/is-on/);
		await expect(page.locator(".tooltip")).toContainText("acousticness");

		const playlist = page.locator(".playlist");
		const lead = page.locator(".network__lead");
		await expect(lead).toContainText("226 collaborations between 305 artists of the 1950s");
		await playlist.evaluate(el => el.scrollIntoView({ block: "end", behavior: "instant" }));
		const before = await playlist.getAttribute("src");
		await page.locator('.picker input[value="1980s"]').tap();
		await expect(lead).toContainText("artists of the 1980s");
		await expect(page.locator(".network__decade")).toHaveText("1980s");
		await expect(playlist).not.toHaveAttribute("src", before);
		await expect(playlist).toBeInViewport();
	});
});

test("without its data the page is a plain article", async ({ page }) => {
	await page.route("**/data/**", route => route.abort());
	await page.reload();
	await expect(page.locator("html")).not.toHaveClass(/js/);
	await expect(page.locator(".stage").first()).toBeHidden();
	await expect(page.getByText("The defining sound of the emergent youth culture")).toBeVisible();
	for (const error of await page.pageErrors()) expect(error.message).toBe("Failed to fetch");
	await page.clearPageErrors();
});
