export const primaryNavigation = [
  ["/admin", "space_dashboard", "Overview"],
  ["/admin/orders", "receipt_long", "Production"],
  ["/admin/partners", "handshake", "Print partners"],
] as const;

export const secondaryNavigation = [
  ["/admin/quotes", "request_quote", "Group quotes"],
  ["/admin/products", "checkroom", "Products & prices"],
  ["/admin/settings", "settings", "Settings"],
] as const;
