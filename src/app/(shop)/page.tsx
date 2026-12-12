import Link from "next/link";
import Image from "next/image";
import { listProducts } from "@/lib/data";
import { ProductCard } from "@/components/ProductCard";
import { Icon } from "@/components/Icon";
import { FirstVisitWelcome } from "@/components/shop/FirstVisitWelcome";
import { getCustomerSession } from "@/lib/session";

export default async function Home() {
  const [products, session] = await Promise.all([listProducts(), getCustomerSession()]);
  return (
    <>
      {!session && <FirstVisitWelcome />}
      <section className="mx-auto max-w-[1440px] md:px-8 md:pt-6 lg:px-14 xl:px-20">
        <div className="grid overflow-hidden bg-deep text-white md:grid-cols-[48fr_52fr] md:rounded-[16px]">
          <div className="flex flex-col justify-center gap-4 px-5 pb-7 pt-7 sm:px-8 lg:gap-5 lg:px-11 lg:py-10">
            <h1 className="text-[clamp(2.3rem,11vw,2.75rem)] font-bold leading-[1.04] tracking-[-0.025em] md:text-[clamp(2.25rem,5.05vw,4.5625rem)]">
              Make it yours.<br />Print it in Kigali.
            </h1>
            <p className="max-w-[470px] text-base leading-snug text-on-deep lg:text-[19px]">Add your artwork or text to a T-shirt or mug. Preview it online, pay with Mobile Money, and choose delivery or pickup.</p>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <Link href="#products" className="btn bg-white text-deep hover:bg-on-deep">Start designing</Link>
              <Link href="/bulk" className="btn px-1 text-white hover:underline">Group orders</Link>
            </div>
          </div>
          <div className="relative h-[252px] md:h-auto md:min-h-[365px] xl:min-h-[440px]">
            <Image src="/img/hero.webp" alt="Custom printed T-shirt and mug beside their packaging" fill priority sizes="(max-width: 767px) 100vw, 52vw" className="object-cover" />
          </div>
        </div>
      </section>
      <div className="bg-surface">
        <ul className="container-x flex flex-wrap gap-x-5 gap-y-2 py-4 text-[13px] font-medium text-slate sm:gap-x-8 sm:text-[15px]">
          <li className="flex items-center gap-1.5"><Icon name="local_shipping" size={18} className="text-primary" /> Kigali delivery or pickup</li>
          <li className="flex items-center gap-1.5"><Icon name="smartphone" size={18} className="text-primary" /> Mobile Money</li>
        </ul>
      </div>
      <section id="products" className="container-x scroll-mt-5 pb-8 pt-7 md:pb-12 md:pt-9">
        <h2 className="h-section mb-5">Choose what to print</h2>
        {products.length ? (
          <div className="grid gap-4 md:grid-cols-2 lg:gap-6">
            {products.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        ) : <p className="text-slate">There are no products available to print right now.</p>}
      </section>
    </>
  );
}
