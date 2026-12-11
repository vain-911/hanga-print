export function Icon({ name, className = "", size = 20 }: { name: string; className?: string; size?: number }) {
  return <span aria-hidden="true" className={`ms ${className}`} style={{ fontSize: size }}>{name}</span>;
}
