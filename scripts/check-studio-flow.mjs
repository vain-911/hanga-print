import assert from "node:assert/strict";

async function logo(page, width) {
  const encoded = await page.evaluate(size => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const pen = canvas.getContext("2d");
    pen.fillStyle = "#2448d8";
    pen.fillRect(0, 0, size, size);
    return canvas.toDataURL("image/png").split(",")[1];
  }, width);
  return { name: "logo.png", mimeType: "image/png", buffer: Buffer.from(encoded, "base64") };
}

export async function checkStudioFlow(page, base) {
  const button = name => page.getByRole("button", { name, exact: true });
  for (const slug of ["classic-tee", "ceramic-mug"]) {
    await page.goto(base + "/products/" + slug, { timeout: 120000, waitUntil: "domcontentloaded" });
    const otherSlug = slug === "classic-tee" ? "ceramic-mug" : "classic-tee";
    const similar = page.getByRole("region", { name: "Similar products" }).getByRole("link");
    assert.deepEqual(await similar.evaluateAll(links => links.map(link => link.pathname)),
      ["/products/" + otherSlug], "CATALOG-01: Only the other seeded product is suggested");
    await page.getByRole("link", { name: "Design on Black", exact: true }).click();
    await page.getByRole("radio", { name: "Black", exact: true, checked: true }).waitFor();
    await button("Add text").click();
    const field = page.getByRole("textbox", { name: "Text", exact: true });
    assert.ok(await field.evaluate(el => el === document.activeElement), "STUDIO-01: Add text focuses the field");
    await field.fill("Kigali");
    const tee = slug === "classic-tee";
    await button(tee ? "Left chest" : "Centre on mug").click();
    assert.ok(await button("Undo").isVisible());
    const tune = page.getByText("Fine-tune", { exact: true });
    assert.equal(await page.getByLabel("Angle (°)").isVisible(), false);
    await page.getByLabel("Upload image", { exact: true }).setInputFiles(await logo(page, 1200));
    await field.waitFor({ state: "hidden" });
    await button(tee ? "Left sleeve" : "Fit to print area").click();
    await tune.click();
    const layers = page.getByLabel("Artwork layer");
    assert.match(await layers.locator("option:checked").innerText(), /Uploaded image/, "STUDIO-02: Placed logo is selected");
    await button("Undo").click();
    await tune.click();
    if (tee) await page.getByRole("tab", { name: /Back/ }).click();
    await page.getByLabel("Upload image", { exact: true }).setInputFiles(await logo(page, 24));
    const warning = page.getByRole("group", { name: tee ? "Back · Image 1" : "Print side · Image 3", exact: true });
    const shrink = warning.getByRole("button", { name: "Make smaller" });
    await shrink.waitFor();
    if (tee) await page.getByRole("tab", { name: /Front/ }).click();
    await shrink.click();
    await shrink.waitFor({ state: "hidden" });
    if (tee) {
      assert.equal(await page.getByRole("tab", { name: /Back/ }).getAttribute("aria-selected"), "true",
        "PRINT-01: A cross-face fix selects the back");
      assert.ok(await page.getByRole("group", { name: "Front · Image 2", exact: true }).isVisible(),
        "PRINT-01: Fixing the back image preserves a separate front warning");
    }
    await button("Undo").click();
    await shrink.waitFor();
    const picker = page.waitForEvent("filechooser");
    await warning.getByText("Replace image", { exact: true }).click();
    await (await picker).setFiles(await logo(page, 1800));
    await shrink.waitFor({ state: "hidden" });
    if (!tee) {
      await tune.click();
      const width = page.getByLabel("Width (cm)");
      await width.fill("9");
      await width.press("Enter");
      await button("Move right").click();
      await button("Move into print area").click();
      await button("Move into print area").waitFor({ state: "hidden" });
    }
    if (tee) await page.getByRole("radio", { name: "M", exact: true }).click();
    await button("Add to cart").click();
    await page.getByRole("heading", { name: "Your cart" }).waitFor();
    const item = page.getByRole("listitem").filter({ has: page.getByText(tee ? "Classic Cotton Tee" : "Ceramic Mug", { exact: true }) });
    const previews = item.getByRole("button", { name: /^View .* preview$/ });
    assert.equal(await previews.count(), tee ? 2 : 1, "CART-01: One preview per decorated side");
    if (tee) assert.match(await item.innerText(), /Back print.*2,500/);
    await previews.last().click();
    const dialog = page.getByRole("dialog", { name: /print preview/ });
    const image = dialog.getByRole("img");
    await image.evaluate(el => el.decode());
    if (tee) {
      assert.match(await image.getAttribute("src"), /side=back/);
      await dialog.getByRole("button", { name: "Front" }).click();
      await image.evaluate(el => el.decode());
      assert.match(await image.getAttribute("src"), /side=front/);
    }
    await dialog.getByRole("button", { name: "Close" }).click();
    console.log("STUDIO-01/02, PRINT-01 and CART-01 passed for", slug);
  }
}
