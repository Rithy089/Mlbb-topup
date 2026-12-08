import { formatKhr, formatUsd } from "../config/store";
import { useI18n } from "../i18n/useI18n";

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
  const { currencyMode } = useI18n();

  const alignClass = align === "right" ? "items-end text-right" : "items-start text-left";

  const primaryClass =
    size === "lg"
      ? "text-xl sm:text-2xl font-extrabold text-cyan-300 tracking-tight"
      : size === "md"
        ? "text-base sm:text-lg font-bold text-cyan-300"
        : "text-sm font-bold text-cyan-300";

  const secondaryClass =
    size === "lg"
      ? "text-xs sm:text-sm font-medium text-amber-300/90"
      : "text-[11px] sm:text-xs font-medium text-slate-400";

  if (currencyMode === "usd") {
    return (
      <div className={`flex flex-col ${alignClass} ${className}`}>
        <span className={primaryClass}>{formatUsd(usd)}</span>
      </div>
    );
  }

  if (currencyMode === "khr") {
    return (
      <div className={`flex flex-col ${alignClass} ${className}`}>
        <span className={primaryClass}>{formatKhr(usd)}</span>
      </div>
    );
  }

  return (
    <div className={`flex flex-col leading-tight ${alignClass} ${className}`}>
      <span className={primaryClass}>{formatUsd(usd)}</span>
      <span className={secondaryClass}>{formatKhr(usd)}</span>
    </div>
  );
}
