"use client";

import React, { useEffect, useState } from "react";
import { ArrowUp, MessageCircle } from "lucide-react";

interface FloatingActionsProps {
  whatsappNumber: string;
}

export function FloatingActions({ whatsappNumber }: FloatingActionsProps) {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 360);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const cleanWa = whatsappNumber.replace(/[^0-9]/g, "");
  const waHref = cleanWa
    ? `https://wa.me/${cleanWa}?text=${encodeURIComponent(
        "Hello BRINZAA, I would like assistance with an order or product inquiry."
      )}`
    : null;

  return (
    <div className="fixed bottom-[80px] right-4 z-30 flex flex-col items-center gap-2.5 md:bottom-6 md:right-6">
      {showTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="Back to top"
          className="flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white text-[#102B50] shadow-lg transition hover:-translate-y-0.5 hover:bg-[#102B50] hover:text-white"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {waHref && (
        <a
          href={waHref}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat on WhatsApp"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 transition hover:-translate-y-0.5 hover:bg-emerald-700"
        >
          <MessageCircle className="h-6 w-6" />
        </a>
      )}
    </div>
  );
}
