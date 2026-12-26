import { AlertCircle } from "lucide-react";

interface StorefrontDataNoticeProps {
  title?: string;
  message: string;
  className?: string;
}

export function StorefrontDataNotice({
  title = "Store data temporarily unavailable",
  message,
  className = "",
}: StorefrontDataNoticeProps) {
  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-5 py-4 text-sm text-[#172B49] ${className}`}
    >
      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
      <div>
        <p className="font-semibold text-[#102B50]">{title}</p>
        <p className="mt-0.5 text-xs leading-relaxed text-[#5C6E84] sm:text-sm">
          {message}
        </p>
      </div>
    </div>
  );
}
