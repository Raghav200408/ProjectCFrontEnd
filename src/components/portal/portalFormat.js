export const money = (value, currency = "INR") =>
  value == null
    ? "—"
    : new Intl.NumberFormat("en-IN", { style: "currency", currency }).format(value);

export const date = (value) =>
  value
    ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
    : "—";

export const name = (record) => record?.name || record?.title || "Service";
export const statusLabel = (value) => (value || "requested").replaceAll("_", " ");
export const today = new Date().toISOString().slice(0, 10);
