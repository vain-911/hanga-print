export function rwf(n: number) {
  return "RWF " + Math.round(n).toLocaleString("en-US");
}
export function orderNo(n: number) {
  return "HH-" + String(n).padStart(4, "0");
}
const tz = "Africa/Kigali";
export function dateTime(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-GB", { timeZone: tz, day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}
export function dateOnly(d: Date | string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-GB", { timeZone: tz, day: "numeric", month: "short", year: "numeric" });
}
export function hoursSince(d: Date | string) {
  return (Date.now() - new Date(d).getTime()) / 36e5;
}
