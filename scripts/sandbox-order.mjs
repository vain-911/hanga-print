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

async function verifyPhone(page, phone) {
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByRole("button", { name: "Send code", exact: true }).click();
  const codeHint = page.getByText(/Your code is/);
  await codeHint.waitFor();
  const code = (await codeHint.innerText()).match(/\b\d{6}\b/)?.[0];
  assert.ok(code, "A sandbox phone code should appear");
  await page.getByLabel(/Code sent to/).fill(code);
  await page.getByRole("button", { name: "Verify", exact: true }).click();
}

async function placeOrder(customer) {
  await customer.goto(base);
  const welcome = customer.getByRole("dialog", { name: "Welcome to HangaPrint" });
  await welcome.getByRole("link", { name: "Sign up", exact: true }).waitFor();
  await welcome.getByRole("link", { name: "Sign in", exact: true }).waitFor();
  await welcome.getByRole("button", { name: "Skip", exact: true }).click();
  await customer.locator('a[href="/products/ceramic-mug"]').first().click();
  await customer.getByRole("heading", { name: "Ceramic Mug", exact: true }).waitFor();
  await customer.goto(base);
  assert.equal(await welcome.isVisible(), false, "The welcome stays dismissed");
  await customer.locator('a[href="/products/classic-tee"]').first().click();
  await customer.getByRole("link", { name: /Customize this tee/ }).click();
  await customer.getByRole("button", { name: /Add text/ }).click();
  await customer.getByRole("button", { name: "Left sleeve", exact: true }).click();
  await customer.context().setOffline(true);
  await customer.getByRole("textbox", { name: "Text", exact: true }).fill("Hanga Print");
  await customer.getByRole("radio", { name: "M", exact: true }).click();
  await customer.getByText("Offline. Saved on this device.", { exact: true }).waitFor();
  await customer.context().setOffline(false);
  await customer.reload();
  await customer.getByText("Draft restored from this device.", { exact: true }).waitFor();
  await customer.getByLabel("Artwork layer").selectOption("0");
  assert.equal(await customer.getByRole("textbox", { name: "Text", exact: true }).inputValue(), "Hanga Print");
  assert.equal(await customer.getByRole("radio", { name: "M", exact: true }).getAttribute("aria-checked"), "true");
  await customer.getByRole("button", { name: /Add to cart/ }).click();
  await customer.getByRole("heading", { name: "Your cart" }).waitFor();
  await customer.getByRole("link", { name: "Edit design" }).click();
  await customer.getByRole("button", { name: "Save design", exact: true }).click();
  await customer.getByRole("heading", { name: "Your cart" }).waitFor();
  assert.equal(await customer.getByRole("link", { name: "Edit design" }).count(), 1, "Editing replaces the existing line");
  await customer.getByRole("link", { name: "Go to checkout", exact: true }).click();

  await verifyPhone(customer, "0780000000");

  await customer.getByLabel("Full name").fill("Sandbox Customer");
  await customer.getByLabel("District").selectOption("Gasabo");
  await customer.getByLabel("Sector, street or landmark").fill("Sandbox test address");
  await customer.getByRole("checkbox", { name: /Print as shown/ }).check();
  await customer.getByRole("checkbox", { name: /I own or have permission/ }).check();
  await customer.getByRole("button", { name: /Continue to payment/ }).click();
  await customer.getByRole("button", { name: "Send payment prompt" }).click();
  await customer.getByRole("link", { name: /Open test payment simulator/ }).click();
  await customer.getByRole("button", { name: /Approve payment/ }).click();
  const setupLink = customer.getByRole("link", { name: "Set up account", exact: true });
  await setupLink.waitFor();
  const setupPath = await setupLink.getAttribute("href");
  assert.ok(setupPath, "Payment confirmation links to optional account setup");
  await customer.getByRole("main").getByRole("link", { name: "Track my order", exact: true }).click();
  await customer.waitForURL(/\/orders\/ord_/);
  await customer.getByRole("heading", { name: "Order confirmed" }).waitFor();
  console.log("Storefront, studio, cart, OTP, checkout and sandbox payment passed.");
  return setupPath;
}

async function verifyOptionalAccount(customer, orderPath, orderUrl, orderNumber, setupPath) {
  const visitor = await browser.newPage();
  try {
    assert.equal((await visitor.goto(orderUrl)).status(), 200, "Private tracking works without an account or session");
    assert.equal((await visitor.goto(`${base}${orderPath}`)).status(), 404, "Order ID alone does not grant access");
    await visitor.goto(`${base}/account?mode=orders`);
    await verifyPhone(visitor, "0780000001");
    await visitor.getByRole("heading", { name: "Your orders will appear here" }).waitFor();
    assert.equal((await visitor.goto(`${base}${orderPath}`)).status(), 404, "Another verified customer cannot open the order");
  } finally {
    await visitor.close();
  }

  await customer.goto(`${base}/account?mode=orders`);
  await customer.getByRole("heading", { name: "My orders", exact: true }).waitFor();
  await customer.getByRole("link", { name: new RegExp(orderNumber) }).waitFor();
  assert.equal(await customer.getByText("Create an account", { exact: true }).count(), 0, "Signed-in guests see order history without a signup card");
  await customer.goto(`${base}${setupPath}`);
  await customer.getByRole("link", { name: "Continue without an account" }).click();
  await customer.getByRole("heading", { name: "My orders", exact: true }).waitFor();
  await customer.goto(`${base}${setupPath}`);
  await customer.getByRole("button", { name: "Create account", exact: true }).click();
  await customer.getByRole("heading", { name: "Your account", exact: true }).waitFor();
  await customer.getByRole("link", { name: /In progress/ }).click();
  await customer.getByRole("link", { name: new RegExp(orderNumber) }).waitFor();
  await customer.getByLabel("Full name").fill("Returning Customer");
  await customer.getByRole("button", { name: "Save name", exact: true }).click();
  await customer.getByText("Profile saved.", { exact: true }).waitFor();
  await customer.getByRole("button", { name: "Sign out", exact: true }).click();
  await customer.getByRole("heading", { name: "Your HangaPrint account", exact: true }).waitFor();
  await customer.getByRole("link", { name: "Create an account", exact: true }).waitFor();
  await verifyPhone(customer, "0780000000");
  await customer.getByRole("heading", { name: "Your account", exact: true }).waitFor();
  assert.equal(await customer.getByLabel("Full name").inputValue(), "Returning Customer");
  await customer.goto(`${base}${setupPath}`);
  await customer.getByRole("heading", { name: "Profile", exact: true }).waitFor();
  assert.equal(await customer.getByRole("heading", { name: "Finish setting up your account", exact: true }).count(), 0, "Existing accounts always show the profile without a setup form");
  console.log("Guest order access, account opt-in, profile persistence and customer isolation passed.");
}

async function fulfilOrder(operator, orderPath) {
  await operator.goto(`${base}/admin/login`);
  await operator.getByLabel("Email").fill(env.ADMIN_EMAIL);
  await operator.getByLabel("Password").fill(env.ADMIN_PASSWORD);
  await operator.getByRole("button", { name: "Sign in" }).click();
  await operator.waitForURL(`${base}/admin`);
  await operator.getByRole("link", { name: "Production", exact: true }).click();
  await operator.getByRole("heading", { name: "Production queue" }).waitFor();
  await operator.getByRole("navigation", { name: "Production filters" }).getByRole("link", { name: "Ready to route" }).click();
  await operator.locator(`a[href="/admin${orderPath}"]`).click();

  const printLink = operator.getByRole("link", { name: /Print file \(front\)/ });
  const printPath = await printLink.getAttribute("href");
  assert.ok(printPath, "The order exposes a print file link to the operator");
  const download = await operator.request.get(new URL(printPath, base).href);
  assert.ok(download.ok(), "Operator can download the front print file");
  assert.match(download.headers()["content-type"], /image\/png/);

  const sleevePrinted = await operator.evaluate(async path => {
    const bitmap = await createImageBitmap(await (await fetch(path)).blob());
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const context = canvas.getContext("2d");
    context.drawImage(bitmap, 0, 0, 128, 128);
    bitmap.close();
    const rgba = context.getImageData(0, 0, 128, 128).data;
    let ink = 0;
    for (let i = 3; i < rgba.length; i += 4) {
      if (!rgba[i]) continue;
      const x = ((i - 3) / 4) % 128;
      if (x < 98) return false;
      ink++;
    }
    return ink > 0;
  }, printPath);
  assert.ok(sleevePrinted, "The restored cart design exports ink at the wearer's left sleeve");

  await operator.getByRole("heading", { name: "Assign a print partner" }).waitFor();
  const partner = await operator.getByRole("option", { name: /Demo Partner A/ }).getAttribute("value");
  assert.ok(partner, "A seeded demo printing partner is available");
  await operator.locator('select[name="partnerId"]').selectOption(partner);
  await operator.locator('input[name="cost"]').fill("6000");
  await operator.getByLabel("Due date and time (Kigali)").fill("2026-12-14T16:00");
  await operator.getByRole("button", { name: "Save routing", exact: true }).click();
  await operator.getByRole("button", { name: "Start production", exact: true }).click();
  await operator.getByRole("link", { name: "Print partners", exact: true }).click();
  await operator.getByRole("heading", { name: /Demo Partner A.*Open jobs/ }).waitFor();
  await operator.getByRole("link", { name: "Open job", exact: true }).click();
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
  const setupPath = await placeOrder(customer);
  const orderUrl = customer.url();
  const orderPath = new URL(orderUrl).pathname;
  const orderNumber = (await customer.locator("main").innerText()).match(/\bHH-\d+\b/)?.[0];
  assert.ok(orderNumber, "The storefront shows an order number");
  await verifyOptionalAccount(customer, orderPath, orderUrl, orderNumber, setupPath);
  await fulfilOrder(operator, orderPath);
  await customer.getByRole("link", { name: /Past orders/ }).click();
  await customer.getByRole("link", { name: new RegExp(orderNumber) }).click();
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
