import { useEffect, useMemo, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Check,
  CheckCircle2,
  Flame,
  HelpCircle,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { getGameBySlug, PAYMENT_METHODS } from "../data/games";
import { useI18n } from "../i18n/useI18n";
import { GameArtwork, PackageIcon } from "../components/GameArtwork";
import { PriceDisplay } from "../components/PriceDisplay";
import { HowToFindIdModal } from "../components/HowToFindIdModal";
import { KhqrPaymentModal } from "../components/KhqrPaymentModal";
import {
  formatAccountDisplay,
  validateAccountInputs,
  verifyGameAccount,
} from "../services/gameVerificationService";
import { createKhqrPaymentSession } from "../services/paymentService";
import { saveOrder, updateOrderStatus } from "../services/orderService";
import { usdToKhr } from "../config/store";
import type {
  AccountInputValues,
  GameCatalogItem,
  KhqrPaymentSession,
  PackageTag,
  PaymentMethodId,
  PlayerVerificationResult,
  TopupOrder,
  TopupPackage,
} from "../types/topup";

interface GameTopupPageProps {
  onOpenTrackOrder: (orderId?: string) => void;
  onNotify: (message: string, variant?: "success" | "info" | "error") => void;
}

type PackageFilter = "all" | "passes" | "currency";

export function GameTopupPage({ onOpenTrackOrder, onNotify }: GameTopupPageProps) {
  const { slug } = useParams<{ slug: string }>();
  const game = getGameBySlug(slug);

  if (!game) {
    return <Navigate to="/" replace />;
  }

  return (
    <GameTopupContent
      key={game.slug}
      game={game}
      onOpenTrackOrder={onOpenTrackOrder}
      onNotify={onNotify}
    />
  );
}

function GameTopupContent({
  game,
  onOpenTrackOrder,
  onNotify,
}: {
  game: GameCatalogItem;
  onOpenTrackOrder: (orderId?: string) => void;
  onNotify: (message: string, variant?: "success" | "info" | "error") => void;
}) {
  const { t, pick } = useI18n();

  const defaultServer =
    game.fields.find((f) => f.key === "server")?.defaultValue ?? "Asia";

  const [accountValues, setAccountValues] = useState<AccountInputValues>({
    userId: "",
    zoneId: "",
    server: defaultServer,
  });
  const [verification, setVerification] = useState<PlayerVerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);

  const [packageFilter, setPackageFilter] = useState<PackageFilter>("all");
  const [selectedPackage, setSelectedPackage] = useState<TopupPackage | null>(
    game.packages[0] ?? null
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>("khqr");

  const [helpOpen, setHelpOpen] = useState(false);
  const [khqrOpen, setKhqrOpen] = useState(false);
  const [khqrSession, setKhqrSession] = useState<KhqrPaymentSession | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [game.slug]);

  const filteredPackages = useMemo(() => {
    if (packageFilter === "all") return game.packages;
    return game.packages.filter((p) => p.category === packageFilter);
  }, [game, packageFilter]);

  const accountDisplay = formatAccountDisplay(game.slug, accountValues);
  const selectedPaymentMeta = PAYMENT_METHODS.find((m) => m.id === paymentMethod);

  const handleFieldChange = (key: keyof AccountInputValues, raw: string) => {
    const fieldDef = game.fields.find((f) => f.key === key);
    const cleaned = fieldDef?.type === "numeric" ? raw.replace(/[^\d]/g, "") : raw;

    setAccountValues((prev) => ({ ...prev, [key]: cleaned }));
    setVerification(null);
    setFormError(null);
  };

  const handleVerifyAccount = async () => {
    setFormError(null);
    const quickCheck = validateAccountInputs(game.slug, accountValues);
    if (!quickCheck.valid) {
      setVerification(quickCheck);
      if (quickCheck.errorKey) {
        onNotify(t(quickCheck.errorKey), "error");
      }
      return;
    }

    setVerifying(true);
    try {
      const result = await verifyGameAccount(game.slug, accountValues);
      setVerification(result);
      if (result.verified && result.nickname) {
        onNotify(`${t("toastVerified")}: ${result.nickname}`, "success");
      }
    } finally {
      setVerifying(false);
    }
  };

  const startKhqrSession = async () => {
    if (!selectedPackage) {
      setFormError(t("errSelectPackage"));
      onNotify(t("errSelectPackage"), "error");
      return;
    }

    const validation = validateAccountInputs(game.slug, accountValues);
    if (!validation.valid) {
      setVerification(validation);
      const errMsg = validation.errorKey ? t(validation.errorKey) : t("toastCheckForm");
      setFormError(errMsg);
      onNotify(errMsg, "error");
      document.getElementById("step-account")?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    setFormError(null);

    // Auto-verify smoothly if user didn't click Check ID yet
    let resolvedNickname = verification?.nickname;
    if (!verification?.verified) {
      setVerifying(true);
      const verified = await verifyGameAccount(game.slug, accountValues);
      setVerification(verified);
      setVerifying(false);
      resolvedNickname = verified.nickname;
    }

    const session = await createKhqrPaymentSession({
      gameSlug: game.slug,
      packageId: selectedPackage.id,
      accountDisplay,
      amountUsd: selectedPackage.priceUsd,
      paymentMethod,
    });

    // Save initial processing order so user can see/track it immediately
    const pendingOrder: TopupOrder = {
      orderId: session.orderId,
      gameSlug: game.slug,
      gameName: game.name,
      packageId: selectedPackage.id,
      packageNameEn: selectedPackage.nameEn,
      packageNameKm: selectedPackage.nameKm,
      accountDisplay,
      playerIdRaw: accountValues.userId.trim(),
      verifiedNickname: resolvedNickname,
      paymentMethod,
      amountUsd: selectedPackage.priceUsd,
      amountKhr: usdToKhr(selectedPackage.priceUsd),
      status: "processing",
      createdAt: new Date().toISOString(),
    };
    saveOrder(pendingOrder);

    setKhqrSession(session);
    setKhqrOpen(true);
  };

  const renderPackageTag = (tag?: PackageTag) => {
    if (!tag) return null;
    switch (tag) {
      case "bestSeller":
        return (
          <span className="km-badge inline-flex items-center gap-0.5 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
            <Sparkles className="h-2.5 w-2.5 shrink-0" />
            {t("tagBestSeller")}
          </span>
        );
      case "hot":
        return (
          <span className="km-badge inline-flex items-center gap-0.5 rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-extrabold text-white">
            <Flame className="h-2.5 w-2.5 shrink-0" />
            {t("tagHot")}
          </span>
        );
      case "doubleBonus":
        return (
          <span className="km-badge inline-flex items-center gap-0.5 rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-400 px-2 py-0.5 text-[10px] font-extrabold text-slate-950">
            {t("tagDoubleBonus")}
          </span>
        );
      case "instant":
        return (
          <span className="km-badge inline-flex items-center gap-0.5 rounded-full border border-cyan-400/40 bg-cyan-400/15 px-2 py-0.5 text-[10px] font-bold text-cyan-200">
            <Zap className="h-2.5 w-2.5 shrink-0" />
            {t("tagInstant")}
          </span>
        );
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-3.5 sm:px-6 pt-4 pb-28 lg:pb-12">
      {/* Back Breadcrumb */}
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#151C2F]/80 px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>{t("backToGames")}</span>
        </Link>
        <span className="text-xs font-semibold text-amber-300/90">{t("fxRateHint")}</span>
      </div>

      {/* Game Header Banner */}
      <section className="glass-card relative overflow-hidden rounded-2xl sm:rounded-3xl p-4 sm:p-6">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full blur-3xl opacity-30"
          style={{ background: game.accentFrom }}
        />
        <div className="relative z-10 flex items-center gap-4 sm:gap-5">
          <div className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl border border-white/15 shadow-lg">
            <GameArtwork slug={game.slug} className="h-20 w-20 sm:h-24 sm:w-24" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="km-badge rounded-full border border-cyan-400/35 bg-cyan-400/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
                {pick(game.deliveryBadgeEn, game.deliveryBadgeKm)}
              </span>
              <span className="km-badge rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
                {pick(game.genreEn, game.genreKm)}
              </span>
            </div>
            <h1 className="mt-2 font-display text-xl sm:text-3xl font-extrabold text-white truncate">
              {game.name}
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-400">
              {game.publisher} • {pick(game.currencyNameEn, game.currencyNameKm)}
            </p>
          </div>
        </div>
      </section>

      {/* Main 2-Column Layout (Left: Steps 1-3, Right: Sticky Step 4 Summary on Desktop) */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* ================= STEP 1: ACCOUNT INFO ================= */}
          <section id="step-account" className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 font-display text-sm font-black text-slate-950">
                  1
                </span>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                    {t("step1Title")}
                  </h2>
                  <p className="text-xs text-slate-400">{t("step1Subtitle")}</p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/20"
              >
                <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{t("howToFindId")}</span>
              </button>
            </div>

            {/* Dynamic Account Fields */}
            <div className="mt-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
              {game.fields.map((field) => {
                const colSpan =
                  field.width === "twoThirds"
                    ? "sm:col-span-7"
                    : field.width === "oneThird"
                      ? "sm:col-span-5"
                      : field.width === "half"
                        ? "sm:col-span-6"
                        : "sm:col-span-12";

                return (
                  <div key={field.key} className={colSpan}>
                    <label
                      htmlFor={`field-${field.key}`}
                      className="block text-xs font-bold text-slate-300 mb-1.5"
                    >
                      {t(field.labelKey)}
                    </label>

                    {field.type === "select" ? (
                      <select
                        id={`field-${field.key}`}
                        value={accountValues[field.key]}
                        onChange={(e) => handleFieldChange(field.key, e.target.value)}
                        className="w-full rounded-xl border border-white/15 bg-[#0B1120] px-3.5 py-3 text-sm font-semibold text-white outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20"
                      >
                        {field.options?.map((opt) => (
                          <option key={opt} value={opt} className="bg-[#0B1120] text-white">
                            {opt}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div className="relative flex items-center">
                        {field.prefix && (
                          <span className="pointer-events-none absolute left-3.5 text-sm font-bold text-slate-400">
                            {field.prefix}
                          </span>
                        )}
                        <input
                          id={`field-${field.key}`}
                          type="text"
                          inputMode={field.type === "numeric" ? "numeric" : "text"}
                          value={accountValues[field.key]}
                          onChange={(e) => handleFieldChange(field.key, e.target.value)}
                          placeholder={pick(field.placeholderEn, field.placeholderKm)}
                          className={`w-full rounded-xl border border-white/15 bg-[#0B1120] py-3 text-sm font-semibold text-white placeholder:text-slate-500 outline-none transition focus:border-cyan-400 focus:ring-2 focus:ring-cyan-400/20 ${
                            field.prefix ? "pl-8" : "pl-3.5"
                          } ${field.suffix ? "pr-8" : "pr-3.5"}`}
                        />
                        {field.suffix && (
                          <span className="pointer-events-none absolute right-3.5 text-sm font-bold text-slate-400">
                            {field.suffix}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Verify Button & Status Feedback */}
            <div className="mt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleVerifyAccount}
                disabled={verifying}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-cyan-400/45 bg-cyan-400/15 px-4 py-2.5 text-xs sm:text-sm font-bold text-cyan-200 transition hover:bg-cyan-400/25 disabled:opacity-60"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>{t("verifyingBtn")}</span>
                  </>
                ) : (
                  <>
                    <BadgeCheck className="h-4 w-4" />
                    <span>{t("verifyBtn")}</span>
                  </>
                )}
              </button>

              {verification?.verified && verification.nickname ? (
                <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-emerald-300 animate-fade-in">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {t("verifiedLabel")}:{" "}
                    <strong className="text-white">{verification.nickname}</strong>
                    {verification.region ? ` (${verification.region})` : ""}
                  </span>
                </div>
              ) : verification?.errorKey ? (
                <div className="inline-flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 animate-fade-in">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{t(verification.errorKey)}</span>
                </div>
              ) : (
                <p className="text-xs text-slate-400">{t("verifyHint")}</p>
              )}
            </div>
          </section>

          {/* ================= STEP 2: SELECT PACKAGE ================= */}
          <section className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 font-display text-sm font-black text-slate-950">
                  2
                </span>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                    {t("step2Title")}
                  </h2>
                  <p className="text-xs text-slate-400">{t("step2Subtitle")}</p>
                </div>
              </div>

              {/* Optional Category Filter inside MLBB & games with passes */}
              {game.hasPassFilter && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: "all", label: t("pkgFilterAll") },
                      {
                        id: "passes",
                        label: pick(
                          game.passFilterLabelEn ?? "Passes",
                          game.passFilterLabelKm ?? "កញ្ចប់ Pass"
                        ),
                      },
                      {
                        id: "currency",
                        label: pick(
                          game.currencyFilterLabelEn ?? game.currencyNameEn,
                          game.currencyFilterLabelKm ?? game.currencyNameKm
                        ),
                      },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPackageFilter(tab.id)}
                      className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        packageFilter === tab.id
                          ? "border-cyan-400/60 bg-cyan-400/15 text-cyan-200"
                          : "border-white/10 bg-[#151C2F] text-slate-300 hover:text-white"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Package Cards Grid */}
            <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
              {filteredPackages.map((pkg) => {
                const isSelected = selectedPackage?.id === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    onClick={() => {
                      setSelectedPackage(pkg);
                      setFormError(null);
                    }}
                    className={`group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition duration-200 ${
                      isSelected
                        ? "border-cyan-400 bg-cyan-400/[0.12] kh-glow-cyan scale-[1.01]"
                        : "border-white/10 bg-[#0E1525] hover:border-cyan-400/45 hover:bg-[#131C31]"
                    }`}
                  >
                    {/* Top Row: Icon + Tag */}
                    <div className="flex items-start justify-between gap-2">
                      <PackageIcon type={pkg.iconType} className="h-8 w-8 shrink-0" />
                      <div className="flex flex-col items-end gap-1">
                        {renderPackageTag(pkg.tag)}
                        {isSelected && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Package Name & Bonus */}
                    <div className="mt-3">
                      <p className="text-xs sm:text-sm font-extrabold text-white leading-snug">
                        {pick(pkg.nameEn, pkg.nameKm)}
                      </p>
                      {(pkg.bonusEn || pkg.bonusKm) && (
                        <p className="mt-0.5 text-[11px] text-slate-400 line-clamp-2">
                          {pick(pkg.bonusEn ?? "", pkg.bonusKm ?? "")}
                        </p>
                      )}
                    </div>

                    {/* Dual USD + KHR Price */}
                    <div className="mt-3 pt-2.5 border-t border-white/[0.07]">
                      <PriceDisplay usd={pkg.priceUsd} size="sm" />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ================= STEP 3: PAYMENT METHOD ================= */}
          <section className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6">
            <div className="flex items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 font-display text-sm font-black text-slate-950">
                3
              </span>
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                  {t("step3Title")}
                </h2>
                <p className="text-xs text-slate-400">{t("step3Subtitle")}</p>
              </div>
            </div>

            <div className="mt-4 space-y-2.5">
              {PAYMENT_METHODS.map((pm) => {
                const isSelected = paymentMethod === pm.id;
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPaymentMethod(pm.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 sm:p-4 text-left transition ${
                      isSelected
                        ? "border-cyan-400 bg-cyan-400/[0.1] shadow-[0_0_24px_-8px_rgba(34,211,238,0.4)]"
                        : "border-white/10 bg-[#0E1525] hover:border-white/25 hover:bg-[#131B2E]"
                    }`}
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      {/* Radio Indicator */}
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 transition ${
                          isSelected ? "border-cyan-400 bg-cyan-400" : "border-slate-500"
                        }`}
                      >
                        {isSelected && <span className="h-2 w-2 rounded-full bg-slate-950" />}
                      </span>

                      {/* Bank Brand Pill */}
                      <div
                        className="flex h-10 w-14 shrink-0 items-center justify-center rounded-xl font-display text-xs font-black tracking-wide text-white shadow"
                        style={{ backgroundColor: pm.accentColor }}
                      >
                        {pm.shortCode}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm sm:text-base font-extrabold text-white">
                            {pm.name}
                          </span>
                          {pm.recommended && (
                            <span className="km-badge rounded-full bg-[#E1232E] px-2 py-0.5 text-[10px] font-bold text-white">
                              {t("recommendedBadge")}
                            </span>
                          )}
                          <span className="km-badge rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                            {pick(pm.feeLabelEn, pm.feeLabelKm)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] sm:text-xs text-slate-400">
                          {pick(pm.descEn, pm.descKm)}
                        </p>
                      </div>
                    </div>

                    {/* Live Price Right */}
                    {selectedPackage && (
                      <div className="hidden sm:block shrink-0">
                        <PriceDisplay usd={selectedPackage.priceUsd} size="sm" align="right" />
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* ================= STEP 4: DESKTOP STICKY SUMMARY CARD ================= */}
        <aside className="hidden lg:block lg:col-span-4 sticky top-24">
          <div className="glass-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-amber-400 to-orange-500 font-display text-xs font-black text-slate-950">
                4
              </span>
              <h2 className="font-display text-base font-extrabold text-white">
                {t("step4Title")}
              </h2>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#0D1424] p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("receiptGame")}</span>
                <span className="font-bold text-white text-right">{game.shortName}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("accountSummary")}</span>
                <span className="font-mono font-semibold text-right text-cyan-200">
                  {accountDisplay || t("notEntered")}
                </span>
              </div>

              {verification?.verified && verification.nickname && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-slate-400">{t("receiptNickname")}</span>
                  <span className="font-bold text-emerald-300">{verification.nickname}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("selectedPackage")}</span>
                <span className="font-bold text-amber-300 text-right">
                  {selectedPackage
                    ? pick(selectedPackage.nameEn, selectedPackage.nameKm)
                    : t("noPackageSelected")}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("receiptPayment")}</span>
                <span className="font-bold text-white">{selectedPaymentMeta?.name}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("feeLabel")}</span>
                <span className="font-bold text-emerald-300">{t("freeFee")}</span>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                <span className="text-sm font-bold text-white">{t("totalAmount")}</span>
                {selectedPackage ? (
                  <PriceDisplay usd={selectedPackage.priceUsd} size="lg" align="right" />
                ) : (
                  <span className="text-slate-500">—</span>
                )}
              </div>
            </div>

            {formError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <button
              type="button"
              onClick={startKhqrSession}
              disabled={verifying}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {verifying ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <QrCode className="h-5 w-5" />
              )}
              <span>{t("buyNow")}</span>
            </button>

            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>{t("secureCheckoutNote")}</span>
            </div>
          </div>
        </aside>
      </div>

      {/* ================= STEP 4: MOBILE STICKY BOTTOM CHECKOUT BAR ================= */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-white/15 bg-[#0B0F19]/95 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-slate-400">
              {selectedPackage
                ? pick(selectedPackage.nameEn, selectedPackage.nameKm)
                : t("noPackageSelected")}
            </p>
            {selectedPackage ? (
              <PriceDisplay usd={selectedPackage.priceUsd} size="md" />
            ) : (
              <p className="text-sm font-bold text-slate-500">—</p>
            )}
          </div>

          <button
            type="button"
            onClick={startKhqrSession}
            disabled={verifying}
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-cyan-500/25 transition active:scale-95 disabled:opacity-60"
          >
            {verifying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <QrCode className="h-4 w-4" />
            )}
            <span>{t("buyNow")}</span>
          </button>
        </div>
      </div>

      {/* Modals */}
      <HowToFindIdModal game={game} open={helpOpen} onClose={() => setHelpOpen(false)} />

      {selectedPackage && khqrOpen && khqrSession && (
        <KhqrPaymentModal
          key={khqrSession.orderId}
          open={khqrOpen}
          session={khqrSession}
          game={game}
          selectedPackage={selectedPackage}
          accountDisplay={accountDisplay}
          playerIdRaw={accountValues.userId.trim()}
          verifiedNickname={verification?.nickname}
          onClose={() => setKhqrOpen(false)}
          onRegenerate={startKhqrSession}
          onPaymentCompleted={(order) => saveOrder(order)}
          onOrderExpired={(orderId) => updateOrderStatus(orderId, "expired")}
          onOpenTrackOrder={(orderId) => onOpenTrackOrder(orderId)}
          onNotify={onNotify}
        />
      )}
    </main>
  );
}
