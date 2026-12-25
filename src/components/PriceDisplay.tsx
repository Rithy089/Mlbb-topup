import { formatUsd } from "../config/store";

interface PriceDisplayProps {
  usd: number;
  size?: "sm" | "md" | "lg";
  align?: "left" | "right";
  className?: string;
}

export function PriceDisplay({
  usd,
  size = "md",
  align = "left",
  className = "",
}: PriceDisplayProps) {
  const alignClass = align === "right" ? "items-end text-right" : "items-start text-left";

  const primaryClass =
    size === "lg"
      ? "text-xl sm:text-2xl font-extrabold text-cyan-300 tracking-tight"
      : size === "md"
        ? "text-base sm:text-lg font-bold text-cyan-300"
        : "text-sm font-bold text-cyan-300";

  return (
    <div className={`flex flex-col leading-tight ${alignClass} ${className}`}>
      <span className={primaryClass}>{formatUsd(usd)}</span>
    </div>
  );
}
