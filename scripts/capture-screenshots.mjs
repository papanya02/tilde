import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";

const baseUrl = process.env.TILDE_URL ?? "https://papanya02.github.io/tilde/";
const outputDir = "docs/screenshots";

await mkdir(outputDir, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 1440, height: 1100 },
  deviceScaleFactor: 1,
  colorScheme: "dark",
});
const page = await context.newPage();

async function capture(name) {
  await page.screenshot({
    path: `${outputDir}/${name}.png`,
    fullPage: true,
    animations: "disabled",
  });
  console.log(`Captured ${name}.png`);
}

try {
  await page.goto(baseUrl, { waitUntil: "networkidle", timeout: 90000 });
  await page.getByRole("heading", { name: /Explore\. Investigate\. Understand\./ }).waitFor({ timeout: 30000 });
  await page.waitForTimeout(1500);
  await capture("academy");

  await page.getByRole("button", { name: /Open Linux & Command Line academy/ }).click();
  await page.getByRole("heading", { name: "Linux & Command Line" }).waitFor();
  await page.waitForTimeout(500);
  await capture("linux-track");

  await page.getByRole("button", { name: /The Forgotten Account/ }).click();
  await page.getByText(/Audit an old Linux server/).waitFor({ timeout: 15000 });
  await page.waitForTimeout(700);
  await capture("mission-workspace");

  const legacyPage = await context.newPage();
  await legacyPage.goto(baseUrl, { waitUntil: "networkidle", timeout: 90000 });
  await legacyPage.getByRole("button", { name: /Open Linux & Command Line academy/ }).click();
  await legacyPage.getByRole("button", { name: /OPEN LINUX FUNDAMENTALS/ }).click();
  await legacyPage.waitForTimeout(1800);
  await legacyPage.getByText(/ssh tilde0@tilde\.local/).waitFor({ timeout: 15000 }).catch(() => {});
  await legacyPage.screenshot({
    path: `${outputDir}/night-shift.png`,
    fullPage: true,
    animations: "disabled",
  });
  console.log("Captured night-shift.png");
  await legacyPage.close();
} finally {
  await browser.close();
}
