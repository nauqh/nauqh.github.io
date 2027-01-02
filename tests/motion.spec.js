const { test, expect } = require("./portfolio");

test.use({ viewport: { width: 1280, height: 680 }, reducedMotion: "no-preference" });

test.beforeEach(async ({ page }) => {
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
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

	// Like a computer without scroll animation: the browser moves to the focused job at once.
	await page.addStyleTag({ content: "html { scroll-behavior: auto !important; }" });
	await page.evaluate(() => lenis.scrollTo("#qualification", { immediate: true }));
	await expect(jobs).toHaveAttribute("data-step", "0");
	await jobs.getByRole("radio").first().focus();
	await isOpen();
});

test("the keyboard finds the Greyfall links on top, not behind the picture", async ({ page }) => {
	const link = page.locator("#greyfall-demo");
	const onTop = () => link.evaluate((element) => {
		const { x, y, width, height } = element.getBoundingClientRect();
		return document.elementFromPoint(x + width / 2, y + height / 2) === element;
	});
	for (const from of ["#experience", "#work"]) {
		await page.evaluate((id) => {
			document.activeElement.blur();
			lenis.scrollTo(id, { immediate: true });
		}, from);
		await expect.poll(onTop).toBe(false);
		await link.focus();
		await expect.poll(onTop).toBe(true);
	}
});
