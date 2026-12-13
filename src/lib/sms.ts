import "server-only";
import { LOCAL_SMS_SANDBOX } from "./config";

export async function sendSms(to: string, message: string) {
  if (LOCAL_SMS_SANDBOX) {
    console.log(`[sms] to=${to} :: ${message}`);
    return;
  }
  const { SMS_PROVIDER, TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_MESSAGING_SERVICE_SID } = process.env;
  if (SMS_PROVIDER !== "twilio" || !TWILIO_ACCOUNT_SID || !TWILIO_AUTH_TOKEN || !TWILIO_MESSAGING_SERVICE_SID) {
    throw new Error("SMS transport is unavailable");
  }

  const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(TWILIO_ACCOUNT_SID)}/Messages.json`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${Buffer.from(`${TWILIO_ACCOUNT_SID}:${TWILIO_AUTH_TOKEN}`).toString("base64")}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({ To: to, Body: message, MessagingServiceSid: TWILIO_MESSAGING_SERVICE_SID }),
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error(`SMS provider rejected the message (${response.status})`);
}

export async function notify(to: string, message: string) {
  try {
    await sendSms(to, message);
  } catch (error) {
    // A notification failure must not change order state.
    console.error("[sms] failed", error);
  }
}
