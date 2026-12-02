import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import {
  IndianRupee,
  ShoppingBag,
  ReceiptText,
  Package,
  TrendingUp,
} from "lucide-react";
import {
  date,
  money,
  useAdminData,
  useDirectory,
  download,
  label,
} from "../operations/data.js";
import SalesChart from "./SalesChart.jsx";
import "./sales-report.css";
const DAY = 86400000;
const iso = (time) => new Date(time).toISOString().slice(0, 10);
const net = (s) => s?.netSales ?? ((s?.collected || 0) - (s?.refunded || 0));
const average = (s) =>
  s?.completedOrders ? Math.round(s.completedSales / s.completedOrders) : 0;
function Growth({ value, previous }) {
  if (previous == null)
    return <span className="sr-muted">Comparison unavailable</span>;
  if (!previous)
    return (
      <span className="sr-muted">
        {value ? "No sales in previous period" : "No change"}
      </span>
    );
  const percent = ((value - previous) / Math.abs(previous)) * 100;
  return (
    <span className={`sr-growth ${percent < 0 ? "sr-negative" : ""}`}>
      <TrendingUp size={12} />
      {percent >= 0 ? "+" : ""}
      {percent.toFixed(1)}%
    </span>
  );
}
function DateFilters({ from, to, today, group, onApply }) {
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);
  const [interval, setInterval] = useState(group);
  const [message, setMessage] = useState("");
  return (
    <form className="sr-date-filters" onSubmit={(event) => {
      event.preventDefault();
      const days = (Date.parse(end) - Date.parse(start)) / DAY + 1;
      if (!Number.isFinite(days) || days < 1 || days > 366) {
        setMessage("Choose a date range of up to 366 days.");
        return;
      }
      onApply(start, end, interval);
    }}>
      <label>From <input type="date" required value={start} max={today} onChange={(event) => setStart(event.target.value)} /></label>
      <label>To <input type="date" required value={end} max={today} onChange={(event) => setEnd(event.target.value)} /></label>
      <label>Group by <select value={interval} onChange={(event) => setInterval(event.target.value)}>
        <option value="day">Day</option>
        <option value="month">Month</option>
      </select></label>
      <button type="submit" className="sr-download">Apply dates</button>
      {message && <p role="alert">{message}</p>}
    </form>
  );
}

function alignPreviousTrend(rows, from, to, duration, group) {
  const byDate = new Map(rows.map((point) => [point.period, point]));
  const periods = new Map();
  for (let at = Date.parse(from); at <= Date.parse(to); at += DAY) {
    const period = iso(at).slice(0, group === "month" ? 7 : 10);
    const bucket = periods.get(period) || { period, collected: 0, refunded: 0, orders: 0 };
    const row = byDate.get(iso(at - duration));
    bucket.collected += row?.collected || 0;
    bucket.refunded += row?.refunded || 0;
    bucket.orders += row?.orders || 0;
    periods.set(period, bucket);
  }
  return [...periods.values()];
}

function productCategoryKey(product) {
  return product.category?.id ?? "uncategorized";
}

function groupByCategory(products) {
  const groups = new Map();
  for (const product of products) {
    const key = productCategoryKey(product);
    const existing = groups.get(key);
    if (existing) {
      existing.products.push(product);
    } else {
      const category = product.category;
      const name = category?.name || "Uncategorized";
      groups.set(key, {
        label: category?.parentName ? category.parentName + " / " + name : name,
        products: [product],
      });
    }
  }
  return groups;
}

export default function SalesReport() {
  const [today] = useState(() => iso(Date.now() + 330 * 60000));
  const [, setParams] = useSearchParams();
  const { values, query, change } = useDirectory({
    from: today.slice(0, 7) + "-01",
    to: today,
    group: "day",
    sort: "newest",
  });
  const duration = Date.parse(values.to) - Date.parse(values.from) + DAY;
  const valid =
    Number.isFinite(duration) && duration > 0 && duration <= 366 * DAY &&
    values.to <= today && ["day", "month"].includes(values.group);
  const url = valid ? `/admin/reports/sales?${query}` : null;
  const current = useAdminData(url);
  const { currentData: data, currentError: error } = current;
  const previousTo = Date.parse(values.from) - DAY;
  const previousQuery = new URLSearchParams(query);
  previousQuery.set("from", iso(valid ? previousTo - duration + DAY : 0));
  previousQuery.set("to", iso(valid ? previousTo : 0));
  previousQuery.set("page", "1");
  previousQuery.set("group", "day");
  const comparisonUrl = valid ? `/admin/reports/sales?${previousQuery}` : null;
  const comparison = useAdminData(comparisonUrl);
  const { currentData: previous, currentError: comparisonError } = comparison;
  const [exportError, setExportError] = useState("");
  const [busy, setBusy] = useState(false);
  const [productPage, setProductPage] = useState(1);
  const [productLimit, setProductLimit] = useState(6);
  const [categoryFilter, setCategoryFilter] = useState("category-leaders");
  const presets = [
    ["Last 7 Days", iso(Date.parse(today) - 6 * DAY)],
    ["This Month", today.slice(0, 7) + "-01"],
    ["Last 3 Months", iso(Date.parse(today) - 89 * DAY)],
    ["Year to Date (YTD)", today.slice(0, 4) + "-01-01"],
  ];
  function selectRange(from, to = today, group = "day") {
    const next = new URLSearchParams(query);
    next.set("from", from);
    next.set("to", to);
    next.set("group", group);
    next.delete("page");
    setProductPage(1);
    setParams(next, { replace: true });
  }
  const products = data?.topProducts || [];
  const categories = groupByCategory(products);
  const options = [...categories].sort(([, a], [, b]) => a.label.localeCompare(b.label));
  const selectedCategory = categories.get(categoryFilter);
  const filter = selectedCategory || categoryFilter === "all-products" ? categoryFilter : "category-leaders";
  const rankedProducts = selectedCategory?.products ?? (filter === "all-products"
    ? products
    : [...categories.values()].map(({ products: entries }) => entries[0]));
  const totalPages = Math.max(1, Math.ceil(rankedProducts.length / productLimit));
  const page = Math.min(productPage, totalPages);
  const previousTrend = previous
    ? alignPreviousTrend(previous.trend, values.from, values.to, duration, values.group)
    : [];
  const summary = data?.summary;
  const old = !comparisonError ? previous?.summary : null;
  return (
    <section className="cm-page catalog-page sr-page">
      <header className="sr-heading cm-heading">
        <h1>Sales Report</h1>
        <div className="sr-actions">
          <div className="sr-segments" aria-label="Reporting period">
            {presets.map(([name, from]) => (
              <button
                key={name}
                aria-pressed={values.from === from && values.to === today}
                onClick={() => selectRange(from)}
              >
                {name}
              </button>
            ))}
          </div>
          <button
            className="sr-download"
            disabled={busy || !valid}
            onClick={async () => {
              setBusy(true);
              setExportError("");
              try {
                await download(
                  `/admin/reports/sales/export?${query}`,
                  "northstar-sales.csv",
                );
              } catch {
                setExportError("Download failed. Please retry.");
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Downloading…" : "Download order CSV"}
          </button>
        </div>
      </header>
      <DateFilters key={values.from + ":" + values.to + ":" + values.group}
        from={values.from} to={values.to} today={today} group={values.group} onApply={selectRange} />
      <p className="sr-range">
        Reporting Range:{" "}
        <strong>
          {valid
            ? `${date(values.from + "T12:00:00Z")} – ${date(values.to + "T12:00:00Z")}`
            : "Choose a valid reporting period"}
        </strong>
      </p>
      {(error || exportError) && (
        <p className="cm-notice cm-error" role="alert">
          {error || exportError}
          <button
            onClick={() => {
              setExportError("");
              current.refresh();
            }}
          >
            Retry
          </button>
        </p>
      )}
      <div className="sr-stats">
        {[
          [
            "Net Sales",
            summary ? money(net(summary)) : "—",
            net(summary),
            old ? net(old) : null,
            IndianRupee,
          ],
          [
            "Payments collected",
            summary ? money(summary.collected) : "—",
            summary?.collected || 0,
            old?.collected,
            IndianRupee,
          ],
          [
            "Refunds completed",
            summary ? money(summary.refunded) : "—",
            summary?.refunded || 0,
            old?.refunded,
            ReceiptText,
          ],
          [
            "Units sold",
            summary?.unitsSold ?? "—",
            summary?.unitsSold || 0,
            old?.unitsSold,
            Package,
          ],
          [
            "Completed Orders",
            summary?.completedOrders ?? "—",
            summary?.completedOrders || 0,
            old?.completedOrders,
            ShoppingBag,
          ],
          [
            "Average Order Value",
            summary ? money(average(summary)) : "—",
            average(summary),
            old ? average(old) : null,
            ReceiptText,
          ],
        ].map(([name, value, amount, before, Icon]) => (
          <article className="sr-stat" key={name}>
            <div>
              <span>{name}</span>
              <Icon size={18} />
            </div>
            <strong>{value}</strong>
            <p>
              <Growth value={amount} previous={before} />
              {before > 0 && (
                <span className="sr-muted">vs previous period</span>
              )}
            </p>
          </article>
        ))}
      </div>
      <section className="sr-card sr-sales">
        <div className="sr-card-heading">
          <div>
            <h2>Sales over time</h2>
            <div className="sr-sales-total">
              <strong>{summary ? money(net(summary)) : "—"}</strong>
              <Growth value={net(summary)} previous={old ? net(old) : null} />
            </div>
          </div>
          <div className="sr-segments" aria-label="Chart period">
            {[
              ["7D", 7],
              ["30 Days", 30],
              ["90 Days", 90],
              ["YTD", 0],
              ["All", 365],
            ].map(([name, days]) => {
              const from = days
                ? iso(Date.parse(today) - (days - 1) * DAY)
                : today.slice(0, 4) + "-01-01";
              return (
                <button
                  key={name}
                  title={
                    name === "All" ? "All of the last 365 days" : undefined
                  }
                  aria-pressed={values.to === today && values.from === from}
                  onClick={() => selectRange(from)}
                >
                  {name}
                </button>
              );
            })}
          </div>
        </div>
        <div className="sr-legend">
          <span>
            Current period ({values.from} – {values.to})
          </span>
          <span>
            Previous period ({previousQuery.get("from")} –{" "}
            {previousQuery.get("to")})
          </span>
        </div>
        {comparisonError && (
          <p role="status">Previous period could not be loaded.</p>
        )}
        {data && valid ? (
          <SalesChart
            current={data.trend || []}
            previous={previousTrend}
            from={values.from}
            to={values.to}
            group={values.group}
          />
        ) : (
          <p className="sr-empty">
            {error ? "Report could not be loaded." : !valid ? "Choose a valid reporting period." : "Loading report…"}
          </p>
        )}
      </section>
      <section className="sr-card sr-products">
        <div className="sr-card-heading">
          <div>
            <h2>Top-selling products by category</h2>
            <p className="sr-muted">Ranked by paid, delivered units after cancellations and returns. Variants count toward the same product.</p>
          </div>
          <label className="sr-category-filter">
            Category
            <select value={filter} onChange={(event) => {
              setCategoryFilter(event.target.value);
              setProductPage(1);
            }}>
              <option value="category-leaders">Top product in each category</option>
              <option value="all-products">All products</option>
              {options.map(([key, category]) => <option key={key} value={key}>{category.label}</option>)}
            </select>
          </label>
        </div>
        <div className="cm-table-scroll">
          <table className="cm-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Units sold</th>
                <th>Category</th>
                <th>Net product sales</th>
              </tr>
            </thead>
            <tbody>
              {rankedProducts
                .slice((page - 1) * productLimit, page * productLimit)
                .map((p) => (
                  <tr key={p.id}>
                    <td>
                      <div className="sr-product">
                        <span>
                          {p.image ? (
                            <img src={p.image} alt="" />
                          ) : (
                            <Package size={18} />
                          )}
                        </span>
                        <div>
                          {p.name}
                          <small className="business-block catalog-muted">
                            Product ID: {p.id}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>{p.units}</td>
                    <td>{categories.get(productCategoryKey(p)).label}</td>
                    <td>
                      <strong>{money(p.netSales)}</strong>
                    </td>
                  </tr>
                ))}
              {!rankedProducts.length && (
                <tr>
                  <td colSpan="4">
                    {data
                      ? "No completed product sales in this period."
                      : error || !valid ? "Report unavailable." : "Loading products…"}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <footer className="sr-product-footer">
          <span>
            {rankedProducts.length
              ? `Showing ${(page - 1) * productLimit + 1} – ${Math.min(page * productLimit, rankedProducts.length)} of ${rankedProducts.length} ${filter === "category-leaders" ? "categories" : "products"}`
              : "0 products"}
          </span>
          <select
            aria-label="Products per page"
            value={productLimit}
            onChange={(e) => {
              setProductLimit(Number(e.target.value));
              setProductPage(1);
            }}
          >
            {[6, 12, 24].map((n) => (
              <option key={n} value={n}>
                {n} per page
              </option>
            ))}
          </select>
          <nav aria-label="Product pagination">
            <button
              aria-label="Previous product page"
              disabled={page === 1}
              onClick={() => setProductPage(page - 1)}
            >
              ‹
            </button>
            <span>
              {page} / {totalPages}
            </span>
            <button
              aria-label="Next product page"
              disabled={page === totalPages}
              onClick={() => setProductPage(page + 1)}
            >
              ›
            </button>
          </nav>
        </footer>
      </section>
      {data && <section className="sr-card sr-products">
        <div className="sr-card-heading">
          <div><h2>Orders in this period</h2>
            <p className="sr-muted">Grouped by order date in India time. Totals include payments and refunds recorded for those orders.</p>
          </div>
          <span>{data.pagination.total} orders · {summary.cancelledOrders} cancelled</span>
        </div>
        <div className="cm-table-scroll">
          <table className="cm-table">
            <thead><tr><th>Order</th><th>Placed</th><th>Status</th><th>Collected</th><th>Refunded</th><th>Net sales</th></tr></thead>
            <tbody>
              {data.orders.map((order) => <tr key={order.id}>
                <td><Link to={`/admin/orders/${order.id}`}>{order.orderId}</Link></td>
                <td>{date(order.createdAt)}</td>
                <td>{label(order.orderStatus)}</td>
                <td>{money(order.collected)}</td>
                <td>{money(order.completedRefund)}</td>
                <td>{money(order.netSales)}</td>
              </tr>)}
              {!data.orders.length && <tr><td colSpan={6}>No orders in this period.</td></tr>}
            </tbody>
          </table>
        </div>
        <footer className="sr-product-footer">
          <nav aria-label="Order pagination">
            <button type="button" aria-label="Previous order page" disabled={data.pagination.page === 1}
              onClick={() => change("page", String(data.pagination.page - 1))}>‹</button>
            <span>{data.pagination.page} / {data.pagination.totalPages}</span>
            <button type="button" aria-label="Next order page" disabled={data.pagination.page === data.pagination.totalPages}
              onClick={() => change("page", String(data.pagination.page + 1))}>›</button>
          </nav>
        </footer>
      </section>}
    </section>
  );
}
