import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { randomBytes } from "node:crypto";
import { chromium } from "playwright-core";

const host = "127.0.0.1";
const port = process.env.E2E_PORT || "3217";
const base = `http://${host}:${port}`;
const directory = await mkdtemp(join(tmpdir(), "hangaprint-e2e-"));
const env = {
  ...process.env,
  APP_URL: base,
  DATABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_URL: "",
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
  SUPABASE_SECRET_KEY: "",
  PGLITE_DIR: join(directory, "pglite"),
  STORAGE_DIR: join(directory, "storage"),
  PAYMENT_PROVIDER: "sandbox",
  SMS_PROVIDER: "console",
  DEV_SHOW_OTP: "true",
  SEED_DEMO_PARTNERS: "true",
  ADMIN_EMAIL: "operator@hangaprint.test",
  ADMIN_PASSWORD: randomBytes(24).toString("hex"),
  SESSION_SECRET: randomBytes(32).toString("hex"),
  PAYMENT_WEBHOOK_SECRET: randomBytes(32).toString("hex"),
  NEXT_TELEMETRY_DISABLED: "1",
};

let browser;
let server;
let serverExited;
let serverOutput = "";
let customer;
let operator;

async function setup() {
  const seed = spawn(process.execPath, ["--import", "tsx", "src/db/setup.ts"], { env, stdio: "inherit" });
  const [exitCode] = await once(seed, "exit");
  assert.equal(exitCode, 0, "Local seed failed");

  server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", host, "--port", port], { env });
  serverExited = once(server, "exit");
  server.stdout.on("data", (chunk) => { serverOutput += chunk; });
  server.stderr.on("data", (chunk) => { serverOutput += chunk; });
  for (let attempt = 0; attempt < 100; attempt++) {
    assert.equal(server.exitCode, null, "Application exited during startup");
    if (serverOutput.includes("Ready in")) return;
    await delay(100);
  }
  throw new Error(`Application did not start on ${base}`);
}

async function placeOrder(customer) {
  await customer.goto(base);
  await customer.locator('a[href="/products/ceramic-mug"]').first().click();
  await customer.getByRole("heading", { name: "Ceramic Mug", exact: true }).waitFor();
  await customer.goto(base);
  await customer.locator('a[href="/products/classic-tee"]').first().click();
  await customer.getByRole("link", { name: /Customize this tee/ }).click();
  await customer.locator("canvas").first().waitFor();
  await customer.getByRole("button", { name: /Add text/ }).click();
  await customer.getByRole("textbox", { name: "Text", exact: true }).fill("Hanga Print");
  await customer.getByRole("radio", { name: "M", exact: true }).click();
  await customer.getByRole("button", { name: /Add to cart/ }).click();
  await customer.getByRole("heading", { name: "Your cart" }).waitFor();
  await customer.getByRole("link", { name: "Checkout", exact: true }).click();

  await customer.getByLabel("Mobile number").fill("0780000000");
  await customer.getByRole("button", { name: "Send code", exact: true }).click();
  const codeHint = customer.getByText(/Your code is/);
  await codeHint.waitFor();
  const code = (await codeHint.innerText()).match(/\b\d{6}\b/)?.[0];
  assert.ok(code, "A sandbox phone code should appear");
  await customer.getByLabel(/Code sent to/).fill(code);
  await customer.getByRole("button", { name: "Verify", exact: true }).click();

  await customer.getByLabel("Full name").fill("Sandbox Customer");
  await customer.getByLabel("District").selectOption("Gasabo");
  await customer.getByLabel("Sector, street or landmark").fill("Sandbox test address");
  await customer.getByRole("checkbox", { name: /Print as shown/ }).check();
  await customer.getByRole("checkbox", { name: /I own or have permission/ }).check();
  await customer.getByRole("button", { name: /Pay RWF 14,500 with MoMo/ }).click();
  await customer.getByRole("link", { name: /Open test payment simulator/ }).click();
  await customer.getByRole("button", { name: /Approve payment/ }).click();
  await customer.getByRole("main").getByRole("link", { name: "Track my order", exact: true }).click();
  await customer.waitForURL(/\/orders\/ord_/);
  await customer.getByRole("heading", { name: "Order confirmed" }).waitFor();
  console.log("Storefront, studio, cart, OTP, checkout and sandbox payment passed.");
}

async function fulfilOrder(operator, orderPath) {
  await operator.goto(`${base}/admin/login`);
  await operator.getByLabel("Email").fill(env.ADMIN_EMAIL);
  await operator.getByLabel("Password").fill(env.ADMIN_PASSWORD);
  await operator.getByRole("button", { name: "Sign in" }).click();
  await operator.waitForURL(`${base}/admin`);
  await operator.goto(`${base}/admin${orderPath}`);

  const printLink = operator.getByRole("link", { name: /Print file \(front\)/ });
  const printPath = await printLink.getAttribute("href");
  assert.ok(printPath, "The order exposes a print file link to the operator");
  const download = await operator.request.get(new URL(printPath, base).href);
  assert.ok(download.ok(), "Operator can download the front print file");
  assert.match(download.headers()["content-type"], /image\/png/);

  await operator.getByRole("button", { name: "Route to partner", exact: true }).click();
  const partner = await operator.getByRole("option", { name: /Demo Partner A/ }).getAttribute("value");
  assert.ok(partner, "A seeded demo printing partner is available");
  await operator.locator('select[name="partnerId"]').selectOption(partner);
  await operator.locator('input[name="cost"]').fill("6000");
  await operator.getByRole("button", { name: "Save routing", exact: true }).click();
  await operator.getByRole("button", { name: "Start production", exact: true }).click();
  await operator.getByRole("button", { name: /Partner finished/ }).click();
  await operator.getByRole("button", { name: "Save QC result", exact: true }).click();
  await operator.getByRole("button", { name: "Mark delivered", exact: true }).click();
  await operator.getByText("Delivered", { exact: true }).waitFor();
}

try {
  await setup();
  browser = await chromium.launch({ executablePath: process.env.E2E_BROWSER_EXECUTABLE });
  customer = await browser.newPage();
  operator = await browser.newPage();
  await placeOrder(customer);
  const orderPath = new URL(customer.url()).pathname;
  const orderNumber = (await customer.locator("main").innerText()).match(/\bHH-\d+\b/)?.[0];
  assert.ok(orderNumber, "The storefront shows an order number");
  await fulfilOrder(operator, orderPath);
  await customer.reload();
  await customer.getByRole("heading", { name: "Delivered", exact: true }).waitFor();
  console.log(`Sandbox order ${orderNumber} reached COMPLETED. Operator and customer both show delivery.`);
} catch (error) {
  for (const page of [customer, operator]) {
    if (!page || page.url() === "about:blank") continue;
    console.error(new URL(page.url()).pathname, await page.getByRole("heading", { level: 1 }).allTextContents());
  }
  console.error(serverOutput.replace(/\[sms\][^\n]*/g, "[sandbox SMS]"));
  throw error;
} finally {
  await browser?.close();
  if (server && server.exitCode === null && server.signalCode === null) {
    server.kill();
    await serverExited;
  }
  await rm(directory, { recursive: true, force: true });
}
