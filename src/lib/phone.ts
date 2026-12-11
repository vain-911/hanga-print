/** Normalise a Rwandan mobile number to +2507XXXXXXXX, or return null if invalid. */
export function normalizeRwPhone(input: string): string | null {
  const digits = input.replace(/[^\d]/g, "");
  let local: string | null = null;
  if (/^2507\d{8}$/.test(digits)) local = digits.slice(3);
  else if (/^07\d{8}$/.test(digits)) local = digits.slice(1);
  else if (/^7\d{8}$/.test(digits)) local = digits;
  if (!local) return null;
  if (!/^7[2389]\d{7}$/.test(local)) return null; // MTN 78/79, Airtel 72/73
  return "+250" + local;
}
export function displayPhone(e164: string) {
  const l = e164.replace("+250", "0");
  return `${l.slice(0, 4)} ${l.slice(4, 7)} ${l.slice(7)}`;
}
export function maskPhone(e164: string) {
  return e164.slice(0, 7) + "•••" + e164.slice(-3);
}
