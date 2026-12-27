const { test, expect } = require("./portfolio");

const open = async (page) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	await page.evaluate(() => document.fonts.ready);
};

// Scrolls to one point of the held scene, from 0 (it stops) to 1 (it lets go).
const scrollTo = (page, share) => page.evaluate(async (share) => {
	const section = document.querySelector("#agents");
	const { top, height } = section.getBoundingClientRect();
	const held = height - parseFloat(getComputedStyle(section).paddingBottom) - section.firstElementChild.offsetHeight;
	lenis.scrollTo(scrollY + top + held * share, { immediate: true });
	for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
}, share);

// What a visitor sees there once the change has played.
const sceneAt = async (page, share) => {
	await scrollTo(page, share);
	return page.evaluate(() => {
		const section = document.querySelector("#agents");
		for (const part of section.getAnimations({ subtree: true })) part.finish();
		const rect = (el) => el.getBoundingClientRect();
		const column = rect(section.firstElementChild);
		const windows = [...section.querySelectorAll(".term")];
		const steps = [...section.querySelectorAll(".agents__step")].filter((step) => getComputedStyle(step).opacity === "1");
		const [name, text] = steps[0].children;
		// A tilted window and the first letter's own margin may stick out this much.
		const inside = (el) => rect(el).left >= column.left - 7 && rect(el).right <= column.right + 7;
		return {
			step: steps.map((el) => el.firstElementChild.textContent).join(),
			held: Math.round(column.top),
			apart: rect(windows[1]).left > rect(windows[0]).right,
			briefs: windows.filter((el) => rect(el.querySelector(".term__brief")).top < rect(el).bottom).length,
			ticked: [...section.querySelectorAll(".term__files li")].filter((el) => getComputedStyle(el, "::after").scale === "1").length,
			whole: [...name.querySelectorAll(".word > span")].every((word) => getComputedStyle(word).translate === "none"),
			clear: getComputedStyle(text).opacity === "1" && rect(text).bottom <= Math.min(...windows.map((el) => rect(el).top)),
			inside: [...name.children, text, ...windows].every(inside) && windows.every((el) => rect(el).bottom <= column.bottom),
			room: [...section.querySelectorAll(".term__files li")].every((file) => {
				const tick = getComputedStyle(file, "::after");
				return file.clientWidth - parseFloat(tick.right) - parseFloat(tick.width) >= file.firstElementChild.offsetWidth;
			}),
		};
	});
};

const joined = { held: 0, apart: false, briefs: 0, ticked: 0, whole: true, clear: true, inside: true, room: true };
const steps = [
	[0.05, { ...joined, step: "Split the work" }],
	[0.3, { ...joined, step: "Set up workers", apart: true }],
	[0.55, { ...joined, step: "Write the briefs", apart: true, briefs: 3 }],
	[0.85, { ...joined, step: "Review & merge", ticked: 9 }],
];

for (const [width, height] of [[1280, 680], [1920, 950], [834, 1112], [844, 560], [390, 664], [320, 568]]) {
	test(`one window splits into three and joins again at ${width} x ${height}`, async ({ page }) => {
		await page.setViewportSize({ width, height });
		await open(page);
		for (const [share, scene] of [...steps, ...steps.slice(0, 3).reverse()]) {
			expect(await sceneAt(page, share), `at ${share}`).toEqual(scene);
		}
	});
}

test("nothing crosses the padding while a step changes, and every change ends", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	await sceneAt(page, 0.05);
	for (const [share, step] of [[0.3, "Set up workers"], [0.55, "Write the briefs"], [0.85, "Review & merge"], [0.55, "Write the briefs"]]) {
		await scrollTo(page, share);
		const seen = await page.evaluate(async () => {
			const section = document.querySelector("#agents");
			const column = section.firstElementChild.getBoundingClientRect();
			const parts = [...section.querySelectorAll(".agents__step > *, .word, .term, .agents__cursor")];
			const windows = [...section.querySelectorAll(".term")];
			let out = 0;
			let frames = 0;
			for (; section.getAnimations({ subtree: true }).some((part) => part.playState === "running"); frames++) {
				for (const box of parts.map((el) => el.getBoundingClientRect())) {
					out = Math.max(out, column.left - box.left, box.right - column.right);
				}
				// Just under the windows and their shadows: a brief may not hang out there.
				const below = Math.max(...windows.map((el) => el.getBoundingClientRect().bottom)) + 12;
				for (let x = column.left; x < column.right; x += 30) {
					if (document.elementFromPoint(x, below)?.closest(".term__brief")) out = Infinity;
				}
				await new Promise(requestAnimationFrame);
			}
			return { out, frames };
		});
		expect(seen.frames, step).toBeGreaterThan(10);
		expect(seen.out, step).toBeLessThan(7);
		await expect(page.locator(".agents__step.is-now h3")).toHaveText(step);
	}
});

test("the next section never lies over the scene", async ({ page }) => {
	for (const reducedMotion of ["no-preference", "reduce"]) {
		await page.emulateMedia({ reducedMotion });
		await page.goto("/");
		for (const [width, height] of [[320, 568], [390, 664], [834, 1112], [1280, 680], [1920, 950]]) {
			await page.setViewportSize({ width, height });
			const gap = await page.evaluate(() => {
				const section = document.querySelector("#agents");
				const { bottom } = section.querySelector(".agents__windows").getBoundingClientRect();
				// The stage sticks, so measure from where it ends up.
				const stage = section.firstElementChild.getBoundingClientRect();
				const end = section.getBoundingClientRect().bottom - parseFloat(getComputedStyle(section).paddingBottom);
				return document.querySelector("#qualification").getBoundingClientRect().top - (end - (stage.bottom - bottom));
			});
			expect(gap, `${width}px with motion ${reducedMotion}`).toBeGreaterThan(48);
		}
	}
});

test("without motion every step is open at once and nothing is held", async ({ page }) => {
	await page.goto("/");
	for (const [width, columns] of [[320, 1], [767, 1], [768, 2], [1280, 2]]) {
		await page.setViewportSize({ width, height: 800 });
		const still = await page.locator("#agents").evaluate((section) => ({
			columns: getComputedStyle(section.querySelector(".agents__steps")).gridTemplateColumns.split(" ").length,
			hidden: [...section.querySelectorAll(".agents__step, .agents__step > *")].filter((el) => {
				const box = el.getBoundingClientRect();
				return getComputedStyle(el).opacity !== "1" || box.left < 0 || box.right > innerWidth;
			}).length,
			position: getComputedStyle(section.querySelector(".agents__stage")).position,
			fits: [...section.querySelectorAll(".term")].every((el) => el.getBoundingClientRect().right <= innerWidth),
		}));
		expect(still, `${width}px`).toEqual({ columns, hidden: 0, position: "static", fits: true });
	}
});
