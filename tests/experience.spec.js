const { test, expect } = require("./portfolio");

const jobs = ["Automation Engineer", "Operations Executive", "Operations Lead", "Peer Mentor"];

test("each pass shows its job, and opens to details that fit and cover the other passes", async ({ page }) => {
	await page.goto("/");
	const section = page.locator("#experience");
	for (const [width, height] of [[320, 568], [390, 664], [768, 1024], [1199, 800], [1200, 800], [1280, 680], [1920, 950]]) {
		await page.setViewportSize({ width, height });
		await page.evaluate(() => document.fonts.ready);
		await expect(section.getByText("Data management").first()).toBeVisible();
		for (const name of jobs) {
			const opener = section.getByRole("button", { name, exact: true });
			await opener.press("Enter");
			const panel = section.getByRole("region", { name });
			const closer = panel.getByRole("button", { name: `Close ${name}` });
			await expect(closer).toBeFocused();
			await expect(closer).toBeInViewport({ ratio: 0.99 });
			const { spills, uncovered } = await panel.evaluate((el) => {
				const sheet = el.getBoundingClientRect();
				const out = ({ left, right, top, bottom }) => left < sheet.left || right > sheet.right || top < sheet.top || bottom > sheet.bottom;
				return {
					spills: [...el.querySelectorAll("h4, p, dl > div, a, button")].filter((part) => part.scrollWidth > part.clientWidth + 1 && part.clientWidth || out(part.getBoundingClientRect())).map((part) => part.textContent),
					uncovered: [...document.querySelectorAll(".pass")].filter((pass) => out(pass.getBoundingClientRect())).length,
				};
			});
			expect(spills, `${name} at ${width}px`).toEqual([]);
			expect(uncovered, `${name} at ${width}px`).toBe(0);
			expect(await section.locator(".pass").evaluateAll((els) => els.every((el) => el.closest("[inert]")))).toBe(true);
			await page.keyboard.press("Escape");
			await expect(panel).toBeHidden();
			await expect(opener).toBeFocused();
		}
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
	}
	expect(await section.locator("a").evaluateAll((els) => els.map((el) => el.href))).toEqual([
		"https://eassess.vercel.app/",
		"https://github.com/nauqh/ti",
	]);
});

test("a job wipes open from its pass, and turns back when closed on the way", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const covered = await page.locator(".roles > li").last().evaluate(async (job) => {
		const panel = job.querySelector(".job-panel");
		job.querySelector(".job-open").click();
		const wipe = panel.getAnimations()[0];
		const edge = () => parseFloat(getComputedStyle(panel).clipPath.split(" ")[3]);
		const start = edge();
		wipe.currentTime = 325;
		const middle = edge();
		job.querySelector(".job-close").click();
		await wipe.finished;
		return { start, middle, pass: job.querySelector(".pass").offsetLeft };
	});
	expect(Math.abs(covered.start - covered.pass)).toBeLessThan(4);
	expect(covered.middle).toBeLessThan(covered.start);
	await expect(page.getByRole("region", { name: "Peer Mentor" })).toBeHidden();
	await page.getByRole("button", { name: "Operations Lead", exact: true }).click();
	await expect(page.getByRole("region", { name: "Operations Lead" })).toBeVisible();
});

test("all four passes hang from one rail in one window, and from each other where it is narrow", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await page.goto("/");
	await page.evaluate(() => document.fonts.ready);
	const hang = () => page.locator(".roles").evaluate((list) => {
		const top = list.getBoundingClientRect().top;
		const passes = [...list.querySelectorAll(".pass")].map((el) => el.getBoundingClientRect());
		return {
			// Where each strap comes from: the rail, or the number of the pass above.
			from: [...list.children].map((el) => {
				const start = el.getBoundingClientRect().top;
				const pass = el.querySelector(".pass");
				const strap = getComputedStyle(pass, "::before");
				const end = pass.getBoundingClientRect().bottom - pass.clientTop - parseFloat(strap.bottom) - parseFloat(strap.height);
				if (!(end <= start)) return "nothing";
				return Math.abs(start - top) < 1 ? "rail" : passes.findIndex((pass) => Math.abs(pass.bottom - start) < 1);
			}),
			bottom: Math.max(...passes.map((pass) => pass.bottom)),
		};
	});
	const wide = await hang();
	expect(wide.from).toEqual(["rail", "rail", "rail", "rail"]);
	const title = await page.locator("#experience .section__title").evaluate((el) => el.getBoundingClientRect().top);
	expect(wide.bottom - title).toBeLessThan(680);
	await page.setViewportSize({ width: 834, height: 1112 });
	expect((await hang()).from).toEqual(["rail", 0, 0, 0]);
	await page.setViewportSize({ width: 390, height: 664 });
	expect((await hang()).from).toEqual(["rail", 0, 1, 2]);
});

test("the passes drop once you reach them, and swing when the mouse brushes past", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const passes = page.locator(".pass");
	for (const pass of await passes.all()) await expect(pass).toHaveCSS("opacity", "0");
	await page.mouse.move(5, 340);
	// The keyboard gets there too: focus brings the passes into view.
	const opener = page.getByRole("button", { name: "Automation Engineer", exact: true });
	await opener.focus();
	for (const pass of await passes.all()) await expect(pass).toHaveCSS("opacity", "1");
	await expect.poll(() => passes.evaluateAll((els) => els.flatMap((el) => el.getAnimations()).length)).toBe(0);
	await expect(opener).toBeFocused();
	await expect(opener).toBeInViewport({ ratio: 0.99 });

	const { x, y } = await passes.nth(1).boundingBox();
	await page.mouse.move(x - 8, y + 90);
	await page.mouse.move(x + 8, y + 90);
	const turns = await passes.nth(1).evaluate(async (el) => {
		const turns = [];
		do {
			turns.push(parseFloat(getComputedStyle(el).rotate) || 0);
			await new Promise(requestAnimationFrame);
		} while (el.getAnimations().length);
		return turns;
	});
	// Pushed from the left it goes right first, which is a negative turn around its hook.
	expect(Math.min(...turns)).toBeLessThan(-1);
	expect(Math.min(...turns)).toBeGreaterThan(-4);
	await expect(passes.nth(1)).toHaveCSS("rotate", "none");
});
