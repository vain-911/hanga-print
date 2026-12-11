import { QuoteForm } from "./QuoteForm";
import { Icon } from "@/components/Icon";
export const metadata = { title: "Group & business orders" };
export default function BulkPage() {
  return (
    <div className="container-x grid gap-10 py-10 md:grid-cols-[1fr_1.2fr]">
      <div>
        <h1 className="h-display">Group & business orders</h1>
        <p className="mt-4 text-lg text-slate">Staff T-shirts, school clubs, events, church groups and branded mugs. Tell us what you need and we’ll come back with a price, timeline and a proof before anything is printed.</p>
        <ul className="mt-6 space-y-3 text-sm">
          {[["sell", "Better unit prices for larger quantities"], ["fact_check", "Proof approval before production"], ["checkroom", "Mixed sizes in one order"], ["event", "Planned around your event date"]].map(([i, s]) => (
            <li key={s} className="flex items-center gap-3"><Icon name={i} className="text-primary" /> {s}</li>
          ))}
        </ul>
      </div>
      <QuoteForm />
    </div>
  );
}
