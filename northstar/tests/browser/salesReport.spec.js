import { test, expect, ids } from "./storeFixture.js";

test("the sales report shows category leaders by units and applies custom dates", async ({ page, store }) => {
  store.user.role = "admin";
  const headphones = { id: "headphones", name: "Headphones", parentName: "Electronics" };
  const chargers = { id: "chargers", name: "Chargers", parentName: "" };
  store.handlers["GET /admin/reports/sales"] = ({ reply }) => reply({
    summary: { collected: 90000, refunded: 10000, netSales: 80000, completedOrders: 2,
      completedSales: 80000, unitsSold: 6, cancelledOrders: 0 },
    trend: [],
    topProducts: [
      { id: "popular", name: "Popular product", units: 3, netSales: 10000, category: headphones },
      { id: "charger", name: "Travel charger", units: 2, netSales: 10000, category: chargers },
      { id: "premium", name: "Premium product", units: 1, netSales: 60000, category: headphones },
    ],
    orders: [{ ...store.order, id: ids.order, collected: 90000, completedRefund: 10000, netSales: 80000 }],
    pagination: { page: 1, totalPages: 1, total: 1 },
  });
  await page.goto("/admin/sales-report");
  const products = page.getByRole("table").nth(0);
  const categorySelect = page.getByRole("combobox", { name: "Category", exact: true });
  await expect(categorySelect).toHaveValue("category-leaders");
  await expect(products.getByRole("row").nth(1)).toContainText("Popular product");
  await expect(products.getByRole("row").nth(1)).toContainText("Electronics / Headphones");
  await expect(products.getByRole("row").nth(2)).toContainText("Travel charger");
  await expect(products.getByText("Premium product", { exact: true })).toHaveCount(0);

  await categorySelect.selectOption({ label: "Electronics / Headphones" });
  await expect(products.getByRole("row").nth(1)).toContainText("Popular product");
  await expect(products.getByRole("row").nth(2)).toContainText("Premium product");
  await expect(products.getByText("Travel charger", { exact: true })).toHaveCount(0);

  await categorySelect.selectOption("all-products");
  await expect(products.getByRole("row").nth(2)).toContainText("Travel charger");
  await expect(products.getByRole("row").nth(3)).toContainText("Premium product");
  await expect(page.getByRole("link", { name: store.order.orderId })).toBeVisible();
  await page.getByLabel("From", { exact: true }).fill("2026-11-01");
  await page.getByLabel("To", { exact: true }).fill("2026-11-30");
  await page.getByRole("combobox", { name: "Group by" }).selectOption("month");
  await page.getByRole("button", { name: "Apply dates" }).click();
  await expect.poll(() => store.calls.some(({ key, search }) => {
    const params = new URLSearchParams(search);
    return key === "GET /admin/reports/sales" && params.get("from") === "2026-11-01" &&
      params.get("to") === "2026-11-30" && params.get("group") === "month";
  })).toBe(true);
});
