import "server-only";

/**
 * SMS adapter. MVP ships the console provider (messages are logged).
 * Add a real provider (e.g. an SMS aggregator with Rwandan sender ID) by implementing `send`.
 */
export interface SmsProvider { send(to: string, message: string): Promise<void> }

const consoleProvider: SmsProvider = {
  async send(to, message) {
    console.log(`[sms] to=${to} :: ${message}`);
  },
};

export const sms: SmsProvider = consoleProvider;

export async function notify(to: string, message: string) {
  try {
    await sms.send(to, message);
  } catch (e) {
    // Notification failures must never change order state.
    console.error("[sms] failed", e);
  }
}
