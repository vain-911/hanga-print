import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { randomBytes } from "node:crypto";
import { checkStudioFlow } from "./check-studio-flow.mjs";
import { chromium } from "playwright-core";

const host = "127.0.0.1";
const browserHost = "hangaprint.test";
const port = process.env.E2E_PORT || "3217";
const base = `http://${browserHost}:${port}`;
const operatorBase = `http://${host}:${port}`;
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

async function verifyOtpIsSingleUse() {
  const post = (action, payload) => fetch(`${operatorBase}/api/otp/${action}`, {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
  });
  const phone = "0780000101";
  const sent = await post("send", { phone, purpose: "enroll" });
  assert.equal(sent.status, 200);
  const { devCode: code } = await sent.json();
  assert.ok(code);
  const attempts = await Promise.all([
    post("verify", { phone, code, purpose: "enroll" }),
    post("verify", { phone, code, purpose: "enroll" }),
  ]);
  assert.deepEqual(attempts.map(({ status }) => status).sort(), [200, 400], "AUTH-OTP: A concurrent request cannot reuse a consumed code");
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
  await customer.getByText("Fine-tune", { exact: true }).click();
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
  assert.equal(await customer.evaluate(() => typeof window.crypto.randomUUID), "undefined",
    "Checkout runs on a forwarded-style HTTP origin without crypto.randomUUID");

  await customer.getByRole("button", { name: "Continue as guest", exact: true }).click();
  await verifyPhone(customer, "0780000000");

  await customer.getByLabel("Full name").fill("Sandbox Customer");
  await customer.getByLabel("District").selectOption("Gasabo");
  await customer.getByLabel("Sector, street or landmark").fill("Sandbox test address");
  await customer.getByRole("checkbox", { name: /Print as shown/ }).check();
  await customer.getByRole("checkbox", { name: /I own or have permission/ }).check();
  let firstOrder;
  await customer.route("**/api/checkout", async (route) => {
    const response = await route.fetch({ url: `${operatorBase}/api/checkout` });
    assert.ok(response.ok());
    firstOrder = (await response.json()).orderId;
    await route.fulfill({ status: 503, json: { error: "Retry checkout." } });
  }, { times: 1 });
  await customer.getByRole("button", { name: /Continue to payment/ }).click();
  await customer.getByRole("alert").filter({ hasText: "Retry checkout." }).waitFor();
  await customer.getByRole("button", { name: /Continue to payment/ }).click();
  await customer.getByRole("button", { name: "Send payment prompt" }).click();
  assert.ok(firstOrder && new URL(customer.url()).pathname === `/pay/${firstOrder}`, "CHECKOUT-HTTP: Retrying a lost response opens the same guest order");
  await customer.getByRole("link", { name: /Open test payment simulator/ }).click();
  await customer.getByRole("button", { name: /Approve payment/ }).click();
  await customer.getByRole("heading", { name: "Payment received!" }).waitFor();
  assert.equal(await customer.getByRole("link", { name: "Set up account" }).count(), 0, "Paid guests see tracking without an account invitation");
  await customer.getByRole("main").getByRole("link", { name: "Track my order", exact: true }).click();
  await customer.waitForURL(/\/orders\/ord_/);
  await customer.getByRole("heading", { name: "Order confirmed" }).waitFor();
  const preview = await customer.locator('main img[src^="/api/media/design/"]').first().getAttribute("src");
  assert.ok(preview);
  const previewStatus = await customer.evaluate(async (imagePath) => {
    const entitled = await fetch(imagePath);
    const withoutToken = await fetch(new URL(imagePath, location.href).pathname);
    return [entitled.status, withoutToken.status];
  }, preview);
  assert.deepEqual(previewStatus, [200, 404], "AUTH-SCOPE: The guest cart loses access to finalized artwork");
  console.log("Storefront, studio, cart, OTP, checkout and sandbox payment passed.");
}

async function signInWithPassword(page, phone, password) {
  await page.getByLabel("Mobile number").fill(phone);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("heading", { name: "Your account", exact: true }).waitFor();
  assert.equal(await page.getByRole("button", { name: "Send code" }).count(), 0, "AUTH-LOGIN: Password sign-in uses no SMS");
}

async function verifyOptionalAccount(customer, orderPath, orderUrl, orderNumber) {
  const visitor = await browser.newPage();
  try {
    assert.equal((await visitor.goto(orderUrl)).status(), 200, "Private tracking works without an account or session");
    assert.equal((await visitor.goto(`${base}${orderPath}`)).status(), 404, "Order ID alone does not grant access");
    await visitor.goto(`${base}/account?mode=orders`);
    await visitor.getByRole("link", { name: "Help finding my order" }).waitFor();
    assert.equal(await visitor.getByRole("button", { name: "Send code" }).count(), 0, "Order lookup does not ask for verification by SMS");
  } finally {
    await visitor.close();
  }

  // The browser which just placed the guest order still has only checkout access.
  assert.equal((await customer.goto(`${base}${orderPath}`)).status(), 404, "AUTH-SCOPE: Guest verification cannot read an order by ID");
  await customer.goto(`${base}/account`);
  await customer.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
  const activationStatus = await customer.evaluate(async () => (await fetch("/api/customer/enroll", {
    method: "POST", headers: { "content-type": "application/json" }, body: "{}",
  })).status);
  assert.equal(activationStatus, 401, "AUTH-SCOPE: A checkout code cannot activate an account");
  await customer.getByRole("link", { name: "Set your password", exact: true }).click();
  // Sign-in has a phone field too. Wait for the enrollment form before filling it.
  await customer.getByRole("region", { name: "Account setup" }).waitFor();
  await verifyPhone(customer, "0780000000");
  await customer.getByLabel("Full name").fill("Sandbox Customer");
  await customer.getByLabel("New password").fill("Orange Market Routes 62");
  await customer.getByRole("button", { name: "Set password", exact: true }).click();
  await customer.getByRole("heading", { name: "Save your recovery code" }).waitFor();
  const recoveryCode = await customer.locator("main code").innerText();
  await customer.getByRole("link", { name: "Open my account" }).click();
  await customer.getByRole("heading", { name: "Your account", exact: true }).waitFor();

  await customer.getByRole("link", { name: /In progress/ }).click();
  await customer.getByRole("link", { name: new RegExp(orderNumber) }).waitFor();
  await customer.getByLabel("Full name").fill("Returning Customer");
  await customer.getByRole("button", { name: "Save name", exact: true }).click();
  await customer.getByText("Profile saved.", { exact: true }).waitFor();
  await customer.getByRole("button", { name: "Sign out", exact: true }).click();
  await customer.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
  await signInWithPassword(customer, "0780000000", "Orange Market Routes 62");
  assert.equal(await customer.getByLabel("Full name").inputValue(), "Returning Customer");

  const recovery = await browser.newPage();
  try {
    await recovery.goto(`${base}/account?mode=recover`);
    await recovery.getByLabel("Mobile number").fill("0780000000");
    await recovery.getByLabel("Recovery code", { exact: true }).fill(recoveryCode);
    await recovery.getByLabel("New password").fill("Market Lane Indigo 308");
    await recovery.getByRole("button", { name: "Reset password", exact: true }).click();
    await recovery.getByRole("heading", { name: "Save your recovery code" }).waitFor();
    assert.ok(await recovery.locator("main code").innerText() !== recoveryCode, "AUTH-RECOVERY: Reset replaces the recovery code");
    await customer.reload();
    await customer.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
    await signInWithPassword(customer, "0780000000", "Market Lane Indigo 308");
    await recovery.getByRole("link", { name: "Sign in with your new password" }).click();
    await recovery.getByRole("heading", { name: "Sign in", exact: true }).waitFor();
  } finally {
    await recovery.close();
  }
  await customer.goto(`${base}/studio/classic-tee`);
  await customer.getByRole("button", { name: /Add text/ }).click();
  await customer.getByRole("radio", { name: "M", exact: true }).click();
  await customer.getByRole("button", { name: /Add to cart/ }).click();
  await customer.getByRole("link", { name: "Go to checkout", exact: true }).click();
  await customer.getByText("Phone verified", { exact: true }).waitFor();
  assert.equal(await customer.getByRole("button", { name: "Send code" }).count(), 0, "Signed-in checkout reuses account verification");
  console.log("Guest order isolation, password enrollment and login, profile persistence, recovery and signed-in checkout passed.");
}

async function fulfilOrder(operator, orderPath) {
  await operator.goto(`${operatorBase}/admin/login`);
  await operator.getByLabel("Email").fill(env.ADMIN_EMAIL);
  await operator.getByLabel("Password").fill(env.ADMIN_PASSWORD);
  await operator.getByRole("button", { name: "Sign in" }).click();
  await operator.waitForURL(`${operatorBase}/admin`);
  await operator.getByRole("link", { name: "Production", exact: true }).click();
  await operator.getByRole("heading", { name: "Production queue" }).waitFor();
  await operator.getByRole("navigation", { name: "Production filters" }).getByRole("link", { name: "Ready to route" }).click();
  await operator.locator(`a[href="/admin${orderPath}"]`).click();

  const printLink = operator.getByRole("link", { name: /Print file \(front\)/ });
  const printPath = await printLink.getAttribute("href");
  assert.ok(printPath, "The order exposes a print file link to the operator");
  const download = await operator.request.get(new URL(printPath, operatorBase).href);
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
  await verifyOtpIsSingleUse();
  browser = await chromium.launch({
    executablePath: process.env.E2E_BROWSER_EXECUTABLE,
    args: ["--no-proxy-server", `--host-resolver-rules=MAP ${browserHost} ${host}`],
  });
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  phone.setDefaultTimeout(45000);
  try { await checkStudioFlow(phone, base); } finally { await phone.close(); }
  customer = await browser.newPage();
  operator = await browser.newPage();
  await placeOrder(customer);
  const orderUrl = customer.url();
  const orderPath = new URL(orderUrl).pathname;
  const orderNumber = (await customer.locator("main").innerText()).match(/\bHH-\d+\b/)?.[0];
  assert.ok(orderNumber, "The storefront shows an order number");
  await verifyOptionalAccount(customer, orderPath, orderUrl, orderNumber);
  await fulfilOrder(operator, orderPath);
  await customer.goto(`${base}/account`);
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
