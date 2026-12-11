import Link from "next/link";
export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center bg-ivory p-6 text-center">
      <div>
        <p className="font-brush text-6xl text-primary">404</p>
        <p className="mt-2 text-slate">We couldn’t find that page.</p>
        <Link href="/" className="btn-primary mt-6">Go home</Link>
      </div>
    </div>
  );
}
