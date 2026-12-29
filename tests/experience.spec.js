const { test, expect } = require("./portfolio");

const jobs = ["Automation Engineer", "Operations Executive", "Operations Lead", "Peer Mentor"];

test("each pass opens the right job and Escape restores focus", async ({ page }) => {
	await page.goto("/");
	const section = page.locator("#experience");
	for (const name of jobs) {
		const opener = section.getByRole("button", { name, exact: true, includeHidden: true });
		await opener.press("Enter");
		const panel = section.getByRole("region", { name });
		const closer = panel.getByRole("button", { name: `Close ${name}` });
		await expect(closer).toBeFocused();
		await expect(closer).toBeInViewport({ ratio: 0.99 });
		await expect(opener).toHaveAttribute("aria-expanded", "true");
		await page.keyboard.press("Escape");
		await expect(panel).toBeHidden();
		await expect(opener).toBeFocused();
	}
});
