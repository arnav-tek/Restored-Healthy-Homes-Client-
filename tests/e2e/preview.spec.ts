import { signIn } from "./helpers/demo-sign-in";
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { categories } from "../../src/domain/categories";
import { mkdir } from "node:fs/promises";
import { section } from "./helpers/dashboard";
import { previewUrl } from "./helpers/preview-url";

test("directory category interactions, disclosure and back navigation", async ({
  page,
}) => {
  await page.goto("/directory");
  await expect(page.getByTestId("professional-card")).toHaveCount(6);
  for (const category of categories) {
    await page
      .getByLabel("Professional category", { exact: true })
      .selectOption(category.id);
    await page.getByRole("button", { name: "Apply filters" }).click();
    await expect(page).toHaveURL(new RegExp(`category=${category.id}`));
    await expect(page.getByTestId("professional-card")).toHaveCount(1);
    await expect(
      page.getByRole("heading", { name: category.name, exact: true }),
    ).toBeVisible();
  }
  await page.getByText("Explore services", { exact: false }).click();
  await expect(
    page.getByText("Residential canine detection", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Clear filters", exact: true }).click();
  await expect(page.getByTestId("professional-card")).toHaveCount(6);
  await page.goBack();
  await expect(page.getByTestId("professional-card")).toHaveCount(1);
});

test("invalid category empty state and recoverable adapter error", async ({
  page,
}) => {
  await page.goto("/directory?category=unknown");
  await expect(
    page.getByRole("heading", { name: "Check your search" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Reset search" }).click();
  await expect(page.getByTestId("professional-card")).toHaveCount(6);
  await page.goto(previewUrl("/directory", true));
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "The directory couldn’t load",
  );
  await expect(page.getByRole("link", { name: "Try again" })).toBeVisible();
});

test("mobile menu supports touch, keyboard, Escape, and route dismissal", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name === "desktop",
    "Disclosure navigation is exercised on tablet and mobile",
  );
  await page.goto("/about");
  const toggle = page.getByLabel("Navigation menu", { exact: true });
  const nav = page.getByRole("navigation", { name: "Main navigation" });
  await toggle.tap();
  await expect(
    nav.getByRole("link", { name: "About Us", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await page.locator(".site-header").tap({ position: { x: 4, y: 4 } });
  await expect(nav).toBeHidden();
  await toggle.tap();
  await expect(nav).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(nav).toBeHidden();
  await expect(toggle).toBeFocused();
  await toggle.press("Enter");
  await page.keyboard.press("Tab");
  await expect(
    nav.getByRole("link", { name: "Find Specialists", exact: true }),
  ).toBeFocused();
  await nav.getByRole("link", { name: "Find Specialists" }).tap();
  await expect(page).toHaveURL(/directory/);
  await expect(nav).toBeHidden();
  await page
    .getByRole("banner")
    .getByRole("link", { name: "Restored Healthy Homes — home", exact: true })
    .press("Enter");
  await expect(page).toHaveURL("/");
});

test("laptop navigation stays inline and returning to compact mode closes the menu", async ({
  page,
}, info) => {
  test.skip(info.project.name !== "desktop", "Explicit widths are tested once");
  await page.setViewportSize({ width: 1119, height: 800 });
  await page.goto("/pricing");
  const header = page.getByRole("banner");
  const toggle = header.getByLabel("Navigation menu", { exact: true });
  const nav = header.getByRole("navigation", { name: "Main navigation" });
  await expect(nav).toBeHidden();
  await toggle.click();
  await expect(
    nav.getByRole("link", { name: "Pricing", exact: true }),
  ).toHaveAttribute("aria-current", "page");

  for (const width of [1120, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(toggle).toBeHidden();
    await expect(nav).toBeVisible();
    const bounds = await nav.boundingBox();
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width);
  }
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(toggle).toBeVisible();
  await expect(nav).toBeHidden();
});

test("mobile navigation opens and follows links with scripts disabled", async ({
  browser,
}, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "Run once at 320px");
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    javaScriptEnabled: false,
    viewport: { width: 320, height: 700 },
    isMobile: true,
    hasTouch: true,
  });
  try {
    const page = await context.newPage();
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(nav).toBeHidden();
    await page.getByLabel("Navigation menu", { exact: true }).tap();
    await expect(nav).toBeVisible();
    await nav.getByRole("link", { name: "Pricing", exact: true }).tap();
    await expect(page).toHaveURL("/pricing");
    await expect(nav).toBeHidden();
  } finally {
    await context.close();
  }
});

test("shells, screenshots, overflow, accessibility and no browser errors", async ({
  page,
}, testInfo) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mkdir("output/playwright", { recursive: true });
  for (const [route, name] of [
    ["/", "home"],
    ["/directory", "directory"],
    ["/demo/member", "member"],
    ["/demo/admin", "admin"],
  ]) {
    await page.goto(route);
    if (route.startsWith("/demo/"))
      await signIn(page, route.includes("admin") ? "admin" : "approved");
    await expect(page.getByRole("main")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    // Wait for streamed metadata after client sign-in navigation before auditing.
    await expect(page).toHaveTitle(
      name === "home"
        ? /Find healthy-home specialists/
        : name === "directory"
          ? /Find Specialists/
          : name === "member"
            ? /Member dashboard/
            : /Admin dashboard/,
    );
    // Mobile Chromium can expand innerWidth to fit overflowing content.
    // Compare to the requested viewport, not the expanded layout viewport.
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(page.viewportSize()!.width);
    const accessibility = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(accessibility.violations).toEqual([]);
    await page.screenshot({
      path: `output/playwright/${name}-${testInfo.project.name}.png`,
      fullPage: true,
    });
  }
  expect(errors).toEqual([]);
  await section(page, "Admin", "Listings");
  await expect(
    page.getByTestId("session-directory").getByRole("article"),
  ).toHaveCount(5);
  await page
    .getByRole("navigation", { name: "Workspaces" })
    .getByRole("link", { name: "Member overview" })
    .click();
  await signIn(page);
  await expect(
    page.getByText("Meets eligibility rules", { exact: true }),
  ).toBeVisible();
});

test("public output excludes private fixtures and unpublished businesses", async ({
  request,
  page,
}) => {
  const response = await request.get("/directory");
  const html = await response.text();
  for (const privateText of [
    "synthetic-owner",
    "synthetic-customer",
    "review-private@example.invalid",
    "REVIEW_PRIVATE_NOTE",
    "internalNotes",
    "Example Practice",
    "subscriptionId",
  ])
    expect(html).not.toContain(privateText);
  expect(html).not.toMatch(/member-\d+@example\.invalid/);
  expect(html).toContain("hello@fern-field.example.invalid");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["x-robots-tag"]).toContain("noindex");
  const favicon = await request.get("/favicon.ico");
  expect(favicon.status()).toBe(200);
  expect(favicon.headers()["content-type"]).toContain("image/");
  await page.goto("/");
  await page
    .getByRole("link", { name: "Browse specialists", exact: true })
    .click();
  await expect(page.getByTestId("professional-card")).toHaveCount(6);
  await page.goto("/does-not-exist");
  await expect(
    page.getByRole("heading", { name: "This page could not be found." }),
  ).toBeVisible();
});
