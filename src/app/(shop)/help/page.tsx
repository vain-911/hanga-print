import { BRAND } from "@/lib/config";
export const metadata = { title: "Help & policies" };

const FAQ: [string, string][] = [
  ["How long does it take?", "Most orders are printed in 1–3 working days after payment, then delivered in Kigali the same or next day. You’ll get SMS updates at each step."],
  ["How do I pay?", "With MTN Mobile Money or Airtel Money. After you place the order you get a prompt on your phone — enter your PIN to approve. Your order starts only after payment is confirmed."],
  ["Will I see a proof before printing?", "You approve your design preview at checkout, so most orders go straight to print. If our team spots a problem — for example a blurry image or text close to the edge — we’ll send you a proof to approve first. Group orders always get a proof."],
  ["Who prints my order?", `${BRAND.name} works with trusted local print workshops. We manage the whole order and check quality before anything leaves, so you only ever deal with us.`],
  ["What images print best?", "High-resolution PNG files with a transparent background. Photos from a phone camera work well; small images saved from social media may look blurry — the studio warns you if so."],
  ["Can I order 25 or more?", "Yes — use the group order form for a quote with better unit prices."],
];

export default function HelpPage() {
  return (
    <div className="container-x max-w-3xl py-10">
      <h1 className="h-display">Help</h1>
      <section className="mt-8 space-y-3">
        {FAQ.map(([q, a]) => (
          <details key={q} className="card group p-4">
            <summary className="cursor-pointer list-none font-semibold">{q}</summary>
            <p className="mt-2 text-sm leading-relaxed text-slate">{a}</p>
          </details>
        ))}
      </section>

      <section id="policies" className="mt-12 scroll-mt-24 space-y-6 text-sm leading-relaxed">
        <h2 className="h-section">Our quality promise & policies</h2>
        <p className="rounded-xl bg-accent-container p-3 text-xs text-accent-on">Draft policy text for the MVP — to be reviewed before public launch.</p>
        <div><h3 className="font-semibold">Quality promise</h3><p className="text-slate">Every order is checked before dispatch. If your item arrives damaged, misprinted, or different from the design you approved, contact us within 7 days with a photo and we’ll reprint it or refund you.</p></div>
        <div><h3 className="font-semibold">Changes & cancellations</h3><p className="text-slate">Because every item is made for you, orders can be cancelled for a full refund only before printing starts. After that we can’t cancel, but we’ll always fix our own mistakes.</p></div>
        <div><h3 className="font-semibold">What we can’t reprint for free</h3><p className="text-slate">Spelling mistakes or low-quality images that were in the design you approved, and small colour differences between your screen and the printed product.</p></div>
        <div><h3 className="font-semibold">Delivery</h3><p className="text-slate">We deliver within Kigali (Gasabo, Kicukiro, Nyarugenge) for a flat fee, or you can collect for free. If nobody is available at delivery, we’ll call to rearrange.</p></div>
        <div><h3 className="font-semibold">Your artwork</h3><p className="text-slate">You confirm you own or have permission to use the artwork you upload. We don’t print hateful, illegal or trademark-infringing designs. Your files are stored privately and only shared with the workshop producing your order.</p></div>
        <div><h3 className="font-semibold">Privacy</h3><p className="text-slate">We keep your name, phone number and address to process and deliver your order and send you order updates by SMS. We don’t sell your data. Contact us to access or delete your information.</p></div>
        <p className="text-slate">Questions? WhatsApp {BRAND.supportPhone}.</p>
      </section>
    </div>
  );
}
