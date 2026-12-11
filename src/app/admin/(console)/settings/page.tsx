import { PageTitle } from "@/components/admin/ui";
import { ActionForm } from "../orders/[id]/Forms";
import { saveSettings } from "../actions";
import { getSetting } from "@/lib/data";
import { activeProvider } from "@/lib/payments";
import { storageMode } from "@/lib/storage";

export const metadata = { title: "Settings" };

export default async function Settings() {
  const provider = activeProvider();
  const [deliveryFee, pickupLocation, deliveryNote] = await Promise.all([
    getSetting("deliveryFee", 2000),
    getSetting("pickupLocation", ""),
    getSetting("deliveryNote", ""),
  ]);
  return (
    <>
      <PageTitle title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Delivery & pickup</h2>
          <ActionForm action={saveSettings as never} submit="Save settings">
            <div><label className="label">Kigali delivery fee (RWF)</label><input name="deliveryFee" className="input" inputMode="numeric" defaultValue={deliveryFee} /></div>
            <div><label className="label">Pickup location</label><input name="pickupLocation" className="input" defaultValue={pickupLocation} /></div>
            <div><label className="label">Delivery note (checkout)</label><input name="deliveryNote" className="input" defaultValue={deliveryNote} /></div>
          </ActionForm>
        </div>
        <div className="card space-y-3 p-5 text-sm">
          <h2 className="font-semibold">Integrations</h2>
          <p>Payments: <b>{provider.label}</b> {provider.name === "sandbox" && <span className="badge-warn">Test mode</span>}</p>
          <p>SMS: <b>{process.env.SMS_PROVIDER || "console (not sending)"}</b></p>
          <p>File storage: <b>{storageMode()}</b></p>
          <p className="text-slate">Connecting a real Mobile Money and SMS provider is a code + environment change — see the README.</p>
        </div>
      </div>
    </>
  );
}
