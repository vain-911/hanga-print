import { desc } from "drizzle-orm";
import { db, t } from "@/db";
import { PageTitle } from "@/components/admin/ui";
import { ActionForm } from "../orders/[id]/Forms";
import { setQuoteStatus } from "../actions";
import { dateTime } from "@/lib/format";
import { displayPhone } from "@/lib/phone";

export const metadata = { title: "Group quotes" };
const STATUSES = ["NEW", "CONTACTED", "QUOTED", "WON", "LOST"];

export default async function Quotes() {
  const quotes = await db.select().from(t.quoteRequests).orderBy(desc(t.quoteRequests.createdAt));
  return (
    <>
      <PageTitle title="Group quotes" sub="Call or WhatsApp within one working day. Won quotes: place the order for the customer or invoice manually (MVP)." />
      <div className="space-y-3">
        {quotes.map((q) => (
          <div key={q.id} className="card flex flex-wrap items-start gap-4 p-5">
            <div className="min-w-0 basis-full break-words text-sm sm:flex-1">
              <p className="font-semibold">{q.name}{q.organization && ` · ${q.organization}`}</p>
              <p><a className="text-primary" href={`https://wa.me/${q.phone.replace("+", "")}`} target="_blank">{displayPhone(q.phone)}</a> · {dateTime(q.createdAt)}</p>
              <p className="mt-2"><b>{q.quantity} × {q.product}</b>{q.deadline && ` · needed ${q.deadline}`}</p>
              {q.notes && <p className="mt-1 whitespace-pre-line text-slate">{q.notes}</p>}
            </div>
            <ActionForm action={setQuoteStatus.bind(null, q.id) as never} submit="Update" variant="btn-ghost" className="flex w-full flex-wrap items-end gap-2 space-y-0 sm:w-auto">
              <select aria-label="Quote status" name="status" defaultValue={q.status} className="input min-w-0 flex-1 sm:w-36">{STATUSES.map((s) => <option key={s}>{s}</option>)}</select>
            </ActionForm>
          </div>
        ))}
        {!quotes.length && <p className="card p-6 text-slate">No quote requests yet.</p>}
      </div>
    </>
  );
}
