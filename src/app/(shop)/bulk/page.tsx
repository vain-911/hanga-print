import { QuoteForm } from "./QuoteForm";

export const metadata = { title: "Group & business orders" };

export default function BulkPage() {
  return (
    <div className="customer-flow max-w-[754px]">
      <header className="mb-5 space-y-2">
        <h1 className="h-display">Print for your group</h1>
        <p className="text-slate">Tell us what you need for a group order of 25 or more pieces.</p>
      </header>
      <QuoteForm />
    </div>
  );
}
