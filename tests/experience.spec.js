const { test, expect } = require("./portfolio");

test("every role shows without a click and all three pages of the current one are reachable", async ({ page }) => {
	await page.goto("/");
	const section = page.locator("#experience");
	const turn = section.getByRole("button", { name: "Turn the page" });
	const count = section.getByRole("status");
	const face = section.locator(".job-face:not([inert])");
	const pages = [
		["5 min", ["https://eassess.vercel.app/"]],
		["90%", []],
		["80%", ["https://github.com/nauqh/ti"]],
	];
	await expect(section.locator(".job-head")).toContainText("data management");

	for (const width of [320, 390, 768, 1440]) {
		await page.setViewportSize({ width, height: 900 });
		await page.evaluate(() => document.fonts.ready);
		for (const role of ["Automation Engineer", "Operations Executive", "Operations Lead", "Peer Mentor"]) {
			await expect(section.getByRole("heading", { name: role })).toBeVisible();
		}
		expect(await turn.evaluate(el => Math.min(el.offsetWidth, el.offsetHeight))).toBeGreaterThanOrEqual(44);
		const sheet = await section.locator(".marking").evaluate(el => {
			const code = el.querySelector("pre");
			return {
				spills: el.scrollWidth > el.clientWidth,
				lines: Math.round(code.offsetHeight / parseFloat(getComputedStyle(code).lineHeight)),
			};
		});
		expect(sheet, `the marked answer at ${width}px`).toEqual({ spills: false, lines: 3 });

		const heights = new Set();
		for (const [i, [figure, links]] of pages.entries()) {
			await expect(count).toHaveText(`${i + 1} of 3`);
			await expect(face).toHaveCount(1);
			await expect(face.locator(".job-figure")).toContainText(figure);
			expect(await face.getByRole("link").evaluateAll(els => els.map(el => el.href))).toEqual(links);
			expect(await section.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
			const depth = await section.locator(".job-face").evaluateAll(els => els.map(el => getComputedStyle(el).zIndex));
			expect([depth[i], depth[(i + 1) % 3]], "the next page lies right under the top one").toEqual(["2", "1"]);
			heights.add(await section.locator(".job").evaluate(el => el.offsetHeight));
			await turn.click();
		}
		expect(heights.size, `the pad resizes at ${width}px`).toBe(1);
	}

	await turn.focus();
	await page.keyboard.press("Enter");
	await expect(count).toHaveText("2 of 3");
	await expect(turn).toBeFocused();
});

test("a page peels away with motion on and a second press puts it back", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	const turn = page.getByRole("button", { name: "Turn the page" });
	const count = page.locator("#experience").getByRole("status");
	const peel = page.locator(".job-peel");
	await turn.scrollIntoViewIfNeeded();

	// Both presses run in the page: a slow runner can outlast the 1.1s turn between two clicks.
	await turn.evaluate(async (button) => {
		const sheet = document.querySelector(".job-peel");
		button.click();
		while (getComputedStyle(sheet).visibility === "hidden") await new Promise(requestAnimationFrame);
		button.click();
	});
	await expect(peel).toBeHidden();
	await expect(count).toHaveText("1 of 3");

	await turn.click();
	await expect(count).toHaveText("2 of 3");
	await expect(peel).toBeHidden();
	await expect(page.locator(".job-face:not([inert]) .job-figure")).toContainText("90%");
});
