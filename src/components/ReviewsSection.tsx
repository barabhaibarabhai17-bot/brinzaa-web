"use client";

import React, { useState } from "react";
import { MessageSquarePlus, Star, CheckCircle2 } from "lucide-react";
import type { Product, Review } from "@/types";
import { formatDate } from "@/lib/format";

import { submitReviewFS } from "@/lib/firestoreStore";

interface ReviewsSectionProps {
  reviews: Review[];
  products: Product[];
}

export function ReviewsSection({ reviews, products }: ReviewsSectionProps) {
  const [formOpen, setFormOpen] = useState(false);
  const [productId, setProductId] = useState(products[0]?.id || "");
  const [authorName, setAuthorName] = useState("");
  const [city, setCity] = useState("");
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState("");
  const [comment, setComment] = useState("");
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
      const res = await fetch("/api/reviews", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product_id: productId || products[0]?.id,
          author_name: authorName,
          city,
          rating,
          title,
          comment,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: data.error || "Could not submit your review.",
        });
      } else {
        try {
          await submitReviewFS({
            id: `rev-${Date.now()}`,
            product_id: productId || products[0]?.id || "prod-brinzaa-washing-powder",
            author_name: authorName.trim(),
            city: city.trim(),
            rating,
            title: title.trim(),
            comment: comment.trim(),
          });
        } catch (cloudErr) {
          console.error("Cloud review backup error:", cloudErr);
        }
        setFeedback({
          type: "success",
          text:
            data.message ||
            "Thank you! Your review has been submitted for approval.",
        });
        setAuthorName("");
        setCity("");
        setTitle("");
        setComment("");
        setRating(5);
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Network error. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="bg-white py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#167BC0]">
              Customer Feedback
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#102B50] sm:text-4xl">
              Customer Reviews
            </h2>
            <p className="mt-2 max-w-xl text-sm text-[#64748B]">
              We publish only genuine customer reviews after verification by the
              BRINZAA team.
            </p>
          </div>
          {products.length > 0 && (
            <button
              type="button"
              onClick={() => setFormOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-full border border-[#102B50] px-5 py-2.5 text-sm font-bold text-[#102B50] transition hover:bg-[#102B50] hover:text-white"
            >
              <MessageSquarePlus className="h-4 w-4" />
              {formOpen ? "Close Form" : "Write a Review"}
            </button>
          )}
        </div>

        {/* Review submission form */}
        {formOpen && (
          <form
            onSubmit={handleSubmit}
            className="mt-8 rounded-3xl border border-slate-200 bg-[#F4F9FC] p-6 sm:p-8"
          >
            <h3 className="text-lg font-bold text-[#102B50]">
              Share Your Experience
            </h3>
            <p className="mt-1 text-xs text-[#64748B]">
              Reviews are reviewed by an administrator before appearing publicly
              to keep feedback authentic.
            </p>

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                  Product
                </label>
                <select
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                  Your Rating
                </label>
                <div className="flex items-center gap-1.5 pt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      aria-label={`Rate ${star} out of 5`}
                      className="rounded-lg p-1"
                    >
                      <Star
                        className={`h-6 w-6 transition ${
                          star <= rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-slate-300"
                        }`}
                      />
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                  Full Name *
                </label>
                <input
                  required
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="e.g. Ayesha Khan"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                  City (optional)
                </label>
                <input
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g. Lahore"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                  Review Title (optional)
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Short summary of your experience"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-bold text-[#172B49]">
                  Your Review *
                </label>
                <textarea
                  required
                  rows={3}
                  minLength={10}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share honest feedback about your experience with BRINZAA..."
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm outline-none focus:border-[#167BC0]"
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
              className="mt-5 rounded-full bg-[#102B50] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#167BC0] disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Review for Approval"}
            </button>
          </form>
        )}

        {/* Approved reviews grid OR clean honest empty state */}
        {reviews.length === 0 ? (
          <div className="mt-10 rounded-3xl border border-dashed border-slate-200 bg-[#F4F9FC]/60 px-6 py-14 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white text-[#167BC0] shadow-sm">
              <Star className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-[#102B50]">
              No published reviews yet
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-[#64748B]">
              We never display fabricated ratings or sample testimonials. Once
              verified customers share their feedback and it is approved by our
              team, it will appear right here.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {reviews.map((review) => (
              <article
                key={review.id}
                className="flex flex-col rounded-3xl border border-slate-100 bg-[#F4F9FC]/50 p-6"
              >
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((s) => (
                    <Star
                      key={s}
                      className={`h-4 w-4 ${
                        s <= review.rating
                          ? "fill-amber-400 text-amber-400"
                          : "text-slate-200"
                      }`}
                    />
                  ))}
                </div>
                {review.title && (
                  <h3 className="mt-3 text-base font-bold text-[#102B50]">
                    {review.title}
                  </h3>
                )}
                <p className="mt-2 flex-1 text-sm leading-relaxed text-[#64748B]">
                  {review.comment}
                </p>
                <div className="mt-5 border-t border-slate-200/70 pt-3 text-xs text-[#64748B]">
                  <span className="font-bold text-[#102B50]">
                    {review.author_name}
                  </span>
                  {review.city ? ` • ${review.city}` : ""} •{" "}
                  {formatDate(review.created_at)}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
