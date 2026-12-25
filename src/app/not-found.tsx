import Link from "next/link";
import { ArrowLeft, ShoppingBag } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#167BC0]">
        Error 404
      </p>
      <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-[#102B50] sm:text-5xl">
        Page Not Found
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-[#64748B]">
        The page you are looking for may have moved or no longer exists. Return
        to the BRINZAA store to continue shopping.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-full bg-[#102B50] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#167BC0]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Home
        </Link>
        <Link
          href="/shop"
          className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-7 py-3 text-sm font-bold text-[#102B50] transition hover:border-[#167BC0]"
        >
          <ShoppingBag className="h-4 w-4" />
          Browse Shop
        </Link>
      </div>
    </div>
  );
}
