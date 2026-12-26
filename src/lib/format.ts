export function formatPkr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `PKR ${safe.toLocaleString("en-PK")}`;
}

export function formatDate(isoString: string): string {
  try {
    return new Intl.DateTimeFormat("en-PK", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(isoString));
  } catch {
    return isoString;
  }
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BRZ-${y}${m}${d}-${rand}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

export function normalizePakistanPhone(phone: string): string {
  return phone.replace(/[\s()-]/g, "").trim();
}

export const PAKISTAN_PROVINCES = [
  "Punjab",
  "Sindh",
  "Khyber Pakhtunkhwa",
  "Balochistan",
  "Islamabad Capital Territory",
  "Gilgit-Baltistan",
  "Azad Jammu & Kashmir",
] as const;

export const ORDER_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending",
    className: "bg-amber-50 text-amber-800 border-amber-200",
  },
  confirmed: {
    label: "Confirmed",
    className: "bg-sky-50 text-sky-800 border-sky-200",
  },
  processing: {
    label: "Processing",
    className: "bg-blue-50 text-blue-800 border-blue-200",
  },
  shipped: {
    label: "Shipped",
    className: "bg-indigo-50 text-indigo-800 border-indigo-200",
  },
  delivered: {
    label: "Delivered",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  cancelled: {
    label: "Cancelled",
    className: "bg-rose-50 text-rose-800 border-rose-200",
  },
};

export const PAYMENT_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  pending: {
    label: "Pending",
    className: "bg-slate-100 text-slate-700 border-slate-200",
  },
  paid: {
    label: "Paid",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  failed: {
    label: "Failed",
    className: "bg-rose-50 text-rose-800 border-rose-200",
  },
  refunded: {
    label: "Refunded",
    className: "bg-purple-50 text-purple-800 border-purple-200",
  },
};

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cod: "Cash on Delivery (COD)",
  jazzcash: "JazzCash Transfer",
  easypaisa: "EasyPaisa Transfer",
  bank_transfer: "Bank Transfer",
  online: "Online Card / Gateway",
};

export function makeTrackingKey(orderNumber: string, phone: string): string {
  const num = orderNumber.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "");
  const cleanPhone = normalizePakistanPhone(phone)
    .replace(/^\+92/, "0")
    .replace(/[^0-9]/g, "");
  return `${num}_${cleanPhone}`;
}
