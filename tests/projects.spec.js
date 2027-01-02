const { test, expect } = require("./portfolio");

const names = ["Tierra Chatbot", "T.i.", "fb-agent", "eAssess", "Minuri", "alfred"];

test("the keyboard reaches each project, and closing one returns there", async ({ page }) => {
	await page.goto("/");
	const cards = page.locator(".project-card");
	await expect(cards).toHaveCount(names.length);
	await cards.first().focus();
	for (const [i, name] of names.entries()) {
		if (i) await page.keyboard.press("Tab");
		const card = cards.nth(i);
		await expect(card).toBeFocused();
		await expect(card).toBeInViewport();
		await page.keyboard.press("Enter");
		const sheet = page.getByRole("dialog", { name });
		await expect(sheet.locator(":focus")).toHaveCount(1);
		await expect(sheet.getByText("Made for")).toBeVisible();
		await expect(sheet.getByText("Built with")).toBeVisible();
		await expect(sheet.locator("#drawerLink")).toHaveJSProperty("href", await card.evaluate(link => link.href));
		await sheet.locator("#drawerImg").evaluate(img => img.decode());
		await page.keyboard.press("Escape");
		await expect(sheet).toBeHidden();
		await expect(card).toBeFocused();
	}
});

test("an opened project keeps its colour, and its pictures scroll past the facts", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 680 });
	await page.goto("/");
	const card = page.locator(".project-card", { hasText: "fb-agent" });
	await card.press("Enter");
	const sheet = page.getByRole("dialog", { name: "fb-agent" });
	await expect(page.locator("#project-drawer")).toHaveCSS("--tone", await card.evaluate(el => el.style.getPropertyValue("--tone")));
	await expect(sheet.locator("img")).toHaveCount(5);
	await expect(sheet.locator("img").last()).not.toBeInViewport();
	await page.keyboard.press("End");
	await expect(sheet.locator("img").last()).toBeInViewport({ ratio: 0.9 });
	await expect(sheet.getByRole("link", { name: "read the code" })).toBeInViewport({ ratio: 1 });
	await page.keyboard.press("Escape");
	await page.locator(".project-card", { hasText: "Minuri" }).press("Enter");
	const next = page.getByRole("dialog", { name: "Minuri" });
	await expect(next.locator("img")).toHaveCount(1);
	await expect(next.locator("img")).toBeInViewport({ ratio: 1 });
});

test("a short scroll finishes on one project, even when reversed mid-transition", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const track = page.locator(".work__track");
	const at = step => track.evaluate((el, step) => {
		const length = (el.offsetHeight - innerHeight) / (el.querySelectorAll(".project-card").length + 1);
		lenis.scrollTo(el, { offset: step * length, immediate: true });
	}, step);
	const centered = async i => {
		const card = track.locator(".project-card").nth(i);
		await expect(card.locator(".project-card__title")).toHaveCSS("opacity", "1");
		await expect.poll(() => card.locator(".project-card__window").evaluate(el => {
			const { left, right } = el.getBoundingClientRect();
			return Math.abs(left + right - innerWidth);
		})).toBeLessThan(2);
	};

	await at(1 + 5 / 6);
	await centered(0);
	await page.mouse.move(640, 400);
	await page.mouse.wheel(0, 324);
	await centered(1);
	await page.mouse.wheel(0, -38);
	await centered(0);
	// A scrollbar or touch gesture can also stop between the old resting positions.
	await at(2.375);
	await centered(1);
	await page.mouse.wheel(0, 1200);
	await page.waitForFunction(() => {
		const now = Number(getComputedStyle(document.querySelector(".projects-grid")).getPropertyValue("--now"));
		return now > 2 && now < 3;
	});
	await page.mouse.wheel(0, -120);
	await centered(1);
});

test("the Greyfall picture joins the row of projects, and each project takes the window in turn", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	// 0 is the title, then one step for each project.
	const at = (step, selector) => page.evaluate(async ([step, selector]) => {
		const track = document.querySelector(".work__track");
		const length = (track.offsetHeight - innerHeight) / (track.querySelectorAll(".project-card").length + 1);
		lenis.scrollTo(track.getBoundingClientRect().top + scrollY + step * length, { immediate: true });
		for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame);
		const { left, right, bottom, width } = document.querySelector(selector).getBoundingClientRect();
		return { left, right, bottom, width };
	}, [step, selector]);

	// The real picture has shrunk onto the place where its copy takes over, cropped by 2% on both sides.
	await expect(async () => {
		const real = await at(2 / 3 - 0.001, ".building__shots");
		const copy = await at(2 / 3 + 0.1, ".work__greyfall");
		expect(Math.abs(real.bottom - copy.bottom)).toBeLessThan(2);
		expect(Math.abs(real.left + real.width * 0.0203 - copy.left)).toBeLessThan(2);
		expect(Math.abs(real.width * 0.9594 - copy.width)).toBeLessThan(2);
	}).toPass();

	for (const i of names.keys()) {
		await expect(async () => {
			const picture = await at(i + 1 + 5 / 6, `.project-card[style*="--i: ${i + 1};"] .project-card__window`);
			expect(Math.abs(picture.left + picture.right - 1280)).toBeLessThan(2);
			expect(picture.width).toBeGreaterThan(600);
			// The caption stands on the picture's edge, and only this project's words are in it.
			const captions = await page.locator(".project-card .project-card__meta").evaluateAll(lines => lines.map(line => {
				const { left, top, bottom } = line.getBoundingClientRect();
				const shown = [...line.children].some(word => {
					const box = word.getBoundingClientRect();
					return box.bottom > top + 1 && box.top < bottom - 1;
				});
				return { left, shown };
			}));
			expect(captions.map(({ shown }) => shown)).toEqual(names.map((_, j) => j === i));
			expect(Math.abs(captions[i].left - picture.left)).toBeLessThan(2);
			// The logo and the menu button take the project's own text colour.
			const ink = await page.locator(".project-card").nth(i).evaluate(card => getComputedStyle(card).color);
			for (const control of await page.locator("#header :is(.nav__logo, #navMenuBtn)").all()) {
				expect(await control.evaluate(el => getComputedStyle(el).color)).toBe(ink);
			}
			expect(await page.evaluate(([i, bottom]) => {
				const card = document.querySelectorAll(".project-card")[i];
				const hits = (x, y) => document.elementFromPoint(x, y).closest(".project-card") === card;
				return hits(5, 300) && hits(120, bottom - 30) && hits(innerWidth - 120, bottom - 30);
			}, [i, picture.bottom])).toBe(true);
		}, names[i]).toPass();
	}

	// The cards lie on top of each other, so the script brings the focused one to the front.
	await page.locator(".project-card").nth(1).focus();
	await page.keyboard.press("Tab");
	await expect.poll(() => page.locator(".projects-grid").evaluate(row => Number(getComputedStyle(row).getPropertyValue("--now")))).toBe(3);
});

test("closing a project frees the page after the transition, because Safari's engine crashes when it happens during one", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	const html = page.locator("html");
	await expect(html).not.toHaveClass(/is-loading|booting/);
	await page.evaluate(() => {
		window.during = [];
		const start = document.startViewTransition.bind(document);
		document.startViewTransition = update => start(() => {
			update();
			during.push(getComputedStyle(document.body).overflow);
		});
	});
	const drawer = page.locator("#project-drawer");
	// Closed when it is open, while it opens, and at once.
	for (const ready of [() => expect(html).not.toHaveClass(/is-turning/), () => expect(drawer).toHaveClass(/active/), () => {}]) {
		await page.locator(".project-card").first().focus();
		await page.waitForFunction("!lenis.isScrolling");
		await page.keyboard.press("Enter");
		await ready();
		await page.keyboard.press("Escape");
		await expect(html).not.toHaveClass(/is-turning/);
		await expect(drawer).toHaveJSProperty("inert", true);
		await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
	}
	expect(await page.evaluate("during")).toEqual(Array(6).fill("hidden"));
});
