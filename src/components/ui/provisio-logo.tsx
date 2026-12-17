import React from "react";
import { cn } from "@/lib/utils";

export function ProvisioLogo({
  className,
  showText = true,
  size = "md",
}: {
  className?: string;
  showText?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  const iconSizes = {
    sm: "h-7 w-7",
    md: "h-8 w-8",
    lg: "h-10 w-10",
  };
  const textSizes = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-xl",
  };

  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(iconSizes[size], "shrink-0")}
        aria-hidden="true"
      >
        <rect
          width="36"
          height="36"
          rx="9"
          className="fill-zinc-950 dark:fill-white"
        />
        <path
          d="M18 7L27 11V17.5C27 23.1 23.15 28.25 18 29.8C12.85 28.25 9 23.1 9 17.5V11L18 7Z"
          className="stroke-white dark:stroke-zinc-950"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path
          d="M14.2 18.2L16.8 20.8L22.2 15.2"
          stroke="#3B82F6"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showText && (
        <span
          className={cn(
            "font-semibold tracking-tight text-zinc-950 dark:text-white",
            textSizes[size]
          )}
        >
          Provisio
        </span>
      )}
    </div>
  );
}
