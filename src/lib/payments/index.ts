import "server-only";
import { sandboxProvider } from "./sandbox";
import type { PaymentProvider } from "./types";

/**
 * Register real providers here (e.g. MTN MoMo Collections / an aggregator) once contracts and keys exist.
 * PAYMENT_PROVIDER selects the active one for new payments; webhooks are routed by provider name.
 */
const providers: Record<string, PaymentProvider> = { sandbox: sandboxProvider };

export function activeProvider(): PaymentProvider {
  return providers[process.env.PAYMENT_PROVIDER || "sandbox"] ?? sandboxProvider;
}
export function providerByName(name: string): PaymentProvider | null {
  return providers[name] ?? null;
}
export const isSandbox = () => activeProvider().name === "sandbox";
