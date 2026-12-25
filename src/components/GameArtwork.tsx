import { useState } from "react";
import { STORE_CONFIG } from "../config/store";
import type { GameSlug, PaymentMethodId, TopupPackage } from "../types/topup";

export const BRAND_LOGO_URL = "/images/brand/logo-miku-khmer.webp";

/**
 * Frameless transparent Miku Nakano Khmer-style anime mascot logo with a subtle cyan glow,
 * used in Navbar, Footer, Hero, and corner watermarks.
 */
export function BrandMascotLogo({
  size = "md",
  className = "",
}: {
  size?: "xs" | "sm" | "md" | "lg";
  className?: string;
}) {
  const sizeClass =
    size === "xs"
      ? "h-5 w-5"
      : size === "sm"
        ? "h-10 w-10"
        : size === "lg"
          ? "h-20 w-20"
          : "h-11 w-11 sm:h-12 sm:w-12";

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${sizeClass} ${className}`}
    >
      <img
        src={BRAND_LOGO_URL}
        alt={`${STORE_CONFIG.storeName} Miku Khmer Logo`}
        decoding="async"
        className="h-full w-full object-contain drop-shadow-[0_0_8px_rgba(34,211,238,0.55)]"
      />
    </div>
  );
}

const GAME_IMAGE_PATHS: Record<GameSlug, string> = {
  mcgg: "/images/games/mcgg.webp",
  mlbb: "/images/games/mlbb.webp",
  "free-fire": "/images/games/free-fire.webp",
  "pubg-mobile": "/images/games/pubg-mobile.webp",
  "honor-of-kings": "/images/games/honor-of-kings.webp",
  "genshin-impact": "/images/games/genshin-impact.webp",
  valorant: "/images/games/valorant-logo.webp",
  roblox: "/images/games/roblox.webp",
};

const GAME_ALT_NAMES: Record<GameSlug, string> = {
  mcgg: "Magic Chess: Go Go",
  mlbb: "Mobile Legends: Bang Bang",
  "free-fire": "Free Fire",
  "pubg-mobile": "PUBG Mobile",
  "honor-of-kings": "Honor of Kings",
  "genshin-impact": "Genshin Impact",
  valorant: "Valorant",
  roblox: "Roblox Send",
};

interface GameArtworkProps {
  slug: GameSlug;
  className?: string;
  showStoreBadge?: boolean;
  region?: { code: string; name: string };
}

/**
 * Renders the real official game app logo from `public/images/games/`,
 * optionally stamped with our compact store corner watermark badge,
 * with automatic vector SVG fallback.
 */
export function GameArtwork({
  slug,
  className = "w-full h-full",
  showStoreBadge = false,
  region,
}: GameArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);

  // These app icons have solid corners baked into the image.
  const cropCorners = slug === "mlbb" || slug === "pubg-mobile" || slug === "free-fire";
  const cornerBadge = region ? (
    <img
      src={`/images/games/${region.code}.webp`}
      alt={region.name}
      title={region.name}
      className="absolute left-[6%] top-[6%] z-10 w-[22%] min-w-5 max-w-11 rounded-[3px] shadow-md ring-1 ring-white/40"
    />
  ) : showStoreBadge ? (
    <div className="pointer-events-none absolute right-2 bottom-2 z-10 inline-flex items-center gap-1 rounded-full border border-cyan-300/55 bg-[#051826]/90 pl-0.5 pr-2 py-0.5 backdrop-blur-md shadow-lg shadow-cyan-500/20">
      <BrandMascotLogo size="xs" />
      <span className="font-display text-[9px] font-black tracking-wider text-cyan-100">
        {STORE_CONFIG.storeName}
      </span>
    </div>
  ) : null;

  if (!imgFailed && slug === "valorant") {
    return (
      <div
        className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br from-[#1B2230] via-[#0F1923] to-[#3B0D18] p-6 ${className}`}
      >
        <div className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-[#FF4655]/25 blur-2xl" />
        <img
          src={GAME_IMAGE_PATHS.valorant}
          alt={GAME_ALT_NAMES.valorant}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className="relative z-10 h-full w-full max-w-[78%] object-contain drop-shadow-[0_6px_18px_rgba(255,70,85,0.45)]"
        />
        {cornerBadge}
      </div>
    );
  }

  if (!imgFailed) {
    return (
      <div className={`relative overflow-hidden ${className}`}>
        <img
          src={GAME_IMAGE_PATHS[slug]}
          alt={GAME_ALT_NAMES[slug]}
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover ${cropCorners ? "scale-[1.125]" : ""}`}
        />
        {cornerBadge}
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden ${className}`}>
      <GameArtworkSvgFallback slug={slug} className="h-full w-full" />
      {cornerBadge}
    </div>
  );
}

/**
 * Renders the real official Cambodia payment/bank logo (Bakong KHQR, ABA, ACLEDA, Wing).
 */
export function PaymentMethodLogo({
  methodId,
  size = "md",
}: {
  methodId: PaymentMethodId;
  size?: "sm" | "md";
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (methodId === "khqr") {
    return (
      <div
        className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#E1232E] shadow-md ${
          size === "sm" ? "h-7 px-2" : "h-11 w-16 px-2"
        }`}
      >
        {!imgFailed ? (
          <img
            src="/images/payments/khqr.webp"
            alt="Bakong KHQR"
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className={`object-contain brightness-0 invert ${
              size === "sm" ? "h-3.5 w-auto" : "h-4 w-auto"
            }`}
          />
        ) : (
          <span className="font-display text-xs font-black text-white">KHQR</span>
        )}
      </div>
    );
  }

  const map: Record<Exclude<PaymentMethodId, "khqr">, { src: string; alt: string; bg: string }> = {
    aba: { src: "/images/payments/aba.webp", alt: "ABA Bank", bg: "#005E7C" },
    acleda: { src: "/images/payments/acleda.webp", alt: "ACLEDA Bank", bg: "#1B3358" },
    wing: { src: "/images/payments/wing.webp", alt: "Wing Bank", bg: "#78BE20" },
  };
  const info = map[methodId];

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/15 shadow-md ${
        size === "sm" ? "h-7 w-7" : "h-11 w-11"
      }`}
      style={{ backgroundColor: info.bg }}
    >
      {!imgFailed ? (
        <img
          src={info.src}
          alt={info.alt}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="font-display text-[10px] font-black text-white">
          {methodId.toUpperCase()}
        </span>
      )}
    </div>
  );
}

function GameArtworkSvgFallback({ slug, className }: { slug: GameSlug; className?: string }) {
  switch (slug) {
    case "mcgg":
    case "mlbb":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <rect width="320" height="320" fill="#0B132B" />
          <path d="M160 76L210 138L160 226L110 138L160 76Z" fill="#06B6D4" />
        </svg>
      );
    case "free-fire":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <rect width="320" height="320" fill="#431407" />
          <circle cx="160" cy="160" r="80" fill="#F97316" />
        </svg>
      );
    case "pubg-mobile":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <rect width="320" height="320" fill="#1C1917" />
          <rect x="96" y="100" width="128" height="120" rx="20" fill="#F59E0B" />
        </svg>
      );
    case "honor-of-kings":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <rect width="320" height="320" fill="#1E1B4B" />
          <path d="M78 196L64 102L118 140L160 72L202 140L256 102L242 196H78Z" fill="#F59E0B" />
        </svg>
      );
    case "genshin-impact":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <rect width="320" height="320" fill="#312E81" />
          <path d="M160 48L188 118L258 146L188 174L160 244L132 174L62 146L132 118L160 48Z" fill="#A5B4FC" />
        </svg>
      );
    case "valorant":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <rect width="320" height="320" fill="#0F1923" />
          <path d="M74 86H118L174 196H132L74 86Z" fill="#FF4655" />
          <path d="M246 86H202L174 142L196 184L246 86Z" fill="#FF4655" />
        </svg>
      );
    case "roblox":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <rect width="320" height="320" fill="#064E3B" />
          <rect x="92" y="92" width="136" height="136" rx="18" fill="#10B981" />
        </svg>
      );
  }
}

export function PackageIcon({
  type,
  image,
  alt = "Package icon",
  className = "w-10 h-10",
}: {
  type: TopupPackage["iconType"];
  image?: string;
  alt?: string;
  className?: string;
}) {
  const [imgFailed, setImgFailed] = useState(false);

  if (image && !imgFailed) {
    if (type === "vp") {
      return (
        <div
          className={`flex items-center justify-center rounded-xl border border-rose-300/35 bg-gradient-to-br from-[#FF4655] to-[#9F1239] p-2 shadow-md shadow-rose-500/25 ${className}`}
        >
          <img
            src={image}
            alt={alt}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="h-full w-full object-contain drop-shadow"
          />
        </div>
      );
    }

    return (
      <img
        src={image}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
        className={`object-contain rounded-lg ${
          type === "robux"
            ? "drop-shadow-[0_0_12px_rgba(251,191,36,0.55)]"
            : "drop-shadow-[0_6px_12px_rgba(0,0,0,0.5)]"
        } ${className}`}
      />
    );
  }

  switch (type) {
    case "diamond":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M12 7H28L36 16L20 35L4 16L12 7Z" fill="url(#pkg-dia)" />
          <defs>
            <linearGradient id="pkg-dia" x1="20" y1="7" x2="20" y2="35" gradientUnits="userSpaceOnUse">
              <stop stopColor="#67E8F9" />
              <stop offset="1" stopColor="#2563EB" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "pass":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="9" width="30" height="22" rx="6" fill="url(#pkg-pass)" />
          <path d="M14 17L17.5 22L20 15L22.5 22L26 17L24.5 25H15.5L14 17Z" fill="#FEF9C3" />
          <defs>
            <linearGradient id="pkg-pass" x1="5" y1="9" x2="35" y2="31" gradientUnits="userSpaceOnUse">
              <stop stopColor="#F59E0B" />
              <stop offset="1" stopColor="#EA580C" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "uc":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="10" width="30" height="20" rx="5" fill="#F59E0B" />
          <text x="20" y="23.5" textAnchor="middle" fill="#1C1917" fontSize="11" fontWeight="800">
            UC
          </text>
        </svg>
      );
    case "token":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="14" fill="#F59E0B" stroke="#FEF08A" strokeWidth="2" />
        </svg>
      );
    case "crystal":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M20 5L25 15L35 20L25 25L20 35L15 25L5 20L15 15L20 5Z" fill="#818CF8" />
        </svg>
      );
    case "vp":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <rect x="6" y="6" width="28" height="28" rx="8" fill="#E11D48" />
          <path d="M12 13H17L21.5 23.5L24.5 17.5L22.5 13H28L21.5 27H18L12 13Z" fill="#FFF1F2" />
        </svg>
      );
    case "robux":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <polygon points="20,5 33,12.5 33,27.5 20,35 7,27.5 7,12.5" fill="#10B981" />
        </svg>
      );
  }
}
