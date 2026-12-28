const { test, expect } = require("@playwright/test");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const errors = [];
const rows = file =>
	readFileSync(path.join(__dirname, "../data", file), "utf8").trim().split(/\r?\n/).slice(1).map(row => row.split(","));

// Moves the text beside a chart until the given step is the one being read
const read = (page, scene, step, kind = ".step") =>
	page.locator(`${scene} ${kind}`).nth(step).evaluate(element => {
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

test("each line of the opening lights up with its own painting", async ({ page }) => {
	const open = page.locator(".painting.is-on");
	await expect.poll(() => page.locator(".painting img").evaluateAll(all => all.every(img => img.complete && img.naturalWidth > 0))).toBe(true);

	for (const [i, painter] of ["Frans Hals", "Vincent van Gogh", "Auguste Renoir", "Henry Ossawa Tanner"].entries()) {
		await page.locator(".opening").evaluate((track, step) => {
			const box = track.getBoundingClientRect();
			scrollBy({ top: box.top + ((box.height - innerHeight) * step) / 3, behavior: "instant" });
		}, i);
		await expect(open).toHaveCount(i + 1);
		await expect(open.last()).toContainText(painter);
		await expect(open.last()).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)"); // or the last one shows through
		await expect(page.locator(".lyrics .is-on")).toHaveCount(1);
		await expect(page.locator(".lyrics span").nth(i)).toHaveClass("is-on");
	}
});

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

// Counts the separate shapes on a canvas, all of them or only the grey ones
const countShapes = (canvas, onlyGrey) => {
	const { width, height } = canvas;
	const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
	const isGrey = i => [168, 165, 157].every((part, k) => data[i + k] === part);
	const filled = Uint8Array.from({ length: width * height }, (_, i) => data[i * 4 + 3] > 127 && (!onlyGrey || isGrey(i * 4)));
	let count = 0;
	for (let start = 0; start < filled.length; start++) {
		const open = [start];
		let size = 0;
		while (open.length) {
			const at = open.pop();
			if (!filled[at]) continue;
			filled[at] = 0;
			size++;
			open.push(at - 1, at + 1, at - width, at + width);
		}
		if (size > 3) count++; // less is a stray pixel at the edge of a shape
	}
	return count;
};

test("the background takes the color of the decade being read", async ({ page }) => {
	const mood = () => page.locator(".backdrop").evaluate(el => getComputedStyle(el).getPropertyValue("--mood").trim());
	await read(page, "#genres-scene", 3);
	await expect.poll(mood).toBe("#33a8c7");
	await read(page, "#genres-scene", 9);
	await expect.poll(mood).toBe("#f050ae");
	await read(page, "#genres-scene", 0); // about all decades, so back to the color of the page
	await expect.poll(mood).toBe("#6dd5fa");
});

test("the painting closes into the first dot", async ({ page }) => {
	const painting = page.locator(".circles img");
	await read(page, "#genres-scene", 0, ".prelude");
	await expect(painting).toBeVisible();
	await read(page, "#genres-scene", 0, ".beat");
	await expect(painting).toBeHidden();
	await expect.poll(() => page.locator(".dots").evaluate(countShapes)).toBe(1);
});

test("every hundred songs are one dot, until the dots become the bars", async ({ page }) => {
	const songs = rows("tracks_by_decade.csv").slice(1).map(([, count]) => Number(count));
	const dots = songs.map(count => Math.round(count / 100));
	const sum = all => all.reduce((a, b) => a + b);
	const said = page.locator("#genres-scene .beat.is-on");
	const canvas = page.locator(".dots");
	const bars = page.locator("#genre-bar-chart-container svg");
	const text = value => value.toLocaleString("en");

	await read(page, "#genres-scene", 0, ".beat");
	await expect.poll(() => canvas.evaluate(countShapes)).toBe(1);
	await expect(bars).toHaveAttribute("opacity", "0");

	await read(page, "#genres-scene", 1, ".beat");
	await expect(said).toContainText(`${text(songs[0])} songs, so ${dots[0]} dots.`);
	await expect.poll(() => canvas.evaluate(countShapes)).toBe(dots[0]);

	await read(page, "#genres-scene", 2, ".beat");
	await expect(said).toContainText(`${text(songs[9])} songs, so ${text(dots[9])} dots.`);
	await expect(said).toContainText(`${Math.round(songs[9] / songs[0])} times as many`);

	await read(page, "#genres-scene", 3, ".beat");
	await expect(said).toContainText(`${text(sum(songs))} songs.`);
	await expect.poll(() => canvas.evaluate(countShapes)).toBe(sum(dots));

	await read(page, "#genres-scene", 0);
	await expect.poll(() => canvas.evaluate(countShapes)).toBe(0);
	await expect(bars).toHaveAttribute("opacity", "1");
});

test("each wave is as high as its genre was at its peak", async ({ page }) => {
	const tracks = Object.fromEntries(rows("tracks_by_decade.csv"));
	const peak = genre =>
		Math.round(Math.max(...rows("genre_counts.csv").filter(row => row[1] === genre).map(([decade, , count]) => (100 * count) / tracks[decade])));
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
	// Artists without a collaboration are grey dots in rows below the others
	for (const [step, decade] of [[0, "1920s"], [1, "1950s"]]) {
		await read(page, "#ties-scene", step);
		const network = networkOf(decade);
		await expect.poll(() => page.locator("#ties-scene canvas").evaluate(countShapes, true)).toBe(network.artists - network.tied);
	}

	const tracks = Object.fromEntries(rows("tracks_by_decade.csv"));
	const biggest = decade => (100 * Math.max(...rows("genre_counts.csv").filter(row => row[0] === decade).map(row => row[2]))) / tracks[decade];
	const tied = decade => (100 * networkOf(decade).tied) / networkOf(decade).artists;
	await expect(page.locator(".ending-value")).toHaveText(
		[biggest("1920s"), biggest("2020s"), tied("1920s"), tied("2020s")].map(value => `${Math.round(value)}%`)
	);
});

test("the network rests once it is out of sight", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const picture = () => page.locator("#ties-scene canvas").evaluate(canvas => canvas.toDataURL());
	const moved = async () => {
		const before = await picture();
		await page.waitForTimeout(150);
		return before !== (await picture());
	};
	await read(page, "#ties-scene", 4);
	await expect.poll(moved).toBe(true);
	await page.locator(".network canvas").evaluate(element => element.scrollIntoView({ behavior: "instant" }));
	await expect.poll(moved, { timeout: 2000 }).toBe(false); // left alone it moves for five seconds
});

test("no chart runs off a narrow screen", async ({ page }) => {
	await page.setViewportSize({ width: 320, height: 568 });
	for (const part of [".stage", ".chart-head", ".chart svg"]) {
		await expect.poll(() => page.locator(part).evaluateAll(all => Math.max(...all.map(element => element.getBoundingClientRect().right)))).toBeLessThanOrEqual(320);
	}
});

test("on a large screen the charts grow with the text and still answer the pointer", async ({ page }) => {
	const label = page.locator(".row-label").first();
	const height = async () => (await label.boundingBox()).height;
	const before = await height();
	await page.setViewportSize({ width: 2560, height: 1440 });
	await expect.poll(async () => (await height()) / before).toBeGreaterThan(1.3);
	await page.locator("#charts-container").evaluate(track => track.scrollIntoView({ block: "end", behavior: "instant" }));
	await expect(page.locator(".century-decade")).toHaveText("2020s");
	await label.hover();
	await expect(page.locator(".century-decade")).toHaveText("1920s");
});

test.describe("on any screen", () => {
	test.use({ isMobile: true, hasTouch: true }); // a phone zooms out as soon as something is wider than the page

	test("a tap reads a line, and a decade can be picked beside its playlist", async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 664 });
		await page.locator("#features-scene .stage").evaluate(stage => stage.scrollIntoView({ behavior: "instant" }));
		const chart = page.locator("#features-scene .chart svg");
		await page.waitForTimeout(900); // the lines have to be drawn before they answer
		await chart.tap({ position: { x: 60, y: 60 } });
		await expect(page.locator(".tooltip")).toHaveClass(/is-on/);
		await expect(page.locator(".tooltip")).toContainText("acousticness");

		await page.locator(".playlist").evaluate(list => list.scrollIntoView({ block: "end", behavior: "instant" }));
		await page.locator(".picker input[value='1980s']").tap();
		await expect(page.locator(".network__decade")).toHaveText("1980s");
		await expect(page.locator(".picker label", { hasText: "1980s" })).toBeInViewport({ ratio: 1 });
		await expect(page.locator(".playlist")).toBeInViewport();
	});

	for (const [width, height] of [[320, 568], [390, 664], [667, 375], [768, 1024], [1024, 768], [2560, 1440]]) {
		test(`every step can be read at ${width} x ${height}`, async ({ page }) => {
			await page.setViewportSize({ width, height });
			const unreadable = await page.evaluate(async width => {
				const bad = [];
				for (const scene of document.querySelectorAll(".scene")) {
					const stage = scene.querySelector(".stage");
					for (const step of scene.querySelectorAll(".step, .beat, .prelude")) {
						const top = stage.offsetWidth === scene.offsetWidth ? stage.offsetHeight : 0; // the text passes below the chart
						const box = step.getBoundingClientRect();
						scrollBy({ top: box.top + (box.height - top - innerHeight) / 2, behavior: "instant" });
						for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
						const from = step.firstElementChild.getBoundingClientRect().top;
						const to = step.lastElementChild.getBoundingClientRect().bottom;
						if (from < top - 1 || to > innerHeight + 1 || innerWidth !== width) bad.push(`${step.textContent.trim().slice(0, 30)}: ${[from, to, top, innerWidth].map(Math.round)}`);
					}
				}
				return bad;
			}, width);
			expect(unreadable).toEqual([]);
		});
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
