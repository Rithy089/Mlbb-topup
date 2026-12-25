import { useEffect, useEffectEvent, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Loader2,
  QrCode,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { formatKhr, formatUsd } from "../config/store";
import { paymentMethodNames } from "../data/games";
import { PaymentMethodLogo } from "./GameArtwork";
import { useI18n } from "../i18n/useI18n";
import {
  confirmDemoPayment,
  submitPaymentSlipRef,
  verifyKhqrPaymentOnDemand,
} from "../services/paymentService";
import { syncOrdersWithBackend } from "../services/orderService";
import { downloadKhqrSlipPng, downloadOrderReceiptPng } from "../lib/slipExporter";
import type {
  GameCatalogItem,
  KhqrPaymentSession,
  TopupOrder,
  TopupPackage,
} from "../types/topup";

interface KhqrPaymentModalProps {
  open: boolean;
  session: KhqrPaymentSession | null;
  game: GameCatalogItem;
  selectedPackage: TopupPackage;
  accountDisplay: string;
  playerIdRaw: string;
  verifiedNickname?: string;
  promoCode?: string;
  discountUsd?: number;
  onClose: () => void;
  onRegenerate: () => void;
  onPaymentCompleted: (order: TopupOrder) => void;
  onOrderExpired: (orderId: string) => void;
  onOpenTrackOrder: (orderId: string) => void;
  onNotify: (message: string, variant?: "success" | "info" | "error") => void;
}

export function KhqrPaymentModal({
  open,
  session,
  game,
  selectedPackage,
  accountDisplay,
  playerIdRaw,
  verifiedNickname,
  promoCode,
  discountUsd = 0,
  onClose,
  onRegenerate,
  onPaymentCompleted,
  onOrderExpired,
  onOpenTrackOrder,
  onNotify,
}: KhqrPaymentModalProps) {
  const { t, pick } = useI18n();
  const [secondsLeft, setSecondsLeft] = useState(() =>
    session ? Math.max(0, Math.ceil((session.expiresAt - Date.now()) / 1000)) : 300
  );
  const [simulating, setSimulating] = useState(false);
  const [checkingBakong, setCheckingBakong] = useState(false);
  const [slipRef, setSlipRef] = useState("");
  const [submittingSlip, setSubmittingSlip] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<TopupOrder | null>(null);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const expiredNotifiedRef = useRef(false);
  const verifyingRef = useRef(false);
  const [needsReview, setNeedsReview] = useState(false);
  const [checkError, setCheckError] = useState(false);
  const stopped = !!completedOrder || needsReview || secondsLeft <= 0;
  const awaitingDelivery = completedOrder?.paymentConfirmed && completedOrder.status === "processing";

  // Generate genuine ISO/IEC 18004 scannable QR code from session payload
  useEffect(() => {
    if (!open || !session) return;
    let cancelled = false;
    QRCode.toDataURL(session.qrPayload, {
      width: 440,
      margin: 2,
      errorCorrectionLevel: "H",
      color: { dark: "#0F172A", light: "#FFFFFF" },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl("");
      });
    return () => {
      cancelled = true;
    };
  }, [open, session]);

  // Count down from the provider's deadline. Never expire a paid order.
  useEffect(() => {
    if (!open || !session || stopped) return;

    const timer = window.setInterval(() => {
      const rem = Math.max(0, Math.ceil((session.expiresAt - Date.now()) / 1000));
      setSecondsLeft(rem);
      if (rem === 0 && !expiredNotifiedRef.current) {
        expiredNotifiedRef.current = true;
        onOrderExpired(session.orderId);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [open, session, stopped, onOrderExpired]);

  const verifyPayment = async (automatic = false) => {
    if (!session || stopped || verifyingRef.current) return;
    verifyingRef.current = true;
    if (!automatic) setCheckingBakong(true);
    try {
      const res = await verifyKhqrPaymentOnDemand(session.orderId, session.paymentToken);
      setCheckError(!res.configured);
      if (res.paid && res.order) {
        setCompletedOrder(res.order);
        onPaymentCompleted(res.order);
        onNotify(t(res.order.status === "completed" ? "toastPaymentSuccess" : "paymentReceived"), "success");
      } else if (res.status === "review") {
        setNeedsReview(true);
      } else if (res.status === "expired") {
        setSecondsLeft(0);
        onOrderExpired(session.orderId);
      } else if (!automatic && res.configured) {
        onNotify(t("paymentNotYetFound"), "info");
      }
    } finally {
      verifyingRef.current = false;
      if (!automatic) setCheckingBakong(false);
    }
  };

  const autoCheck = useEffectEvent(() => verifyPayment(true));
  // Each provider lookup uses quota. Pause in background tabs, check on
  // return from a banking app, and stop automatic retries on API errors.
  useEffect(() => {
    if (!open || !session?.paymentToken || stopped || checkError) return;
    const check = () => {
      if (!document.hidden) void autoCheck();
    };
    const timer = window.setInterval(check, 12_000);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [open, session, stopped, checkError]);

  // A paid receipt can stay open while staff deliver. Poll the order store
  // only, never the payment provider, once a payment has been confirmed.
  useEffect(() => {
    if (!open || !session || (!awaitingDelivery && (session.paymentToken || stopped))) return;

    let cancelled = false;
    const until = Date.now() + 15 * 60_000;
    let timer: number;
    const poll = async () => {
      if (cancelled || Date.now() > until) return;
      if (document.hidden) {
        timer = window.setTimeout(poll, 5000);
        return;
      }
      try {
        const list = await syncOrdersWithBackend(session.orderId);
        const match = list.find((o) => o.orderId === session.orderId);
        if (!cancelled && match && "gameSlug" in match && match.status === "completed") {
          setCompletedOrder(match);
          onPaymentCompleted(match);
          onNotify(t("toastPaymentSuccess"), "success");
          return;
        }
      } catch {
        // Ignore transient poll errors
      }
      if (!cancelled) timer = window.setTimeout(poll, 5000);
    };
    timer = window.setTimeout(poll, 5000);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, session, stopped, awaitingDelivery, onPaymentCompleted, onNotify, t]);

  const [reopenUntil, setReopenUntil] = useState<number | null>(null);
  const [reopenSeconds, setReopenSeconds] = useState(0);
  const dismiss = useEffectEvent(onClose);

  // Keep the original session and payment checks alive while the QR is hidden.
  useEffect(() => {
    if (reopenUntil === null) return;
    if (stopped) {
      dismiss();
      return;
    }
    const tick = () => {
      const remaining = Math.ceil((reopenUntil - Date.now()) / 1000);
      if (remaining <= 0) dismiss();
      else setReopenSeconds(remaining);
    };
    const timer = window.setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [reopenUntil, stopped]);

  if (!open || !session) return null;

  const closeQr = () => {
    const now = Date.now();
    if (stopped || now >= session.expiresAt) return onClose();
    const until = Math.min(now + 30_000, session.expiresAt);
    setReopenSeconds(Math.ceil((until - now) / 1000));
    setReopenUntil(until);
  };

  if (reopenUntil !== null) {
    if (stopped) return null;
    return (
      <button
        type="button"
        onClick={() => {
          if (Date.now() >= reopenUntil) return onClose();
          setReopenUntil(null);
        }}
        className="fixed top-20 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-cyan-300/60 bg-slate-950 px-4 py-3 text-sm font-bold whitespace-nowrap text-cyan-200 shadow-xl hover:bg-slate-900"
      >
        <QrCode className="h-5 w-5" />
        {t("reopenQr")} · {formatUsd(session.amountUsd)}
        <span className="rounded-full bg-cyan-300 px-2 py-0.5 text-xs tabular-nums text-slate-950">
          0:{String(reopenSeconds).padStart(2, "0")}
        </span>
      </button>
    );
  }

  const isExpired = secondsLeft <= 0 && !completedOrder;
  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const paymentName = paymentMethodNames[session.paymentMethod];

  const handleCopyOrderId = async () => {
    try {
      await navigator.clipboard.writeText(session.orderId);
      setCopied(true);
      onNotify(t("toastOrderCopied"), "info");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onNotify(session.orderId, "info");
    }
  };

  const handleDownloadQrPng = async () => {
    if (downloading || isExpired) return;
    setDownloading(true);
    try {
      await downloadKhqrSlipPng(
        session,
        game.shortName,
        selectedPackage.nameEn,
        accountDisplay
      );
      onNotify(t("toastQrDownloaded"), "success");
    } finally {
      setDownloading(false);
    }
  };

  const handleCopyReceiptText = async (order: TopupOrder) => {
    const summary = [
      `✅ ${order.gameName} — ${order.packageNameEn}`,
      `Order ID: ${order.orderId}`,
      `Account: ${order.accountDisplay}${order.verifiedNickname ? ` (${order.verifiedNickname})` : ""}`,
      `Paid: ${formatUsd(order.amountUsd)} (${formatKhr(order.amountUsd)}) via ${paymentName}`,
      `Status: ${order.status.toUpperCase()}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(summary);
      onNotify(t("toastReceiptCopied"), "success");
    } catch {
      onNotify(order.orderId, "info");
    }
  };

  const completeOrderUi = () => {
    const nowIso = new Date().toISOString();
    const finishedOrder: TopupOrder = {
      orderId: session.orderId,
      gameSlug: game.slug,
      gameName: game.name,
      packageId: selectedPackage.id,
      packageNameEn: selectedPackage.nameEn,
      packageNameKm: selectedPackage.nameKm,
      accountDisplay,
      playerIdRaw,
      verifiedNickname,
      paymentMethod: session.paymentMethod,
      promoCode,
      discountUsd,
      amountUsd: session.amountUsd,
      amountKhr: session.amountKhr,
      status: "completed",
      createdAt: nowIso,
      completedAt: nowIso,
    };
    setCompletedOrder(finishedOrder);
    onPaymentCompleted(finishedOrder);
    onNotify(t("toastPaymentSuccess"), "success");
  };

  const handleSubmitSlip = async () => {
    if (submittingSlip || isExpired) return;
    setSubmittingSlip(true);
    try {
      const result = await submitPaymentSlipRef(session.orderId, slipRef.trim() || "BANK-TRANSFER");
      if (!result.submitted) return onNotify(t("paymentCheckError"), "error");
      onNotify(t("slipSubmittedToast"), "success");
      const id = session.orderId;
      onClose();
      onOpenTrackOrder(id);
    } finally {
      setSubmittingSlip(false);
    }
  };

  const handleSimulateSuccess = async () => {
    if (simulating || isExpired) return;
    setSimulating(true);
    try {
      const result = await confirmDemoPayment(session.orderId);
      if (result.paid) completeOrderUi();
      else onNotify(t("paymentCheckError"), "error");
    } finally {
      setSimulating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-3.5 sm:p-5 backdrop-blur-md animate-fade-in"
    >
      <div
        className="relative my-auto w-full max-w-md overflow-hidden rounded-3xl border border-white/15 bg-[#0F1626] shadow-2xl animate-scale-in"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={closeQr}
          aria-label={t("closeQr")}
          className="absolute right-3.5 top-3.5 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white/80 transition hover:bg-black/50 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        {completedOrder ? (
          /* ================= ANIMATED SUCCESS RECEIPT ================= */
          <div className="p-5 sm:p-6">
            <div className="receipt-confetti" aria-hidden="true">
              {Array.from({ length: 24 }, (_, i) => (
                <span key={i} style={{
                  left: `${(i * 37) % 96 + 2}%`,
                  animationDelay: `${(i * 71) % 450}ms`,
                  animationDuration: `${1050 + (i * 113) % 700}ms`,
                }} />
              ))}
            </div>
            <div className="flex flex-col items-center text-center">
              <div className="relative flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/50 text-emerald-300 animate-check-pop">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h2 className="mt-4 font-display text-xl sm:text-2xl font-extrabold text-white">
                {t(awaitingDelivery ? "paymentReceived" : "receiptSuccessTitle")}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">
                {t(awaitingDelivery ? "manualDeliveryPending" : "receiptSuccessSubtitle")}
              </p>
            </div>

            {/* Receipt Details Card */}
            <div className="mt-5 rounded-2xl border border-white/10 bg-[#151E33] p-4 space-y-2.5 text-xs sm:text-sm">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                <span className="text-slate-400">{t("orderIdLabel")}</span>
                <button
                  type="button"
                  onClick={handleCopyOrderId}
                  className="inline-flex items-center gap-1.5 font-mono font-bold text-cyan-300 hover:text-cyan-200"
                >
                  <span>{completedOrder.orderId}</span>
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("receiptGame")}</span>
                <span className="font-semibold text-white text-right">{completedOrder.gameName}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("receiptPackage")}</span>
                <span className="font-semibold text-amber-300 text-right">
                  {pick(completedOrder.packageNameEn, completedOrder.packageNameKm)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("receiptAccount")}</span>
                <span className="font-mono font-semibold text-white text-right">
                  {completedOrder.accountDisplay}
                </span>
              </div>

              {completedOrder.verifiedNickname && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">{t("receiptNickname")}</span>
                  <span className="font-semibold text-emerald-300">
                    {completedOrder.verifiedNickname}
                  </span>
                </div>
              )}

              {completedOrder.promoCode && (completedOrder.discountUsd ?? 0) > 0 && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">{t("promoDiscountLabel")}</span>
                  <span className="font-semibold text-emerald-300">
                    -{formatUsd(completedOrder.discountUsd ?? 0)} ({completedOrder.promoCode})
                  </span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("receiptPayment")}</span>
                <span className="font-semibold text-white">{paymentName}</span>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/[0.08]">
                <span className="text-slate-400">{t("receiptTotal")}</span>
                <div className="text-right">
                  <div className="font-extrabold text-cyan-300">
                    {formatUsd(completedOrder.amountUsd)}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {formatKhr(completedOrder.amountUsd)}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("receiptStatus")}</span>
                <span className="km-badge inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-0.5 text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  {t(completedOrder.status === "completed" ? "statusCompleted" : "statusProcessing")}
                </span>
              </div>
            </div>

            {/* Download & Copy Receipt Actions */}
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  downloadOrderReceiptPng(completedOrder);
                  onNotify(t("toastReceiptDownloaded"), "success");
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-400/10 py-2.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/20"
              >
                <Download className="h-3.5 w-3.5" />
                {t("downloadReceiptPng")}
              </button>
              <button
                type="button"
                onClick={() => handleCopyReceiptText(completedOrder)}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] py-2.5 text-xs font-bold text-slate-200 transition hover:bg-white/10"
              >
                <Copy className="h-3.5 w-3.5" />
                {t("copyReceiptText")}
              </button>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => {
                  const id = completedOrder.orderId;
                  onClose();
                  onOpenTrackOrder(id);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.05] py-2.5 text-xs sm:text-sm font-bold text-white transition hover:bg-white/10"
              >
                <ReceiptText className="h-4 w-4 text-cyan-300" />
                {t("trackThisOrder")}
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-500 py-2.5 text-xs sm:text-sm font-extrabold text-slate-950 transition hover:brightness-110"
              >
                <Sparkles className="h-4 w-4" />
                {t("buyAgain")}
              </button>
            </div>
          </div>
        ) : (
          /* ================= CAMBODIA KHQR PAYMENT SLIP ================= */
          <div>
            {/* Authentic Red KHQR Header */}
            <div className="relative bg-[#E1232E] px-5 pt-5 pb-6 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 items-center rounded-md bg-white px-2 py-1 shadow-sm">
                  <img
                    src="/images/payments/khqr.webp"
                    alt="KHQR"
                    decoding="async"
                    className="h-3.5 w-auto object-contain"
                  />
                </div>
                <span className="text-[11px] font-bold tracking-wider text-rose-100 uppercase">
                  {t("khqrHeaderTag")}
                </span>
              </div>

              <div className="mt-3 flex items-end justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-100/90">
                    {session.merchantName}
                  </p>
                  <p className="mt-0.5 font-display text-2xl sm:text-3xl font-black tracking-tight">
                    {formatUsd(session.amountUsd)}
                  </p>
                  <p className="text-xs font-semibold text-rose-100">
                    ≈ {formatKhr(session.amountUsd)}
                  </p>
                </div>

                {/* Live Countdown Badge */}
                <div
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold ${
                    secondsLeft <= 60
                      ? "bg-amber-300 text-slate-950"
                      : "bg-black/25 text-white"
                  }`}
                >
                  <Clock className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {t("expiresIn")} {mins}:{secs}
                  </span>
                </div>
              </div>

              {/* Iconic KHQR Slanted Corner Accent */}
              <div className="pointer-events-none absolute -bottom-3 right-0 h-6 w-12 bg-[#0F1626] [clip-path:polygon(100%_0,0_100%,100%_100%)]" />
            </div>

            <div className="p-5 space-y-4">
              {session.paymentToken && !isExpired && !needsReview && (
                <p className="text-center text-xs font-semibold text-amber-300">{t("liveTestWarning")}</p>
              )}
              {/* Order ID & Copy Row */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#151E33] px-3.5 py-2.5 text-xs">
                <div>
                  <p className="text-slate-400">{t("orderIdLabel")}</p>
                  <p className="font-mono font-bold text-white">{session.orderId}</p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyOrderId}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/30 bg-cyan-400/10 px-2.5 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-400/20"
                >
                  {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? t("copied") : t("copyOrderId")}
                </button>
              </div>

              {/* White KHQR Card + Real Scannable QR Code */}
              <div className="relative mx-auto flex max-w-[272px] flex-col items-center rounded-2xl bg-white p-4 text-slate-900 shadow-lg">
                {needsReview ? (
                  <p className="text-sm font-semibold text-rose-700">{t("paymentReview")}</p>
                ) : isExpired ? (
                  <div className="flex h-[220px] flex-col items-center justify-center text-center px-3">
                    <p className="text-base font-extrabold text-rose-600">{t("expiredTitle")}</p>
                    <p className="mt-1.5 text-xs text-slate-600">{t(session.paymentToken ? "liveExpiredDesc" : "expiredDesc")}</p>
                    <button
                      type="button"
                      onClick={onRegenerate}
                      className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#E1232E] px-4 py-2 text-xs font-bold text-white hover:bg-[#B81922]"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      {t("regenerateQr")}
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="w-full flex items-center justify-between gap-2 text-[11px] font-bold text-slate-500 pb-2 border-b border-dashed border-slate-300">
                      <span className="truncate">{session.merchantName}</span>
                      <PaymentMethodLogo methodId={session.paymentMethod} size="sm" />
                    </div>

                    <div className="relative mt-3 flex h-[212px] w-[212px] items-center justify-center">
                      {qrDataUrl ? (
                        <img
                          src={qrDataUrl}
                          alt={`KHQR code for ${session.orderId}`}
                          className="h-full w-full rounded-lg"
                        />
                      ) : (
                        <Loader2 className="h-8 w-8 animate-spin text-slate-400" />
                      )}
                      {/* Center KHQR USD Emblem */}
                      <div className="pointer-events-none absolute flex h-10 w-10 items-center justify-center rounded-full bg-white p-1 shadow">
                        <div className="flex h-full w-full items-center justify-center rounded-full bg-[#E1232E] font-display text-sm font-black text-white">
                          $
                        </div>
                      </div>
                    </div>

                    <p className="mt-2 text-center text-[11px] font-medium text-slate-600">
                      {t("khqrScanPrompt")}
                    </p>
                  </>
                )}
              </div>

              {/* Compact Order Context */}
              <div className="flex items-center justify-between text-xs text-slate-300 px-1">
                <span className="truncate">
                  {game.shortName} • {pick(selectedPackage.nameEn, selectedPackage.nameKm)}
                </span>
                <span className="shrink-0 font-mono text-cyan-300">{accountDisplay}</span>
              </div>

              {/* Action Buttons */}
              <div className="space-y-2.5 pt-1">
                {checkError && <p role="alert" className="text-sm text-amber-300">{t("paymentCheckError")}</p>}
                {session.canAutoVerify && !needsReview && (
                  <button
                    type="button"
                    disabled={checkingBakong || isExpired}
                    onClick={() => void verifyPayment()}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#E1232E] to-rose-500 py-3 text-sm font-extrabold text-white shadow-lg shadow-rose-500/25 transition hover:brightness-110 disabled:opacity-50"
                  >
                    {checkingBakong ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{t("verifyingKhqrBtn")}</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-5 w-5" />
                        <span>{t("verifyKhqrBtn")}</span>
                      </>
                    )}
                  </button>
                )}

                {(session.allowDemoSimulate ?? session.mode !== "live-khqr") && (
                  <button
                    type="button"
                    disabled={simulating || isExpired}
                    onClick={handleSimulateSuccess}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {simulating ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        <span>{t("simulatingPayment")}</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-5 w-5" />
                        <span>{t("simulatePayment")}</span>
                      </>
                    )}
                  </button>
                )}

                {/* Manual Bank Ref / Slip Submission for $0 Telegram Admin Approval */}
                {!isExpired && !session.paymentToken && (
                  <div className="rounded-xl border border-white/10 bg-[#151E33] p-2.5">
                    <p className="text-[11px] font-semibold text-slate-300 mb-1.5">
                      {t("slipSubmitTitle")}
                    </p>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={slipRef}
                        onChange={(e) => setSlipRef(e.target.value)}
                        placeholder={t("slipRefPlaceholder")}
                        className="flex-1 min-w-0 rounded-lg border border-white/10 bg-[#0B0F19] px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400/60"
                      />
                      <button
                        type="button"
                        disabled={submittingSlip}
                        onClick={handleSubmitSlip}
                        className="shrink-0 rounded-lg bg-cyan-400/20 border border-cyan-400/40 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-400/30 disabled:opacity-50"
                      >
                        {submittingSlip ? "..." : t("slipSubmitBtn")}
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isExpired || needsReview || downloading}
                    onClick={handleDownloadQrPng}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.04] py-2.5 text-xs sm:text-sm font-bold text-slate-100 transition hover:bg-white/10 disabled:opacity-40"
                  >
                    {downloading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-cyan-300" />
                    ) : (
                      <Download className="h-4 w-4 text-cyan-300" />
                    )}
                    {t("downloadQr")}
                  </button>
                  <button
                    type="button"
                    onClick={closeQr}
                    className="inline-flex items-center justify-center rounded-xl border border-white/10 bg-transparent py-2.5 text-xs sm:text-sm font-semibold text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
                  >
                    {t("closeQr")}
                  </button>
                </div>
              </div>

              {!needsReview && !checkError && !isExpired && <p className="text-center text-[11px] text-slate-400">
                {(session.allowDemoSimulate ?? session.mode !== "live-khqr")
                  ? t("demoNotice")
                  : t("waitingForPaymentLive")}
              </p>}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
