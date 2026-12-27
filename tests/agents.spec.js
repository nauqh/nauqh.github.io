const { test, expect } = require("./portfolio");

// Reads the canvas back: where there is ink, and a number that changes with the picture.
test.beforeEach(({ page }) => page.addInitScript(() => {
	window.readDrawing = () => {
		const canvas = document.querySelector(".agents__art canvas");
		const box = canvas.getBoundingClientRect();
		const { width, height, data } = canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height);
		const scale = box.width / width;
		const black = (x, y) => data[(y * width + x) * 4] < 100 && data[(y * width + x) * 4 + 3] > 128;
		let [left, right, top, bottom, picture] = [width, 0, height, 0, 0];
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				if (data[(y * width + x) * 4 + 3] < 100) continue;
				[left, right, top, bottom] = [Math.min(left, x), Math.max(right, x + 1), Math.min(top, y), y + 1];
				picture = (picture * 31 + y * width + x + data[(y * width + x) * 4]) | 0;
			}
		}
		return {
			picture,
			left: box.left + left * scale,
			right: box.left + right * scale,
			top: box.top + top * scale,
			bottom: box.top + bottom * scale,
			edges: [box.top, box.bottom],
			// How many threads cross the page at x.
			threads: (at) => {
				const x = Math.round((at - box.left) / scale);
				return Array.from({ length: height }, (_, y) => y).filter((y) => black(x, y) && !black(x, y - 1)).length;
			},
			crossed: (part) => {
				const [x0, x1, y0, y1] = [part.left - box.left, part.right - box.left, part.top - box.top, part.bottom - box.top].map((at) => Math.round(at / scale));
				for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) if (black(x, y)) return true;
				return false;
			},
		};
	};
}));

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
	// The browser reports a scroll with its next frame, which a faked clock can overtake.
	dispatchEvent(new Event("scroll"));
	for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
}, share);

// What a visitor sees there once the change has played.
const sceneAt = async (page, share) => {
	await scrollTo(page, share);
	await page.clock.fastForward(3000);
	return page.evaluate(() => {
		const section = document.querySelector("#agents");
		for (const part of section.getAnimations({ subtree: true })) part.finish();
		const rect = (el) => el.getBoundingClientRect();
		const column = rect(section.firstElementChild);
		const drawing = readDrawing();
		const written = [...section.querySelectorAll(".agents__lead > span, .agents__art b, .agents__art a")]
			.filter((el) => [el, ...el.querySelectorAll(".word > span")].every((part) => getComputedStyle(part).opacity === "1"))
			.map((el) => {
				const range = document.createRange();
				range.selectNodeContents(el);
				const { left, right, top, bottom } = range.getBoundingClientRect();
				return { text: el.textContent, left, right, top, bottom, underlined: getComputedStyle(el).textDecorationLine === "underline" };
			});
		const steps = [...section.querySelectorAll(".agents__step")].filter((step) => getComputedStyle(step).opacity === "1");
		const [name, text] = steps[0].children;
		// Half a line, and the first letter's own margin, may stick out this much.
		const inside = (box, spare) => box.left >= column.left - spare && box.right <= column.right + spare;
		return {
			picture: drawing.picture,
			step: steps.map((el) => el.firstElementChild.textContent).join(),
			held: Math.round(column.top),
			ends: drawing.threads(column.right - 3),
			written: written.map((el) => el.text),
			// On a thread, or on a line of its own where the phone has no room for that.
			loose: written.filter((el) => !el.underlined && !drawing.crossed({ ...el, top: el.bottom, bottom: el.bottom + 14 })).map((el) => el.text),
			crossed: written.filter((el) => drawing.crossed(el)).map((el) => el.text),
			links: [...section.querySelectorAll(".agents__art a")].filter((el) => {
				const box = rect(el);
				return document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2) === el;
			}).length,
			whole: [...name.querySelectorAll(".word > span")].every((word) => getComputedStyle(word).translate === "none"),
			clear: getComputedStyle(text).opacity === "1" && rect(text).bottom <= Math.min(drawing.top, ...written.map((el) => el.top)),
			inside: [...name.children, text].every((el) => inside(rect(el), 7)) && [drawing, ...written].every((box) => inside(box, 3) && box.bottom <= column.bottom),
		};
	});
};

const still = { held: 0, ends: 3, loose: [], crossed: [], links: 0, whole: true, clear: true, inside: true };
const steps = [
	[0.05, { ...still, step: "Split the work", written: ["Most tasks only need one agent.", "I use a team when the work", "can run in parallel."] }],
	[0.3, { ...still, step: "Set up workers", written: ["> team/api", "> team/web", "> team/jobs"] }],
	[0.55, { ...still, step: "Write the briefs", written: ["goal", "files", "tests"] }],
	[0.85, { ...still, step: "Review & merge", ends: 0, written: ["copy my AGENTS.md", "read the guide"], links: 2 }],
];

for (const [width, height] of [[1280, 680], [1920, 950], [834, 1112], [844, 560], [390, 664], [320, 568]]) {
	test(`three threads leave a tangle and end in one coil at ${width} x ${height}`, async ({ page }) => {
		await page.clock.install();
		await page.setViewportSize({ width, height });
		await open(page);
		const pictures = {};
		for (const [share, scene] of [...steps, ...steps.slice(0, 3).reverse()]) {
			const { picture, ...seen } = await sceneAt(page, share);
			expect(seen, `at ${share}`).toEqual(scene);
			pictures[share] ??= picture;
			expect(picture, `the way back shows the same drawing at ${share}`).toBe(pictures[share]);
		}
		expect(new Set(Object.values(pictures)).size).toBe(4);
	});
}

test("nothing crosses the padding while a step changes, and every change ends", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	for (const [share, step] of [[0.05, "Split the work"], [0.3, "Set up workers"], [0.55, "Write the briefs"], [0.85, "Review & merge"], [0.55, "Write the briefs"]]) {
		await scrollTo(page, share);
		const seen = await page.evaluate(async () => {
			const section = document.querySelector("#agents");
			const column = section.firstElementChild.getBoundingClientRect();
			const parts = [...section.querySelectorAll(".agents__step > *, .word, .agents__lead > span, .agents__art b, .agents__art a")];
			let [out, cut, frames, same, last] = [0, false, 0, 0];
			for (; same < 5; frames++) {
				const drawing = readDrawing();
				const moving = drawing.picture !== last || section.getAnimations({ subtree: true }).some((part) => part.playState === "running");
				same = moving ? 0 : same + 1;
				last = drawing.picture;
				for (const box of [drawing, ...parts.map((el) => el.getBoundingClientRect())]) {
					out = Math.max(out, column.left - box.left, box.right - column.right);
				}
				// Ink at the edge of the canvas is ink that was cut off.
				cut ||= drawing.top <= drawing.edges[0] || drawing.bottom >= drawing.edges[1];
				await new Promise(requestAnimationFrame);
			}
			return { out, cut, frames };
		});
		expect(seen.frames, step).toBeGreaterThan(10);
		expect(seen.out, step).toBeLessThan(7);
		expect(seen.cut, step).toBe(false);
		await expect(page.locator(".agents__step.is-now h3")).toHaveText(step);
	}
});

test("a change that is cut short, and a reload halfway, both end in the right drawing", async ({ page }) => {
	await page.clock.install();
	await page.setViewportSize({ width: 1280, height: 680 });
	await open(page);
	const { picture } = await sceneAt(page, 0.85);
	await scrollTo(page, 0.3);
	await scrollTo(page, 0.55);
	expect((await sceneAt(page, 0.85)).picture).toBe(picture);
	await page.reload();
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	expect((await sceneAt(page, 0.85)).picture).toBe(picture);
});

test("the next section never lies over the scene", async ({ page }) => {
	for (const reducedMotion of ["no-preference", "reduce"]) {
		await page.emulateMedia({ reducedMotion });
		await page.goto("/");
		for (const [width, height] of [[320, 568], [390, 664], [834, 1112], [1280, 680], [1920, 950]]) {
			await page.setViewportSize({ width, height });
			const gap = await page.evaluate(() => {
				const section = document.querySelector("#agents");
				const { bottom } = section.querySelector(".agents__art").getBoundingClientRect();
				// The stage sticks, so measure from where it ends up.
				const stage = section.firstElementChild.getBoundingClientRect();
				const end = section.getBoundingClientRect().bottom - parseFloat(getComputedStyle(section).paddingBottom);
				return document.querySelector("#qualification").getBoundingClientRect().top - (end - (stage.bottom - bottom));
			});
			expect(gap, `${width}px with motion ${reducedMotion}`).toBeGreaterThan(48);
		}
	}
});

test("without motion, or in a low window, every step is open at once and the drawing is finished", async ({ page }) => {
	for (const [width, height, columns, reducedMotion] of [[320, 800, 1, "reduce"], [767, 800, 1, "reduce"], [768, 800, 2, "reduce"], [1280, 800, 2, "reduce"], [844, 390, 2, "no-preference"]]) {
		await page.emulateMedia({ reducedMotion });
		await page.setViewportSize({ width, height });
		await page.goto("/");
		const still = await page.locator("#agents").evaluate(async (section) => {
			for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
			const column = section.firstElementChild.getBoundingClientRect();
			const drawing = readDrawing();
			return {
				columns: getComputedStyle(section.querySelector(".agents__steps")).gridTemplateColumns.split(" ").length,
				hidden: [...section.querySelectorAll(".agents__step, .agents__step > *")].filter((el) => {
					const box = el.getBoundingClientRect();
					return getComputedStyle(el).opacity !== "1" || box.left < 0 || box.right > innerWidth;
				}).length,
				position: getComputedStyle(section.querySelector(".agents__stage")).position,
				ends: drawing.threads(column.right - 3),
				links: [...section.querySelectorAll(".agents__art a")].filter((el, i, all) => {
					const box = el.getBoundingClientRect();
					return getComputedStyle(el).opacity === "1" && box.right <= column.right && Math.round(box.height) >= (innerWidth < 768 ? 44 : 40) && (!i || box.left > all[0].getBoundingClientRect().right || box.top >= all[0].getBoundingClientRect().bottom);
				}).length,
				fits: drawing.left >= column.left - 3 && drawing.right <= column.right + 3,
			};
		});
		expect(still, `${width}px`).toEqual({ columns, hidden: 0, position: "static", ends: 0, links: 2, fits: true });
	}
});
