const designIcons: Record<string, string> = {
  arrow_back: "arrow-back",
  check: "check",
  chevron_right: "chevron-right",
  download: "download",
  handshake: "partners",
  inventory_2: "package",
  local_shipping: "truck",
  menu: "menu",
  person: "account",
  receipt_long: "list",
  shopping_bag: "shopping-bag",
  smartphone: "phone",
  space_dashboard: "dashboard",
  warning: "warning",
};

export function Icon({ name, className = "", size = 20 }: { name: string; className?: string; size?: number }) {
  const icon = designIcons[name];
  if (icon) {
    const mask = `url("/icons/${icon}.svg") center / contain no-repeat`;
    return <span aria-hidden="true" className={`inline-block shrink-0 bg-current align-middle ${className}`} style={{ width: size, height: size, mask }} />;
  }
  return <span aria-hidden="true" className={`ms ${className}`} style={{ fontSize: size }}>{name}</span>;
}
