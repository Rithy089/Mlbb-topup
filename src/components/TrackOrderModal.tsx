import { useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ReceiptText,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { formatKhr, formatUsd } from "../config/store";
import { PAYMENT_METHODS } from "../data/games";
import { useI18n } from "../i18n/useI18n";
import { searchOrders } from "../services/orderService";
import type { OrderStatus, TopupOrder } from "../types/topup";

interface TrackOrderModalProps {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
  onNotify: (message: string, variant?: "success" | "info" | "error") => void;
}

export function TrackOrderModal({
  open,
  initialQuery = "",
  onClose,
  onNotify,
}: TrackOrderModalProps) {
  const { t, pick, locale } = useI18n();
  const [query, setQuery] = useState(initialQuery);
  const [orders, setOrders] = useState<TopupOrder[]>(() => searchOrders(initialQuery));
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const handleSearch = (val: string) => {
    setQuery(val);
    setOrders(searchOrders(val));
  };

  const handleCopy = async (orderId: string) => {
    try {
      await navigator.clipboard.writeText(orderId);
      setCopiedId(orderId);
      onNotify(t("toastOrderCopied"), "info");
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      onNotify(orderId, "info");
    }
  };

  const renderStatusBadge = (status: OrderStatus) => {
    if (status === "completed") {
      return (
        <span className="km-badge inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">
          <CheckCircle2 className="h-3 w-3 shrink-0" />
          {t("statusCompleted")}
        </span>
      );
    }
    if (status === "processing") {
      return (
        <span className="km-badge inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-300">
          <Clock className="h-3 w-3 shrink-0" />
          {t("statusProcessing")}
        </span>
      );
    }
    return (
      <span className="km-badge inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-300">
        <XCircle className="h-3 w-3 shrink-0" />
        {t("statusExpired")}
      </span>
    );
  };

  const formatTimestamp = (iso: string) => {
    try {
      return new Intl.DateTimeFormat(locale === "km" ? "km-KH" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(iso));
    } catch {
      return iso;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3.5 sm:p-5 backdrop-blur-md animate-fade-in"
      onClick={onClose}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#0F1626] shadow-2xl animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/[0.08] p-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-400/15 border border-cyan-400/30 text-cyan-300">
              <ReceiptText className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-extrabold text-white">
                {t("trackTitle")}
              </h2>
              <p className="text-xs text-slate-400">{t("trackSubtitle")}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Search Input */}
        <div className="border-b border-white/[0.06] px-5 py-3.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => handleSearch(e.target.value)}
              placeholder={t("trackSearchPlaceholder")}
              className="w-full rounded-xl border border-white/15 bg-[#161F33] py-2.5 pl-10 pr-9 text-sm text-white placeholder:text-slate-400 outline-none focus:border-cyan-400/70"
            />
            {query && (
              <button
                type="button"
                onClick={() => handleSearch("")}
                aria-label="Clear"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Orders List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">
              {t("trackRecentTitle")} ({orders.length})
            </p>
            {query && (
              <button
                type="button"
                onClick={() => handleSearch("")}
                className="text-xs font-semibold text-cyan-300 hover:underline"
              >
                {t("trackShowAll")}
              </button>
            )}
          </div>

          {orders.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-[#151E33] p-8 text-center">
              <p className="text-sm font-bold text-white">{t("trackEmptyTitle")}</p>
              <p className="mt-1 text-xs text-slate-400">{t("trackEmptyDesc")}</p>
              <button
                type="button"
                onClick={() => handleSearch("")}
                className="mt-4 rounded-xl bg-cyan-400/15 border border-cyan-400/35 px-4 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-400/25"
              >
                {t("trackShowAll")}
              </button>
            </div>
          ) : (
            orders.map((order) => {
              const pm = PAYMENT_METHODS.find((m) => m.id === order.paymentMethod);
              const isSample = order.orderId === "KH-2026-ML88";
              return (
                <div
                  key={order.orderId}
                  className="rounded-2xl border border-white/10 bg-[#151E33] p-4 transition hover:border-cyan-400/35"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(order.orderId)}
                        className="inline-flex items-center gap-1.5 font-mono text-xs sm:text-sm font-bold text-cyan-300 hover:text-cyan-200"
                      >
                        <span>{order.orderId}</span>
                        {copiedId === order.orderId ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5 opacity-70" />
                        )}
                      </button>
                      {isSample && (
                        <span className="rounded-md bg-white/[0.07] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                          {t("sampleOrderHint")}
                        </span>
                      )}
                    </div>
                    {renderStatusBadge(order.status)}
                  </div>

                  <div className="mt-3 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-white">{order.gameName}</p>
                      <p className="text-xs font-semibold text-amber-300">
                        {pick(order.packageNameEn, order.packageNameKm)}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">
                        ID: <span className="font-mono text-slate-200">{order.accountDisplay}</span>
                        {order.verifiedNickname ? ` • ${order.verifiedNickname}` : ""}
                      </p>
                    </div>

                    <div className="shrink-0 text-right">
                      <p className="text-sm font-extrabold text-cyan-300">
                        {formatUsd(order.amountUsd)}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {formatKhr(order.amountUsd)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-[11px] text-slate-400">
                    <span>
                      {t("paymentVia")}:{" "}
                      <strong className="text-slate-200">{pm?.name ?? "Bakong KHQR"}</strong>
                    </span>
                    <span>{formatTimestamp(order.createdAt)}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
