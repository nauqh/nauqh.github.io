const { test, expect } = require("./portfolio");

const hold = (section, share) => section.evaluate((el, share) => {
	const { top, height } = el.getBoundingClientRect();
	const held = height - parseFloat(getComputedStyle(el).paddingBottom) - el.firstElementChild.offsetHeight;
	lenis.scrollTo(scrollY + top + held * share, { immediate: true });
}, share);

test("scrolling through the team workflow reveals the guide", async ({ page }) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await page.goto("/");
	await page.keyboard.press("Escape");
	await expect(page.locator("html")).not.toHaveClass(/is-loading|booting/);
	const section = page.locator("#agents");
	for (const [share, title] of [[0.05, "Split the work"], [0.3, "Set up workers"], [0.55, "Write the briefs"], [0.85, "Review & merge"]]) {
		await hold(section, share);
		await expect(section.locator(".is-now h3")).toHaveText(title);
	}
	await expect(section.getByRole("link", { name: "read the guide" })).toHaveCSS("opacity", "1");
});

test("with reduced motion all steps are readable and the guide links back", async ({ page }) => {
	await page.goto("/#agents");
	const steps = page.locator(".agents__step");
	await expect(steps).toHaveCount(4);
	for (const step of await steps.all()) await expect(step).toHaveCSS("opacity", "1");
	await expect(page.getByRole("link", { name: "copy my AGENTS.md" })).toHaveAttribute("href", "agents-md.html");
	await page.getByRole("link", { name: "read the guide" }).press("Enter");
	await expect(page.getByRole("heading", { level: 1 })).toContainText("agent teams");
	await page.getByRole("navigation", { name: "Guide" }).getByText("Back to portfolio").click();
	await expect(page.locator("#agents h2")).toBeInViewport();
});
