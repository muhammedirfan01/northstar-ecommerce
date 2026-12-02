import { test, expect, ids } from "./storeFixture.js";

test("order status filtering sends the selected status to the server", async ({ page, store }) => {
  await page.goto("/orders");
  await page.getByRole("combobox", { name: "Status", exact: true }).selectOption("delivered");
  await expect.poll(() => store.calls.some(call => call.key === "GET /orders" && new URLSearchParams(call.search).get("status") === "delivered")).toBe(true);
});

test("wallet page shows the server balance and its empty history", async ({ page, store }) => {
  store.handlers["GET /wallet"] = ({ reply }) => reply({ walletId: "TEST-WALLET", balancePaise: 12500,
    transactions: [], total: 0, page: 1, pages: 1 });
  await page.goto("/wallet");
  await expect(page.getByText(/125\.00/).first()).toBeVisible();
});

test("cancelling an eligible order sends the reason and removes the cancellation action", async ({ page, store }) => {
  store.handlers[`POST /orders/${ids.order}/cancel`] = ({ body, reply }) => {
    store.order = { ...store.order, orderStatus: "cancelled", cancellationReason: body.reason };
    return reply({ order: store.order });
  };
  await page.goto(`/orders/${ids.order}`);
  await page.getByLabel("Cancellation reason (optional)").fill("Ordered by mistake");
  await page.getByRole("button", { name: "Cancel order", exact: true }).click();
  await expect(page.getByRole("button", { name: "Cancel order", exact: true })).toHaveCount(0);
  expect(store.calls.find(call => call.key.endsWith("/cancel")).body.reason).toBe("Ordered by mistake");
});

test("cancelling a selected quantity leaves the other order items active", async ({ page, store }) => {
  store.order.items[0].quantity = 3;
  store.order.items.push({ ...store.order.items[0], productName: "Other product", quantity: 1 });
  store.handlers[`POST /orders/${ids.order}/cancel`] = ({ body, reply }) => {
    expect(body.items).toEqual([{ line: 0, quantity: 1 }]);
    expect(body.requestId).toBeTruthy();
    store.order.items[0].cancelledQuantity = 1;
    return reply({ order: store.order });
  };
  await page.goto(`/orders/${ids.order}`);
  await page.getByRole("combobox", { name: "Quantity to cancel for Test Headphones" }).selectOption("1");
  await page.getByRole("button", { name: "Cancel selected items" }).click();
  await expect(page.getByText("1 cancelled", { exact: true })).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Quantity to cancel for Other product" })).toBeEnabled();
});

test("a customer can return part of a delivered order", async ({ page, store }) => {
  Object.assign(store.order, { orderStatus: "delivered", paymentStatus: "paid" });
  store.order.items[0].quantity = 3;
  store.order.items.push({ ...store.order.items[0], productName: "Other product", quantity: 1 });
  store.handlers[`POST /orders/${ids.order}/return`] = ({ body, reply }) => {
    expect(body.items).toEqual([{ line: 1, quantity: 1 }]);
    store.order.returnRequest = { status: "requested", resolution: "refund", items: body.items, reason: body.reason };
    return reply({ order: store.order });
  };
  await page.goto(`/orders/${ids.order}/return`);
  const submit = page.getByRole("button", { name: /Submit return request/ });
  await expect(submit).toBeDisabled();
  await page.getByRole("combobox", { name: "Quantity to return for Other product" }).selectOption("1");
  await page.getByLabel(/Return reason/).selectOption("Item damaged during delivery");
  await page.getByRole("checkbox", { name: /I confirm/ }).check();
  await submit.click();
  await expect(page.getByRole("heading", { name: "Return Request Submitted" })).toBeVisible();
});

test("an admin can cancel a selected order quantity", async ({ page, store }) => {
  store.user.role = "admin";
  store.order.items[0].quantity = 3;
  store.handlers[`GET /admin/orders/${ids.order}`] = ({ reply }) => reply({ order: store.order });
  store.handlers[`POST /admin/orders/${ids.order}/cancel`] = ({ body, reply }) => {
    expect(body.items).toEqual([{ line: 0, quantity: 1 }]);
    store.order.items[0].cancelledQuantity = 1;
    return reply({ order: store.order });
  };
  await page.goto(`/admin/orders/${ids.order}`);
  await page.getByRole("button", { name: "Cancel order", exact: true }).click();
  await page.getByRole("combobox", { name: "Cancel", exact: true }).selectOption("items");
  await page.getByRole("combobox", { name: "Quantity to cancel for Test Headphones" }).selectOption("1");
  await page.getByRole("button", { name: "Cancel selected items" }).click();
  await expect(page.getByText("1 cancelled", { exact: true })).toBeVisible();
});

test("a shipped order hides the cancellation form", async ({ page, store }) => {
  store.order.orderStatus = "shipped";
  await page.goto(`/orders/${ids.order}`);
  await expect(page.getByRole("heading", { name: "NS-0001", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Cancel order", exact: true })).toHaveCount(0);
});
