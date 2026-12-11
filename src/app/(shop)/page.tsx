import Link from "next/link";
import Image from "next/image";
import { listProducts } from "@/lib/data";
import { ProductCard } from "@/components/ProductCard";
import { Icon } from "@/components/Icon";
import { BRAND } from "@/lib/config";

export default async function Home() {
  const products = await listProducts();
  return (
    <>
      <section className="container-x grid items-center gap-10 py-10 md:grid-cols-2 md:py-16">
        <div>
          <p className="badge-info mb-4"><Icon name="verified" size={14} /> Printed & quality-checked in Kigali</p>
          <h1 className="h-display">{BRAND.tagline}</h1>
          <p className="mt-4 max-w-md text-lg text-slate">Design a T-shirt or mug in minutes, pay with Mobile Money, and we take care of printing, quality checks and delivery.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="#products" className="btn-primary px-5 py-3 text-base"><Icon name="brush" /> Start designing</Link>
            <Link href="/bulk" className="btn-ghost px-5 py-3 text-base">Order for a group</Link>
          </div>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate">
            <li className="flex items-center gap-1.5"><Icon name="payments" size={18} className="text-primary" /> MTN MoMo & Airtel Money</li>
            <li className="flex items-center gap-1.5"><Icon name="local_shipping" size={18} className="text-primary" /> Kigali delivery or pickup</li>
          </ul>
        </div>
        <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-white">
          <Image src="/img/hero.webp" alt="Custom printed products" fill priority sizes="(max-width: 768px) 100vw, 560px" className="object-cover" />
        </div>
      </section>

      <section id="products" className="container-x scroll-mt-20 py-6">
        <h2 className="h-section mb-6">Pick a product</h2>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      </section>

      <section className="container-x py-12">
        <h2 className="h-section mb-6">How it works</h2>
        <ol className="grid gap-4 md:grid-cols-4">
          {[
            ["design_services", "Design it", "Upload your image or add text in our studio. You see exactly where it prints."],
            ["payments", "Pay with MoMo", "Secure Mobile Money checkout. Your price is final, no surprises."],
            ["fact_check", "We print & check", "A trusted local workshop prints it. We quality-check every order before it leaves."],
            ["local_shipping", "Delivered", "Kigali delivery to your door, or free pickup."],
          ].map(([icon, title, text], i) => (
            <li key={title} className="card p-5">
              <Icon name={icon} className="text-primary" size={28} />
              <p className="mt-3 font-semibold">{i + 1}. {title}</p>
              <p className="mt-1 text-sm text-slate">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container-x">
        <div className="card flex flex-col items-start justify-between gap-4 bg-primary p-6 text-white sm:flex-row sm:items-center md:p-8">
          <div>
            <p className="font-brush text-3xl">Need 25+ pieces?</p>
            <p className="mt-1 text-white/80">Staff shirts, school clubs, events, church groups — get a quote for your quantity and date.</p>
          </div>
          <Link href="/bulk" className="btn-accent px-5 py-3">Request a quote</Link>
        </div>
      </section>
    </>
  );
}
