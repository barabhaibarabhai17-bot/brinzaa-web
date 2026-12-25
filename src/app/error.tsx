"use client";

import React from "react";
import Link from "next/link";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#167BC0]">
        Something Went Wrong
      </p>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-4xl">
        We Hit a Temporary Issue
      </h1>
      <p className="mt-3 max-w-md text-sm text-[#64748B]">
        Please try again or return to the homepage.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-full bg-[#102B50] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#167BC0]"
        >
          Try Again
        </button>
        <Link
          href="/"
          className="rounded-full border border-slate-200 bg-white px-7 py-3 text-sm font-bold text-[#102B50] transition hover:border-[#167BC0]"
        >
          Go Home
        </Link>
      </div>
    </div>
  );
}
