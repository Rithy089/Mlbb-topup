import { applyPromoCode, weeklyPassCount } from "../services/promoService";
import { formatUsd } from "../config/store";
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
  History,
  Loader2,
  QrCode,
  ShieldCheck,
  Sparkles,
  Wand2,
  Zap,
} from "lucide-react";
import { AVAILABLE_GAMES, PAYMENT_METHODS } from "../data/games";
import { useI18n } from "../i18n/useI18n";
import { GameArtwork, PackageIcon, PaymentMethodLogo } from "../components/GameArtwork";
import { PriceDisplay } from "../components/PriceDisplay";
import { CheckoutTerms } from "../components/CheckoutTerms";
import { HowToFindIdModal } from "../components/HowToFindIdModal";
import { KhqrPaymentModal } from "../components/KhqrPaymentModal";
import {
  demoAccountMode,
  numericAccountInput,
  formatAccountDisplay,
  validateAccountInputs,
  verifyGameAccount,
} from "../services/gameVerificationService";
import { CheckoutRateLimitError, createKhqrPaymentSession } from "../services/paymentService";
import { saveOrder, updateOrderStatus } from "../services/orderService";
import {
  DEMO_ACCOUNT_PRESETS,
  getSavedAccounts,
  saveRecentAccount,
  type SavedAccountEntry,
} from "../services/savedAccountService";
import type {
  AccountInputValues,
  GameCatalogItem,
  KhqrPaymentSession,
  PackageTag,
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
  const game = AVAILABLE_GAMES.find(item => item.slug === slug);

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
    game.fields.find((f) => f.key === "server")?.defaultValue ?? "";

  const [accountValues, setAccountValues] = useState<AccountInputValues>({
    userId: "",
    zoneId: "",
    server: defaultServer,
  });
  const [savedAccounts, setSavedAccounts] = useState<SavedAccountEntry[]>(() =>
    getSavedAccounts(game.slug)
  );
  const [verification, setVerification] = useState<PlayerVerificationResult | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [creating, setCreating] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);

  const visiblePackages = useMemo(
    () => game.packages.filter((p) => !p.hidden),
    [game]
  );

  const specialPackages = useMemo(
    () => visiblePackages.filter((p) => p.category === "special"),
    [visiblePackages]
  );

  const standardPackages = useMemo(
    () => visiblePackages.filter((p) => p.category !== "special"),
    [visiblePackages]
  );

  const [packageFilter, setPackageFilter] = useState<PackageFilter>("all");
  const [selectedPackage, setSelectedPackage] = useState<TopupPackage | null>(
    standardPackages[0] ?? visiblePackages[0] ?? null
  );
  const [bakong] = PAYMENT_METHODS;
  const paymentMethod = bakong.id;

  const [helpOpen, setHelpOpen] = useState(false);
  const [checkout, setCheckout] = useState<{
    session: KhqrPaymentSession;
    order: TopupOrder;
    pkg: TopupPackage;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [game.slug]);

  const filteredPackages = useMemo(() => {
    if (packageFilter === "all") return standardPackages;
    return standardPackages.filter((p) => p.category === packageFilter);
  }, [standardPackages, packageFilter]);

  const [promoInput, setPromoInput] = useState("");
  const [promoSubmitted, setPromoSubmitted] = useState(false);
  const pricing = applyPromoCode(
    promoSubmitted ? promoInput : "",
    selectedPackage?.priceUsd ?? 0,
    game.slug,
    selectedPackage?.id ?? ""
  );

  const accountDisplay = formatAccountDisplay(game.slug, accountValues);
  const checkoutDisabled = !termsAccepted || verifying || creating;
  const terms = (
    <CheckoutTerms accepted={termsAccepted} disabled={creating} onChange={setTermsAccepted} />
  );

  const selectPackage = (pkg: TopupPackage) => {
    if (selectedPackage?.id !== pkg.id) {
      setTermsAccepted(false);
      if (!pricing.valid || !weeklyPassCount(game.slug, pkg.id)) {
        setPromoInput("");
        setPromoSubmitted(false);
      }
    }
    setSelectedPackage(pkg);
    setFormError(null);
  };

  const handleFieldChange = (key: keyof AccountInputValues, raw: string) => {
    const fieldDef = game.fields.find((f) => f.key === key);
    const changes = fieldDef?.type === "numeric"
      ? numericAccountInput(game.slug, key, raw)
      : { [key]: raw };

    setAccountValues((prev) => ({ ...prev, ...changes }));
    setTermsAccepted(false);
    setVerification(null);
    setFormError(null);
  };

  const handleFillDemoId = () => {
    const preset = DEMO_ACCOUNT_PRESETS[game.slug];
    setAccountValues({ ...preset });
    setTermsAccepted(false);
    setVerification(null);
    setFormError(null);
    onNotify(t("toastDemoFilled"), "info");
  };

  const handleSelectSavedAccount = (entry: SavedAccountEntry) => {
    setAccountValues({ ...entry.values });
    setTermsAccepted(false);
    // Older saved entries may contain a demo nickname. Recheck before checkout.
    setVerification(null);
    setFormError(null);
  };

  const handleVerifyAccount = async () => {
    if (verifying || creating) return;
    setFormError(null);
    const quickCheck = validateAccountInputs(game.slug, accountValues);
    if (!quickCheck.valid) {
      setVerification(quickCheck);
      if (quickCheck.errorKey) {
        onNotify(t(quickCheck.errorKey), "error");
      }
      return;
    }

    setVerification(null);
    setVerifying(true);
    try {
      const result = await verifyGameAccount(game.slug, accountValues);
      setVerification(result);
      if (result.verified && result.nickname) {
        const display = formatAccountDisplay(game.slug, accountValues);
        setSavedAccounts(saveRecentAccount(game.slug, accountValues, display, result.nickname));
        onNotify(`${t("toastVerified")}: ${result.nickname}`, "success");
      } else if (result.errorKey) {
        onNotify(t(result.errorKey), "error");
      }
    } finally {
      setVerifying(false);
    }
  };

  const startKhqrSession = async () => {
    if (checkoutDisabled) return;
    setCreating(true);
    try {
      await openCheckout();
    } catch (err) {
      const message = t(err instanceof CheckoutRateLimitError ? "tooManyRequests" : "paymentCreateError");
      setFormError(message);
      onNotify(message, "error");
    } finally {
      setVerifying(false);
      setCreating(false);
    }
  };

  const openCheckout = async () => {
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
      if (!verified.verified || !verified.nickname) {
        const message = t(verified.errorKey ?? "lookupUnavailable");
        setFormError(message);
        onNotify(message, "error");
        document.getElementById("step-account")?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
      resolvedNickname = verified.nickname;
    }

    const display = formatAccountDisplay(game.slug, accountValues);
    setSavedAccounts(saveRecentAccount(game.slug, accountValues, display, resolvedNickname));

    const finalAmountUsd = pricing.finalUsd;
    const session = await createKhqrPaymentSession({
      termsAccepted,
      gameSlug: game.slug,
      gameName: game.name,
      packageId: selectedPackage.id,
      packageNameEn: selectedPackage.nameEn,
      packageNameKm: selectedPackage.nameKm,
      accountDisplay: display,
      playerIdRaw: accountValues.userId.trim(),
      zoneId: accountValues.zoneId.trim(),
      server: accountValues.server,
      verifiedNickname: resolvedNickname,
      promoCode: pricing.activeCode,
      discountUsd: pricing.discountUsd,
      amountUsd: finalAmountUsd,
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
      accountDisplay: display,
      playerIdRaw: accountValues.userId.trim(),
      verifiedNickname: resolvedNickname,
      paymentMethod,
      promoCode: pricing.activeCode,
      discountUsd: pricing.discountUsd,
      amountUsd: session.amountUsd,
      amountKhr: session.amountKhr,
      status: "processing",
      createdAt: new Date().toISOString(),
      ...session.order,
      allowDemoSimulate: session.allowDemoSimulate,
      paymentToken: session.paymentToken,
    };
    saveOrder(pendingOrder);

    setCheckout({ session, order: pendingOrder, pkg: selectedPackage });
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
    <main className="mx-auto max-w-6xl px-3.5 sm:px-6 pt-4 pb-40 lg:pb-12">
      {/* Back Breadcrumb */}
      <div className="mb-4 flex items-center justify-between">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#151C2F]/80 px-3 py-1.5 text-xs sm:text-sm font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          <span>{t("backToGames")}</span>
        </Link>
      </div>

      {/* Game Header Banner */}
      <section className="topup-hero glass-card relative overflow-hidden rounded-2xl sm:rounded-3xl p-4 sm:p-6">
        <div
          className="pointer-events-none absolute -right-12 -top-12 h-52 w-52 rounded-full blur-3xl opacity-35"
          style={{ background: game.accentFrom }}
        />
        <div className="topup-winter">
          <div className="winter-scene" aria-hidden="true" />
          <div className="winter-snow" aria-hidden="true" />
          <span>{t("merry")} <strong>{t("christmas")}</strong></span>
        </div>
        <div className="relative z-10 flex items-center gap-4 sm:gap-5">
          <div className="h-20 w-20 sm:h-24 sm:w-24 shrink-0 overflow-hidden rounded-2xl border border-amber-300/35 shadow-xl">
            <GameArtwork
              slug={game.slug}
              region={game.region && { code: game.region.code, name: pick(game.region.nameEn, game.region.nameKm) }}
              showStoreBadge
              className="h-full w-full"
            />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="km-badge rounded-full border border-cyan-400/40 bg-cyan-400/15 px-2.5 py-0.5 text-[11px] font-bold text-cyan-200">
                {pick(game.deliveryBadgeEn, game.deliveryBadgeKm)}
              </span>
              <span className="km-badge rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-0.5 text-[11px] font-semibold text-slate-300">
                {pick(game.genreEn, game.genreKm)}
              </span>
            </div>
            <h1 className="mt-2 font-display text-xl sm:text-3xl font-extrabold text-white text-balance">
              {game.name}
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-slate-400">
              {game.publisher} • {pick(game.currencyNameEn, game.currencyNameKm)}
            </p>
          </div>
        </div>

        {/* Interactive 4-Step Progress Bar */}
        <div className="relative z-10 mt-5 grid grid-cols-4 gap-2 border-t border-white/[0.07] pt-4">
          {[
            { num: 1, label: t("step1Title"), done: Boolean(verification?.verified) },
            { num: 2, label: t("step2Title"), done: Boolean(selectedPackage) },
            { num: 3, label: t("step3Title"), done: termsAccepted },
            { num: 4, label: t("buyNow"), done: !!checkout },
          ].map((st) => (
            <div
              key={st.num}
              className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                st.done
                  ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                  : "border-white/[0.07] bg-white/[0.03] text-slate-400"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-black ${
                  st.done
                    ? "bg-emerald-400 text-slate-950"
                    : "bg-white/10 text-slate-300"
                }`}
              >
                {st.done ? <Check className="h-3 w-3 stroke-[3]" /> : st.num}
              </span>
              <span className="truncate hidden sm:inline">{st.label}</span>
              <span className="sm:hidden">
                {t("stepLabel")} {st.num}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Main 2-Column Layout */}
      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* ================= STEP 1: ACCOUNT INFO ================= */}
          <form
            id="step-account"
            className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6"
            onSubmit={(event) => {
              event.preventDefault();
              void handleVerifyAccount();
            }}
          >
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 to-blue-500 font-display text-sm font-black text-slate-950">
                  1
                </span>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-white">
                    {t("step1Title")}
                  </h2>
                  <p className="text-xs text-slate-400">
                    {game.slug === "valorant"
                      ? pick("Your Riot account region must be Cambodia (KH).", "តំបន់គណនី Riot របស់អ្នកត្រូវតែជាកម្ពុជា (KH)។")
                      : t("step1Subtitle")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {demoAccountMode() && (
                  <button
                    type="button"
                    onClick={handleFillDemoId}
                    disabled={verifying || creating}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-200 transition hover:bg-amber-400/20"
                  >
                    <Wand2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{t("fillDemoId")}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setHelpOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/30 bg-cyan-400/10 px-3 py-1.5 text-xs font-bold text-cyan-200 transition hover:bg-cyan-400/20"
                >
                  <HelpCircle className="h-3.5 w-3.5 shrink-0" />
                  <span>{t("howToFindId")}</span>
                </button>
              </div>
            </div>

            {/* Saved Recent Accounts Quick-Fill Chips */}
            {savedAccounts.length > 0 && (
              <div className="mt-3 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                  <History className="h-3 w-3" />
                  {t("recentIdsLabel")}:
                </span>
                {savedAccounts.map((entry) => (
                  <button
                    key={entry.display}
                    type="button"
                    onClick={() => handleSelectSavedAccount(entry)}
                    disabled={verifying || creating}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#0D1424] px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-200"
                  >
                    <span className="font-mono">{entry.display}</span>
                  </button>
                ))}
              </div>
            )}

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
                        disabled={verifying || creating}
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
                          readOnly={verifying || creating}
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
                type="submit"
                disabled={verifying || creating}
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
                <div role="status" className="inline-flex min-w-0 items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2 text-xs sm:text-sm font-bold text-emerald-300 animate-fade-in">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {verification.avatarUrl && (
                    <img
                      src={verification.avatarUrl}
                      alt=""
                      width={48}
                      height={48}
                      referrerPolicy="no-referrer"
                      className="size-12 shrink-0 rounded-full bg-slate-800 object-cover ring-2 ring-emerald-300/60"
                      onError={(event) => { event.currentTarget.hidden = true; }}
                    />
                  )}
                  <span className="min-w-0 [overflow-wrap:anywhere]">
                    {t("verifiedLabel")}:{" "}
                    <strong className="break-words text-white">{verification.nickname}</strong>
                    {verification.region ? ` (${verification.region})` : ""}
                  </span>
                </div>
              ) : verification?.errorKey ? (
                <div role="alert" className="inline-flex items-center gap-2 rounded-xl border border-rose-400/40 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 animate-fade-in">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{t(verification.errorKey)}</span>
                </div>
              ) : (
                <p className="text-xs text-slate-400">{t("verifyHint")}</p>
              )}
            </div>
          </form>

          {/* ================= STEP 2: SELECT PACKAGE ================= */}
          <section className="glass-card rounded-2xl sm:rounded-3xl p-4 sm:p-6">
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

            {/* Dedicated Featured ✨ Special Combo Shelf at the Top of Step 2 */}
            {specialPackages.length > 0 && (
              <div className="relative mt-4 overflow-hidden rounded-2xl border border-amber-300/35 bg-gradient-to-br from-amber-400/[0.09] via-[#0B2338] to-cyan-400/[0.08] p-3.5 sm:p-4 shadow-[0_12px_35px_-14px_rgba(251,191,36,0.3)]">
                <div className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-amber-400/15 blur-2xl" />
                <div className="relative flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-amber-400/20 border border-amber-300/45 text-amber-300">
                      <Sparkles className="h-3.5 w-3.5" />
                    </span>
                    <div>
                      <h3 className="font-display text-xs sm:text-sm font-extrabold text-amber-200 tracking-wide">
                        {pick(
                          game.specialFilterLabelEn
                            ? `${game.specialFilterLabelEn} Combo Packs`
                            : "Special Combo Packs",
                          game.specialFilterLabelKm
                            ? `${game.specialFilterLabelKm} (Combo)`
                            : "កញ្ចប់ពិសេស (Combo)"
                        )}
                      </h3>
                      <p className="text-[11px] text-slate-300/90">
                        {pick(
                          "Event & multi-pass bundles — cheaper than buying separately",
                          "កញ្ចប់គូ Event និង Weekly — តម្លៃធូរថ្លៃជាងទិញដាច់ដោយឡែក"
                        )}
                      </p>
                    </div>
                  </div>
                  <span className="km-badge rounded-full border border-amber-300/45 bg-amber-400/15 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                    {pick("Best Value", "ចំណេញជាង")}
                  </span>
                </div>

                <div className="relative mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  {specialPackages.map((pkg) => {
                    const isSelected = selectedPackage?.id === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        disabled={creating}
                        onClick={() => selectPackage(pkg)}
                        aria-pressed={isSelected}
                        className={`package-option group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                          isSelected
                            ? "border-amber-300 bg-gradient-to-b from-amber-400/[0.22] via-cyan-400/[0.12] to-[#081A2A] shadow-[0_0_24px_-4px_rgba(251,191,36,0.5)] -translate-y-0.5"
                            : "border-amber-300/25 bg-[#081B2C]/90 hover:border-amber-300/70 hover:-translate-y-0.5"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div
                            className={`${pkg.iconType === "diamond" ? "diamond-icon" : ""} flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border p-1.5 transition ${
                              isSelected
                                ? "border-amber-300/55 bg-amber-400/15"
                                : "border-amber-300/15 bg-white/[0.04] group-hover:border-amber-300/35"
                            }`}
                          >
                            <PackageIcon
                              type={pkg.iconType}
                              image={pkg.image}
                              alt={pkg.nameEn}
                              className="h-full w-full"
                            />
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            {renderPackageTag(pkg.tag)}
                            {isSelected && (
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-amber-300 text-slate-950">
                                <Check className="h-3.5 w-3.5 stroke-[3]" />
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-3">
                          <p className="text-xs sm:text-sm font-extrabold text-white leading-snug">
                            {pick(pkg.nameEn, pkg.nameKm)}
                          </p>
                          {(pkg.bonusEn || pkg.bonusKm) && (
                            <p className="mt-0.5 text-[11px] text-amber-100/75 line-clamp-2">
                              {pick(pkg.bonusEn ?? "", pkg.bonusKm ?? "")}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 pt-2.5 border-t border-amber-300/15">
                          {pkg.regularUsd && <s className="text-xs text-slate-400">{formatUsd(pkg.regularUsd)}</s>}
                          <PriceDisplay usd={pkg.priceUsd} size="sm" />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Regular Packages Header & Filter Tabs */}
            <div className="mt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              {specialPackages.length > 0 && (
                <p className="text-xs font-bold uppercase tracking-wider text-cyan-300/90">
                  {pick("Standard Packages", "កញ្ចប់ធម្មតា")}
                </p>
              )}

              {game.hasPassFilter && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: "all" as const, label: t("pkgFilterAll") },
                      {
                        id: "passes" as const,
                        label: pick(
                          game.passFilterLabelEn ?? "Passes",
                          game.passFilterLabelKm ?? "កញ្ចប់ Pass"
                        ),
                      },
                      {
                        id: "currency" as const,
                        label: pick(
                          game.currencyFilterLabelEn ?? game.currencyNameEn,
                          game.currencyFilterLabelKm ?? game.currencyNameKm
                        ),
                      },
                    ]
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

            <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
              {filteredPackages.map((pkg) => {
                const isSelected = selectedPackage?.id === pkg.id;
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    disabled={creating}
                    onClick={() => selectPackage(pkg)}
                    aria-pressed={isSelected}
                    className={`package-option group relative flex flex-col justify-between rounded-2xl border p-3.5 text-left transition-all duration-200 ${
                      isSelected
                        ? "border-cyan-300 bg-gradient-to-b from-cyan-400/[0.22] to-sky-500/[0.08] kh-glow-cyan -translate-y-0.5"
                        : "border-cyan-300/[0.14] bg-gradient-to-b from-[#0C253B] to-[#081A2A] hover:border-cyan-300/60 hover:-translate-y-0.5"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div
                        className={`${pkg.iconType === "diamond" ? "diamond-icon" : ""} flex h-12 w-12 sm:h-14 sm:w-14 shrink-0 items-center justify-center rounded-2xl border p-1.5 transition ${
                          isSelected
                            ? "border-cyan-300/40 bg-cyan-400/10"
                            : "border-white/[0.08] bg-white/[0.03] group-hover:border-white/15"
                        }`}
                      >
                        <PackageIcon
                          type={pkg.iconType}
                          image={
                            pkg.image ??
                            (pkg.iconType === "diamond"
                              ? game.slug === "free-fire"
                                ? "/images/packages/ff-diamond.webp"
                                : "/images/packages/mlbb-diamond-sm.webp"
                              : pkg.iconType === "uc"
                                ? "/images/packages/pubg-uc.webp"
                                : pkg.iconType === "token"
                                  ? "/images/packages/hok-token.webp"
                                  : pkg.iconType === "crystal"
                                    ? "/images/packages/genesis-crystal.webp"
                                    : pkg.iconType === "vp"
                                      ? "/images/packages/valorant-vp.webp"
                                      : pkg.iconType === "robux"
                                        ? "/images/packages/robux-gold.webp"
                                        : undefined)
                          }
                          alt={pkg.nameEn}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {renderPackageTag(pkg.tag)}
                        {isSelected && (
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cyan-400 text-slate-950">
                            <Check className="h-3.5 w-3.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </div>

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

                    <div className="mt-3 pt-2.5 border-t border-white/[0.07]">
                      {pkg.regularUsd && <s className="text-xs text-slate-400">{formatUsd(pkg.regularUsd)}</s>}
                      <PriceDisplay usd={pkg.priceUsd} size="sm" />
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedPackage && weeklyPassCount(game.slug, selectedPackage.id) > 0 && (
              <form
                className="mt-5 rounded-2xl border border-cyan-300/20 bg-cyan-400/5 p-3.5"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (creating) return;
                  if (pricing.valid) setPromoInput("");
                  setPromoSubmitted(!pricing.valid);
                  setTermsAccepted(false);
                }}
              >
                <label htmlFor="weekly-code" className="text-sm font-bold text-white">
                  {t("promoTitle")}
                </label>
                <div className="mt-2 flex gap-2">
                  <input
                    id="weekly-code"
                    className="min-w-0 flex-1 rounded-xl border border-white/15 bg-slate-950/50 px-3 py-2 text-base text-white focus:border-cyan-300"
                    placeholder={t("promoPlaceholder")}
                    value={pricing.activeCode ?? promoInput}
                    disabled={creating}
                    readOnly={pricing.valid}
                    maxLength={32}
                    autoComplete="off"
                    aria-describedby="weekly-feedback"
                    aria-invalid={promoSubmitted && !pricing.valid}
                    onChange={(event) => {
                      setPromoInput(event.target.value);
                      setPromoSubmitted(false);
                    }}
                  />
                  <button
                    type="submit"
                    disabled={creating || !promoInput.trim()}
                    className="rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 disabled:opacity-50"
                  >
                    {t(pricing.valid ? "promoRemove" : "promoApply")}
                  </button>
                </div>
                <div id="weekly-feedback" role="status">
                  {pricing.valid ? (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm font-bold text-emerald-300">
                      <span>{t("promoDiscountLabel")} −{formatUsd(pricing.discountUsd)}</span>
                      <span><s className="mr-2 text-slate-400">{formatUsd(selectedPackage.priceUsd)}</s>{formatUsd(pricing.finalUsd)}</span>
                    </div>
                  ) : promoSubmitted && pricing.errorKey ? (
                    <p className="mt-2 text-sm text-rose-300">{t(pricing.errorKey)}</p>
                  ) : null}
                </div>
              </form>
            )}
          </section>

          {/* ================= STEP 3: BAKONG KHQR ================= */}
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

            <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-cyan-400 bg-cyan-400/10 p-3.5 shadow-[0_0_24px_-8px_rgba(34,211,238,0.4)] sm:p-4">
              <PaymentMethodLogo methodId={paymentMethod} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-extrabold text-white sm:text-base">
                    {bakong.name}
                  </span>
                  <span className="km-badge rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    {pick(bakong.feeLabelEn, bakong.feeLabelKm)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-300">
                  {pick(bakong.descEn, bakong.descKm)}
                </p>
              </div>
              {selectedPackage && (
                <div className="hidden shrink-0 sm:block">
                  <PriceDisplay usd={pricing.finalUsd} size="sm" align="right" />
                </div>
              )}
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
                <span className="font-bold text-white">{bakong.name}</span>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-400">{t("feeLabel")}</span>
                <span className="font-bold text-emerald-300">{t("freeFee")}</span>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/[0.08] pt-3">
                <span className="text-sm font-bold text-white">{t("totalAmount")}</span>
                {selectedPackage ? (
                  <PriceDisplay usd={pricing.finalUsd} size="lg" align="right" />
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

            {terms}
            <button
              type="button"
              onClick={startKhqrSession}
              disabled={checkoutDisabled}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-blue-500 py-3.5 text-sm font-extrabold text-slate-950 shadow-lg shadow-cyan-500/25 transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              {verifying || creating ? (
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
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-cyan-300/20 bg-[#05141F]/95 px-4 pt-1 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-xl lg:hidden">
        <div className="mx-auto mb-1 max-w-2xl">{terms}</div>
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-slate-400">
              {selectedPackage
                ? pick(selectedPackage.nameEn, selectedPackage.nameKm)
                : t("noPackageSelected")}
              {pricing.activeCode ? ` • ${pricing.activeCode}` : ""}
            </p>
            {selectedPackage ? (
              <PriceDisplay usd={pricing.finalUsd} size="md" />
            ) : (
              <p className="text-sm font-bold text-slate-500">—</p>
            )}
          </div>

          <button
            type="button"
            onClick={startKhqrSession}
            disabled={checkoutDisabled}
            className="inline-flex shrink-0 items-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-400 to-blue-500 px-5 py-3 text-sm font-extrabold text-slate-950 shadow-lg shadow-cyan-500/25 transition active:scale-95 disabled:opacity-60"
          >
            {verifying || creating ? (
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

      {checkout && (
        <KhqrPaymentModal
          key={checkout.session.orderId}
          open
          session={checkout.session}
          game={game}
          selectedPackage={checkout.pkg}
          accountDisplay={checkout.order.accountDisplay}
          playerIdRaw={checkout.order.playerIdRaw}
          verifiedNickname={checkout.order.verifiedNickname}
          promoCode={checkout.order.promoCode}
          discountUsd={checkout.order.discountUsd}
          onClose={() => {
            setCheckout(null);
            setTermsAccepted(false);
          }}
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
