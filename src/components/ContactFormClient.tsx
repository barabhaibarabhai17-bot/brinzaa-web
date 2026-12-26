"use client";

import React, { useState } from "react";
import { CheckCircle2, Send } from "lucide-react";

import { submitContactFS } from "@/lib/firestoreStore";

export function ContactFormClient() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "error", text: data.error || "Failed to send." });
      } else {
        try {
          await submitContactFS({
            id: `msg-${Date.now()}`,
            name: name.trim(),
            email: email.trim(),
            phone: phone.trim(),
            subject: subject.trim(),
            message: message.trim(),
            created_at: new Date().toISOString(),
          });
        } catch (cloudErr) {
          console.error("Cloud contact backup error:", cloudErr);
        }
        setFeedback({ type: "success", text: data.message });
        setName("");
        setEmail("");
        setPhone("");
        setSubject("");
        setMessage("");
      }
    } catch {
      setFeedback({ type: "error", text: "Network error. Please try again." });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm sm:p-8"
    >
      <h2 className="text-xl font-bold text-[#102B50]">Send Us a Message</h2>
      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
            Full Name *
          </label>
          <input
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your full name"
            className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
            Email Address *
          </label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
            Mobile Number (optional)
          </label>
          <input
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="03XX-XXXXXXX"
            className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
          />
        </div>
        <div>
          <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
            Subject (optional)
          </label>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Order / Product Inquiry"
            className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
          />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
            Message *
          </label>
          <textarea
            required
            minLength={10}
            rows={4}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="How can we help you?"
            className="w-full rounded-xl border border-slate-200 bg-[#F4F9FC]/60 px-4 py-3 text-sm outline-none focus:border-[#167BC0] focus:bg-white"
          />
        </div>
      </div>

      {feedback && (
        <div
          className={`mt-4 flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium ${
            feedback.type === "success"
              ? "bg-emerald-50 text-emerald-800"
              : "bg-rose-50 text-rose-800"
          }`}
        >
          {feedback.type === "success" && (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          {feedback.text}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="mt-6 inline-flex items-center gap-2 rounded-full bg-[#102B50] px-7 py-3.5 text-sm font-bold text-white transition hover:bg-[#167BC0] disabled:opacity-60"
      >
        <Send className="h-4 w-4" />
        {submitting ? "Sending..." : "Send Message"}
      </button>
    </form>
  );
}
