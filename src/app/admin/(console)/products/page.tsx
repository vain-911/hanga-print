import { asc } from "drizzle-orm";
import { db, t } from "@/db";
import { PageTitle } from "@/components/admin/ui";
import { ActionForm } from "../orders/[id]/Forms";
import { saveProduct } from "../actions";

export const metadata = { title: "Products & prices" };

export default async function Products() {
  const products = await db.select().from(t.products).orderBy(asc(t.products.sort));
  return (
    <>
      <PageTitle title="Products & prices" sub="Retail prices customers pay (RWF). Changes apply to new carts immediately." />
      <div className="grid gap-4 lg:grid-cols-2">
        {products.map((p) => {
          const back = p.printAreas.find((a) => a.side === "back");
          return (
            <div key={p.id} className="card p-5">
              <div className="mb-4 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.image} alt="" className="h-16 w-16 rounded-xl object-cover" />
                <div><p className="font-semibold">{p.name}</p><p className="text-xs text-slate">{p.colors.length} colours · {p.sizes.length ? p.sizes.join("/") : "one size"}</p></div>
              </div>
              <ActionForm action={saveProduct.bind(null, p.id) as never} submit="Save">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div><label className="label">Base price incl. front print</label><input name="basePrice" className="input" inputMode="numeric" defaultValue={p.basePrice} /></div>
                  {back && <div><label className="label">Back print fee</label><input name="backFee" className="input" inputMode="numeric" defaultValue={back.extraFee} /></div>}
                  <div><label className="label">Lead time text</label><input name="leadTime" className="input" defaultValue={p.leadTime} /></div>
                  <div><label className="label">Tagline</label><input name="tagline" className="input" defaultValue={p.tagline} /></div>
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={p.active} className="accent-primary" /> Visible in shop</label>
              </ActionForm>
            </div>
          );
        })}
      </div>
    </>
  );
}
