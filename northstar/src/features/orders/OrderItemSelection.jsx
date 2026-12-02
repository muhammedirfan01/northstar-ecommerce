import { remainingQuantity } from "./requestEligibility.js";

export function OrderItemSelection({ items, selection, onChange, disabled, action }) {
  return (
    <fieldset className="purchase-item-selection" disabled={disabled}>
      <legend>Choose items to {action}</legend>
      {items.map((item, line) => {
        const available = remainingQuantity(item);
        if (!available) return null;
        const quantity = selection.find((entry) => entry.line === line)?.quantity || 0;
        return (
          <label className="purchase-item-choice" key={line}>
            <span><strong>{item.productName}</strong>{item.variantName && <small>{item.variantName}</small>}</span>
            <select
              aria-label={"Quantity to " + action + " for " + item.productName + (item.variantName ? " " + item.variantName : "")}
              value={quantity}
              onChange={(event) => {
                const next = selection.filter((entry) => entry.line !== line);
                const units = Number(event.target.value);
                if (units) next.push({ line, quantity: units });
                onChange(next.sort((a, b) => a.line - b.line));
              }}
            >
              <option value={0}>0 selected</option>
              {Array.from({ length: available }, (_, index) => index + 1).map((units) => (
                <option key={units} value={units}>{units} of {available}</option>
              ))}
            </select>
          </label>
        );
      })}
    </fieldset>
  );
}

export function RequestedItems({ order, selection }) {
  if (!selection?.length) return null;
  return (
    <ul className="purchase-request-items">
      {selection.map(({ line, quantity }) => {
        const item = order.items[line];
        return item && <li key={line}>{quantity} × {item.productName}{item.variantName && " · " + item.variantName}</li>;
      })}
    </ul>
  );
}
