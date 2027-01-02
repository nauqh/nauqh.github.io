const { test, expect } = require("./portfolio");

test.use({ viewport: { width: 1280, height: 680 }, reducedMotion: "no-preference" });

test.beforeEach(async ({ page }) => {
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
});

test("closing a project before it has finished opening leaves the page usable", async ({ page }) => {
	const card = page.locator(".project-card").first();
	await card.scrollIntoViewIfNeeded();
	await card.focus();
	await card.evaluate((el) => {
		el.click();
		document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
	});
	await expect(page.locator("#project-drawer")).toHaveJSProperty("inert", true);
	await expect(page.locator("html")).not.toHaveClass(/is-turning/);
	await expect(page.locator("main")).toHaveJSProperty("inert", false);
	await expect(card).toBeFocused();
});

test("nothing stays hidden after scrolling past it", async ({ page }) => {
	await page.evaluate(async () => {
		const frame = () => new Promise(requestAnimationFrame);
		for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight / 2) {
			lenis.scrollTo(y, { immediate: true });
			for (let i = 0; i < 4; i++) await frame();
		}
	});
	await expect(page.locator("[data-reveal]:not(.revealed)")).toHaveCount(0);
	await expect(page.locator('[data-play=""]')).toHaveCount(0);
});

test("the paper plane stays on the end of its string", async ({ page }) => {
	const path = await page.evaluate(async () => {
		const frame = () => new Promise(requestAnimationFrame);
		const flights = [...document.querySelectorAll(".flight")];
		const landing = document.querySelector(".stack__art").getBoundingClientRect().bottom;
		const seen = [];
		for (let y = 0; y < landing; y += innerHeight / 10) {
			lenis.scrollTo(y, { immediate: true });
			for (let i = 0; i < 2; i++) await frame();
			seen.push(flights.map((flight) => {
				const [string, plane] = flight.children;
				const drawn = 1 - parseFloat(string.computedStyleMap().get("stroke-dashoffset"));
				const at = string.getPointAtLength(drawn * string.getTotalLength()).matrixTransform(string.getScreenCTM());
				const { left, right, top, bottom, width } = plane.getBoundingClientRect();
				return { drawn, width, off: Math.max(left - at.x, at.x - right, top - at.y, at.y - bottom) };
			}));
		}
		return seen;
	});
	expect(path[0].map(({ drawn, width }) => [drawn, width])).toEqual([[0, 0], [0, 0]]);
	expect(path.at(-1).map(({ drawn }) => drawn)).toEqual([1, 1]);
	for (const flight of [0, 1]) {
		const flying = path.map((both) => both[flight]).filter(({ width }) => width > 1);
		expect(flying.length).toBeGreaterThan(2);
		expect(Math.max(...flying.map(({ off }) => off))).toBeLessThan(1);
	}
});

test("without room for the strips, the jobs card stays open once it has come down", async ({ page }) => {
	await page.setViewportSize({ width: 900, height: 680 });
	const cutAt = (share) => page.evaluate(async (share) => {
		const card = document.querySelector(".roles");
		lenis.scrollTo(scrollY + card.getBoundingClientRect().top - innerHeight * share, { immediate: true });
		for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
		return getComputedStyle(card).clipPath;
	}, share);
	expect(await cutAt(0.9)).not.toBe("none");
	await cutAt(0.2);
	await expect(page.locator(".roles")).toHaveCSS("clip-path", "none");
	expect(await cutAt(0.9)).toBe("none");
});

test("the ruler's strips become the jobs list without covering each other, and go back", async ({ page }) => {
	for (const size of [{ width: 1280, height: 680 }, { width: 1920, height: 1080 }]) {
		await page.setViewportSize(size);
		const seen = await page.evaluate(async () => {
			const box = (el) => el.getBoundingClientRect();
			const jobs = document.querySelector("#experience");
			const title = jobs.querySelector(".section__title");
			const rows = [...jobs.querySelectorAll("label")];
			const copies = [...jobs.querySelectorAll(".strip")];
			const strips = [...document.querySelectorAll(".ruler__strips span:not(.ruler__study)")];
			const pairs = copies.map((copy) => [strips.find((el) => el.textContent.startsWith(copy.querySelector("span").firstChild.data)), copy]);
			const start = scrollY + box(jobs).top;
			const go = async (at) => {
				lenis.scrollTo(start + at * innerHeight, { immediate: true });
				await new Promise(requestAnimationFrame);
			};
			const shown = () => pairs.map(([strip, copy]) => copy.hidden ? strip : copy);
			let covered = 0;
			let jump = 0;
			let last;
			for (let at = -0.05; at < 0.6; at += 0.01) {
				await go(at);
				const still = [...document.querySelectorAll(".ruler__study"), ...(jobs.dataset.step === "0" ? [] : [title])].map(box);
				const now = shown().map(box);
				now.forEach((a, i) => {
					for (const b of [...now.slice(i + 1), ...still]) {
						covered = Math.max(covered, Math.min(a.right - b.left, b.right - a.left, a.bottom - b.top, b.bottom - a.top));
					}
					if (last) jump = Math.max(jump, Math.abs(a.left - last[i].left), Math.abs(a.top - last[i].top));
				});
				last = now;
			}
			await go(0.605);
			const off = Math.max(...copies.flatMap((copy, i) => ["left", "right", "top", "bottom"].map((side) => Math.abs(box(copy)[side] - box(rows[i])[side]))));
			await go(-0.05);
			return { covered, jump, off, back: shown().every((el) => strips.includes(el) && getComputedStyle(el).visibility === "visible") };
		});
		// Landed strips share a line of two pixels.
		expect(seen.covered, "one strip covers another, the ruler or the title").toBeLessThan(2.5);
		expect(seen.jump, "a strip jumps").toBeLessThan(80);
		expect(seen.off, "a strip misses its row").toBeLessThan(1.5);
		expect(seen.back, "the strips are not back on the ruler").toBe(true);
	}
});

test("the menu and the keyboard land on the open jobs card", async ({ page }) => {
	const jobs = page.locator("#experience");
	const isOpen = async () => {
		await expect(jobs.locator(".roles")).toHaveCSS("clip-path", "inset(0px -7px -7px 0px)");
		await expect(jobs.locator(".roles")).toBeInViewport({ ratio: 0.99 });
	};
	await page.locator("#navMenuBtn").click();
	await page.locator('#navOverlay [href="#experience"]').click();
	await isOpen();
	await jobs.locator("label", { hasText: "Peer Mentor" }).click();
	await expect(jobs.getByRole("heading", { level: 3 })).toHaveText(["Peer Mentor"]);

	await page.evaluate(() => lenis.scrollTo("#qualification", { immediate: true }));
	await expect(jobs).toHaveAttribute("data-step", "0");
	await jobs.getByRole("radio").first().focus();
	await isOpen();
});
