const { test, expect } = require("./portfolio");

for (const reducedMotion of ["no-preference", "reduce"]) {
	test(`agent guide opens and returns to the workflow (${reducedMotion})`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion });
		await page.addInitScript(() => {
			document.addEventListener("animationstart", event => {
				if (event.animationName === "guide-open") document.documentElement.dataset.opened = "true";
			});
		});
		await page.goto("/#agents");
		// The link waits on the last drawing, and the keyboard takes you there.
		const guide = page.getByRole("link", { name: "read the guide" });
		await guide.focus();
		await expect(guide).toHaveCSS("opacity", "1");
		await guide.click();
		await expect(page.getByRole("heading", { level: 1 })).toContainText("agent teams");
		if (reducedMotion === "no-preference") {
			await expect(page.locator("html")).toHaveAttribute("data-opened", "true");
		} else {
			await expect(page.locator("html")).not.toHaveAttribute("data-opened", "true");
		}
		await page.getByRole("navigation", { name: "Guide" }).getByText("Back to portfolio").click();
		await expect(page.locator("#loading-screen")).toHaveCount(0);
		await expect(page.locator("#agents h2")).toBeInViewport();
	});
}
