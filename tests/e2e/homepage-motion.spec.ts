import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test("static hero preserves readable content, keyboard search and section reveals", async ({
  page,
}, info) => {
  test.setTimeout(90000);
  const unexpected: string[] = [];
  page.on("request", (request) => {
    if (
      request.method() !== "GET" ||
      /\.mp4$/i.test(new URL(request.url()).pathname)
    )
      unexpected.push(request.url());
  });
  await page.goto("/");
  const hero = page.locator(".home-hero");
  const photo = hero.locator(".hero-photo-backdrop img");
  await expect(photo).toHaveAttribute("alt", "");
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(hero.locator("video")).toHaveCount(0);
  await expect(
    hero.getByRole("button", { name: /video|playback|pause/i }),
  ).toHaveCount(0);
  for (const section of await page.locator("[data-scroll-reveal]").all()) {
    await section.scrollIntoViewIfNeeded();
    await expect(section).toHaveAttribute("data-revealed", "true");
  }
  await expect(page.locator("[data-revealed=true]")).toHaveCount(
    await page.locator("[data-scroll-reveal]").count(),
  );
  await page.evaluate(() => scrollTo(0, 0));
  await expect(page).toHaveTitle(/Find healthy-home specialists/);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.locator(".home-hero").screenshot({
    path: `output/playwright/hero-photo-${info.project.name}.png`,
  });
  const category = hero.getByLabel("Professional category");
  await category.selectOption("mold-inspection");
  await category.press("Tab");
  const search = hero.getByRole("button", { name: "Search", exact: true });
  await expect(search).toBeFocused();
  await search.press("Enter");
  await expect(page).toHaveURL(/\/directory\?.*category=mold-inspection/);
  expect(unexpected).toEqual([]);
});

test("no-script homepage loads the decorative photograph without an MP4", async ({
  browser,
}, info) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    baseURL: info.project.use.baseURL,
    viewport: info.project.use.viewport,
  });
  const clips: string[] = [];
  const page = await context.newPage();
  page.on("request", (request) => {
    if (/\.mp4$/i.test(new URL(request.url()).pathname))
      clips.push(request.url());
  });
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const photo = page.locator(".hero-photo-backdrop img");
  await expect(photo).toBeVisible();
  await expect
    .poll(() => photo.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0);
  await expect(page.locator(".home-hero video")).toHaveCount(0);
  expect(clips).toEqual([]);
  await context.close();
});

test("reduced motion keeps section content visible without reveals", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await page.locator("#business-heading").scrollIntoViewIfNeeded();
  await expect(page.locator("#business-heading")).toBeVisible();
  await expect(page.locator("[data-revealed=true]")).toHaveCount(0);
});

test("profile city map loads only on request and preserves honest location/fallback links", async ({
  page,
}, info) => {
  const requests: string[] = [];
  await page.route("https://www.google.com/maps?**", (route) => {
    requests.push(route.request().url());
    return route.fulfill({
      contentType: "text/html",
      body: "<html lang='en'><head><title>City map fixture</title></head><body>City map preview fixture</body></html>",
    });
  });
  await page.goto("/professionals/demo-mold-inspection");
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(requests).toEqual([]);
  const toggle = page.getByRole("button", { name: "Show city map" });
  await expect(toggle).toBeEnabled();
  await toggle.press("Enter");
  await expect(
    page.getByText(/This is not an exact business address/),
  ).toBeVisible();
  // WebKit waits until a lazy iframe enters view before requesting it.
  await page.locator(".city-map iframe").scrollIntoViewIfNeeded();
  await expect(page.locator(".city-map iframe")).toBeInViewport();
  await expect(
    page.frameLocator(".city-map iframe").getByText("City map preview fixture"),
  ).toBeVisible();
  expect(new URL(requests[0]).searchParams.get("q")).toBe("Asheville, NC");
  await expect(
    page.getByRole("link", { name: /View city on Google Maps/ }),
  ).toHaveAttribute("href", /^https:\/\/www.google.com\/maps\/search\/?\?/);
  expect(
    (
      await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze()
    ).violations,
  ).toEqual([]);
  await page.locator(".business-location-preview").screenshot({
    path: `output/playwright/city-map-${info.project.name}.png`,
  });
  await page.getByRole("button", { name: "Hide city map" }).press("Enter");
  await expect(page.locator("iframe")).toHaveCount(0);
});
