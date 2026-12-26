"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Mail } from "lucide-react";

import { subscribeNewsletterFS } from "@/lib/firestoreStore";

export function NewsletterSection() {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!consent) {
      setFeedback({
        type: "error",
        text: "Please accept the Privacy Policy consent box to subscribe.",
      });
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch("/api/newsletter", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, consent }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to subscribe." });
      } else {
        try {
          await subscribeNewsletterFS(email);
        } catch (cloudErr) {
          console.error("Cloud newsletter backup error:", cloudErr);
        }
        setFeedback({ type: "success", text: data.message });
        setEmail("");
        setConsent(false);
      }
    } catch {
      setFeedback({ type: "error", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-[#F4F9FC] py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-[2rem] bg-[#102B50] px-6 py-12 text-center text-white shadow-xl sm:px-12 sm:py-16">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#167BC0]/30 text-[#28A9E8]">
            <Mail className="h-6 w-6" />
          </div>
          <h2 className="mt-5 text-2xl font-extrabold tracking-tight sm:text-3xl">
            Stay Updated With BRINZAA
          </h2>
          <p className="mx-auto mt-2.5 max-w-lg text-sm text-slate-300">
            Receive occasional announcements about new pack sizes, future
            home-care launches, and official store updates.
          </p>

          <form onSubmit={handleSubmit} className="mx-auto mt-8 max-w-md">
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email address"
                className="flex-1 rounded-full border border-white/15 bg-white/10 px-5 py-3 text-sm text-white placeholder-slate-300 outline-none transition focus:border-[#28A9E8] focus:bg-white/15"
              />
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#28A9E8] px-6 py-3 text-sm font-bold text-[#102B50] transition hover:bg-white disabled:opacity-60"
              >
                {submitting ? "Saving..." : "Subscribe"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>

            <label className="mt-4 flex cursor-pointer items-start justify-center gap-2 text-left text-xs text-slate-300">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 rounded border-white/30 accent-[#28A9E8]"
              />
              <span>
                I agree to receive email updates from BRINZAA in accordance with
                the{" "}
                <Link
                  href="/privacy"
                  className="font-semibold text-[#28A9E8] underline hover:text-white"
                >
                  Privacy Policy
                </Link>
                . You can unsubscribe at any time.
              </span>
            </label>

            {feedback && (
              <div
                className={`mt-4 inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold ${
                  feedback.type === "success"
                    ? "bg-emerald-500/20 text-emerald-200"
                    : "bg-rose-500/20 text-rose-200"
                }`}
              >
                {feedback.type === "success" && (
                  <CheckCircle2 className="h-3.5 w-3.5" />
                )}
                {feedback.text}
              </div>
            )}
          </form>
        </div>
      </div>
    </section>
  );
}
