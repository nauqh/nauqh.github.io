const { test, expect } = require("./portfolio");

const names = ["Tierra Chatbot", "A century of music", "fb-agent", "eAssess", "Minuri", "alfred"];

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
