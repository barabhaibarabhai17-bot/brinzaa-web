import React from "react";

interface BrinzaaLogoProps {
  variant?: "light" | "dark";
  showMarkOnly?: boolean;
  className?: string;
}

/**
 * Original BRINZAA brand mark & wordmark.
 * - `light`: dark navy wordmark for white/light backgrounds.
 * - `dark`: pure white wordmark for navy/dark backgrounds.
 * Abstract emblem inspired by clean water movement and crisp freshness.
 */
export function BrinzaaLogo({
  variant = "light",
  showMarkOnly = false,
  className = "",
}: BrinzaaLogoProps) {
  const isDark = variant === "dark";
  const textColor = isDark ? "#FFFFFF" : "#102B50";
  const subColor = isDark ? "#93C5FD" : "#167BC0";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width="36"
        height="36"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          width="64"
          height="64"
          rx="16"
          fill={isDark ? "#167BC0" : "#102B50"}
        />
        <path
          d="M15 39C20 27.5 29.5 20.5 45 19.5C38.5 27 33.5 34.2 29.2 44.2C24.2 41.2 19.6 40 15 39Z"
          fill="#28A9E8"
        />
        <path
          d="M21.5 45.5C27 36.2 35 29.8 49 28.8C44.8 36 40.5 42.2 35.2 48.2C30.4 46.7 25.8 46.1 21.5 45.5Z"
          fill="#FFFFFF"
          fillOpacity="0.96"
        />
        <circle cx="44.5" cy="17.5" r="3.5" fill="#FFFFFF" />
      </svg>

      {!showMarkOnly && (
        <span className="flex flex-col leading-none">
          <span
            className="text-[20px] font-extrabold tracking-[0.14em]"
            style={{ color: textColor }}
          >
            BRINZAA
          </span>
          <span
            className="mt-1 text-[8.5px] font-semibold tracking-[0.26em] uppercase"
            style={{ color: subColor }}
          >
            Home Care
          </span>
        </span>
      )}
    </span>
  );
}
