import type { GameSlug, TopupPackage } from "../types/topup";

interface GameArtworkProps {
  slug: GameSlug;
  className?: string;
}

/**
 * Custom vector game artwork cards — crisp at any DPI with zero external image dependencies.
 */
export function GameArtwork({ slug, className = "w-full h-full" }: GameArtworkProps) {
  switch (slug) {
    case "mlbb":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="mlbb-bg" x1="0" y1="0" x2="320" y2="320" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#082F49" />
              <stop offset="50%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="mlbb-gem" x1="160" y1="54" x2="160" y2="230" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#67E8F9" />
              <stop offset="55%" stopColor="#06B6D4" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
            <linearGradient id="mlbb-gold" x1="90" y1="70" x2="230" y2="230" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE68A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>
          </defs>
          <rect width="320" height="320" fill="url(#mlbb-bg)" />
          <circle cx="160" cy="145" r="118" fill="#22D3EE" fillOpacity="0.14" />
          <circle cx="260" cy="52" r="76" fill="#F59E0B" fillOpacity="0.14" />
          {/* Crossed Battle Blades */}
          <path d="M68 238L244 62L256 74L80 250L68 238Z" fill="url(#mlbb-gold)" fillOpacity="0.85" />
          <path d="M252 238L76 62L64 74L240 250L252 238Z" fill="url(#mlbb-gold)" fillOpacity="0.55" />
          {/* Hero Shield Emblem */}
          <path
            d="M160 44L238 82V156C238 206 205 245 160 264C115 245 82 206 82 156V82L160 44Z"
            fill="#0B132B"
            stroke="url(#mlbb-gold)"
            strokeWidth="6"
          />
          {/* Radiant Diamond Core */}
          <path d="M160 76L210 138L160 226L110 138L160 76Z" fill="url(#mlbb-gem)" />
          <path d="M160 76L210 138H160V76Z" fill="#CFFAFE" fillOpacity="0.55" />
          <path d="M160 138H210L160 226V138Z" fill="#0369A1" fillOpacity="0.45" />
          {/* Crown Accent */}
          <path d="M132 54L146 34L160 48L174 34L188 54H132Z" fill="#FBBF24" />
          <text
            x="160"
            y="296"
            textAnchor="middle"
            fill="#E0F2FE"
            fontSize="20"
            fontWeight="800"
            letterSpacing="3"
            fontFamily="Space Grotesk, sans-serif"
          >
            MLBB
          </text>
        </svg>
      );

    case "free-fire":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="ff-bg" x1="0" y1="0" x2="320" y2="320" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#431407" />
              <stop offset="50%" stopColor="#B91C1C" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="ff-flame" x1="160" y1="42" x2="160" y2="245" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="45%" stopColor="#F97316" />
              <stop offset="100%" stopColor="#DC2626" />
            </linearGradient>
          </defs>
          <rect width="320" height="320" fill="url(#ff-bg)" />
          <circle cx="160" cy="150" r="110" fill="#FB923C" fillOpacity="0.16" />
          {/* Flame Emblem */}
          <path
            d="M170 42C194 84 226 112 226 164C226 208 196 244 160 244C122 244 94 212 94 170C94 134 114 106 132 88C130 112 142 124 148 124C144 92 154 64 170 42Z"
            fill="url(#ff-flame)"
          />
          <path
            d="M164 114C178 138 192 154 192 182C192 206 178 224 160 224C142 224 128 206 128 184C128 164 140 144 164 114Z"
            fill="#FEF9C3"
            fillOpacity="0.88"
          />
          {/* Crosshair Ring */}
          <circle cx="160" cy="154" r="92" stroke="#FDBA74" strokeOpacity="0.45" strokeWidth="3" strokeDasharray="16 12" />
          <text
            x="160"
            y="294"
            textAnchor="middle"
            fill="#FFEDD5"
            fontSize="20"
            fontWeight="800"
            letterSpacing="2.5"
            fontFamily="Space Grotesk, sans-serif"
          >
            FREE FIRE
          </text>
        </svg>
      );

    case "pubg-mobile":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="pubg-bg" x1="0" y1="0" x2="320" y2="320" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1C1917" />
              <stop offset="50%" stopColor="#78350F" />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
            <linearGradient id="pubg-gold" x1="80" y1="60" x2="240" y2="230" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FDE047" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
          </defs>
          <rect width="320" height="320" fill="url(#pubg-bg)" />
          <rect x="44" y="44" width="232" height="202" rx="20" stroke="url(#pubg-gold)" strokeWidth="4" strokeOpacity="0.35" />
          {/* Tactical Helmet Silhouette */}
          <path
            d="M160 66C116 66 86 98 86 142V196C86 212 98 224 114 224H206C222 224 234 212 234 196V142C234 98 204 66 160 66Z"
            fill="#111827"
            stroke="url(#pubg-gold)"
            strokeWidth="7"
          />
          {/* Visor Slit */}
          <rect x="108" y="138" width="104" height="24" rx="8" fill="url(#pubg-gold)" />
          <rect x="122" y="144" width="76" height="12" rx="4" fill="#1C1917" />
          {/* Crosshair */}
          <path d="M160 44V62M160 228V246M54 148H74M246 148H266" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" />
          <text
            x="160"
            y="294"
            textAnchor="middle"
            fill="#FEF3C7"
            fontSize="19"
            fontWeight="800"
            letterSpacing="2.5"
            fontFamily="Space Grotesk, sans-serif"
          >
            PUBG MOBILE
          </text>
        </svg>
      );

    case "honor-of-kings":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="hok-bg" x1="0" y1="0" x2="320" y2="320" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="48%" stopColor="#92400E" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="hok-gold" x1="90" y1="54" x2="230" y2="236" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="50%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          <rect width="320" height="320" fill="url(#hok-bg)" />
          <circle cx="160" cy="146" r="102" fill="#F59E0B" fillOpacity="0.16" />
          {/* Royal Crown */}
          <path
            d="M78 196L64 102L118 140L160 72L202 140L256 102L242 196H78Z"
            fill="url(#hok-gold)"
            stroke="#FEF9C3"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <rect x="82" y="206" width="156" height="22" rx="11" fill="#FDE68A" />
          <circle cx="160" cy="158" r="16" fill="#0F172A" stroke="#FEF08A" strokeWidth="4" />
          <text
            x="160"
            y="294"
            textAnchor="middle"
            fill="#FEF3C7"
            fontSize="18"
            fontWeight="800"
            letterSpacing="2"
            fontFamily="Space Grotesk, sans-serif"
          >
            HONOR OF KINGS
          </text>
        </svg>
      );

    case "genshin-impact":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="gi-bg" x1="0" y1="0" x2="320" y2="320" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#1E1B4B" />
              <stop offset="52%" stopColor="#4338CA" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
            <linearGradient id="gi-star" x1="160" y1="48" x2="160" y2="244" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#F5D0FE" />
              <stop offset="50%" stopColor="#A5B4FC" />
              <stop offset="100%" stopColor="#38BDF8" />
            </linearGradient>
          </defs>
          <rect width="320" height="320" fill="url(#gi-bg)" />
          <circle cx="160" cy="146" r="108" stroke="#C7D2FE" strokeOpacity="0.25" strokeWidth="2" />
          <circle cx="160" cy="146" r="78" stroke="#E0E7FF" strokeOpacity="0.3" strokeWidth="2" strokeDasharray="8 8" />
          {/* Primogem 4-Point Star */}
          <path
            d="M160 48L188 118L258 146L188 174L160 244L132 174L62 146L132 118L160 48Z"
            fill="url(#gi-star)"
          />
          <path
            d="M160 88L174 132L218 146L174 160L160 204L146 160L102 146L146 132L160 88Z"
            fill="#FFFFFF"
            fillOpacity="0.85"
          />
          {/* Ambient Sparkles */}
          <circle cx="82" cy="74" r="4" fill="#E0E7FF" />
          <circle cx="242" cy="84" r="3" fill="#BAE6FD" />
          <circle cx="236" cy="216" r="4" fill="#F5D0FE" />
          <text
            x="160"
            y="294"
            textAnchor="middle"
            fill="#E0E7FF"
            fontSize="18"
            fontWeight="800"
            letterSpacing="2"
            fontFamily="Space Grotesk, sans-serif"
          >
            GENSHIN IMPACT
          </text>
        </svg>
      );

    case "valorant":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="val-bg" x1="0" y1="0" x2="320" y2="320" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#18181B" />
              <stop offset="50%" stopColor="#881337" />
              <stop offset="100%" stopColor="#090D16" />
            </linearGradient>
          </defs>
          <rect width="320" height="320" fill="url(#val-bg)" />
          <path d="M0 240L320 80V120L0 280V240Z" fill="#FB7185" fillOpacity="0.1" />
          {/* Geometric V Emblem */}
          <path d="M74 86H118L174 196H132L74 86Z" fill="#FF4655" />
          <path d="M246 86H202L174 142L196 184L246 86Z" fill="#FDA4AF" />
          <rect x="74" y="216" width="172" height="6" rx="3" fill="#FF4655" fillOpacity="0.7" />
          <text
            x="160"
            y="294"
            textAnchor="middle"
            fill="#FFE4E6"
            fontSize="20"
            fontWeight="800"
            letterSpacing="3.5"
            fontFamily="Space Grotesk, sans-serif"
          >
            VALORANT
          </text>
        </svg>
      );

    case "roblox":
      return (
        <svg viewBox="0 0 320 320" fill="none" className={className} aria-hidden="true">
          <defs>
            <linearGradient id="rbx-bg" x1="0" y1="0" x2="320" y2="320" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#064E3B" />
              <stop offset="55%" stopColor="#0F766E" />
              <stop offset="100%" stopColor="#0B0F19" />
            </linearGradient>
            <linearGradient id="rbx-tile" x1="90" y1="68" x2="230" y2="224" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#A7F3D0" />
              <stop offset="100%" stopColor="#10B981" />
            </linearGradient>
          </defs>
          <rect width="320" height="320" fill="url(#rbx-bg)" />
          <circle cx="160" cy="146" r="106" fill="#34D399" fillOpacity="0.14" />
          {/* Tilted Iconic Square Tile */}
          <g transform="rotate(14 160 146)">
            <rect x="86" y="72" width="148" height="148" rx="22" fill="url(#rbx-tile)" />
            <rect x="136" y="122" width="48" height="48" rx="8" fill="#064E3B" />
          </g>
          <text
            x="160"
            y="294"
            textAnchor="middle"
            fill="#D1FAE5"
            fontSize="20"
            fontWeight="800"
            letterSpacing="3.5"
            fontFamily="Space Grotesk, sans-serif"
          >
            ROBLOX
          </text>
        </svg>
      );
  }
}

export function PackageIcon({
  type,
  className = "w-8 h-8",
}: {
  type: TopupPackage["iconType"];
  className?: string;
}) {
  switch (type) {
    case "diamond":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M12 7H28L36 16L20 35L4 16L12 7Z" fill="url(#pkg-dia)" />
          <path d="M12 7L16 16H4L12 7Z" fill="#CFFAFE" fillOpacity="0.7" />
          <path d="M28 7L36 16H24L28 7Z" fill="#38BDF8" fillOpacity="0.8" />
          <path d="M16 16H24L20 35L16 16Z" fill="#0284C7" fillOpacity="0.6" />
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
          <rect x="8" y="13" width="24" height="14" rx="3" fill="#78350F" />
          <text x="20" y="23.5" textAnchor="middle" fill="#FEF08A" fontSize="10.5" fontWeight="800" fontFamily="Space Grotesk, sans-serif">
            UC
          </text>
        </svg>
      );
    case "token":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <circle cx="20" cy="20" r="14" fill="url(#pkg-tok)" stroke="#FEF08A" strokeWidth="2" />
          <path d="M20 11L23 17L29 20L23 23L20 29L17 23L11 20L17 17L20 11Z" fill="#FEF9C3" />
          <defs>
            <linearGradient id="pkg-tok" x1="6" y1="6" x2="34" y2="34" gradientUnits="userSpaceOnUse">
              <stop stopColor="#FACC15" />
              <stop offset="1" stopColor="#D97706" />
            </linearGradient>
          </defs>
        </svg>
      );
    case "crystal":
      return (
        <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
          <path d="M20 5L25 15L35 20L25 25L20 35L15 25L5 20L15 15L20 5Z" fill="url(#pkg-cry)" />
          <circle cx="20" cy="20" r="4" fill="#FFFFFF" />
          <defs>
            <linearGradient id="pkg-cry" x1="20" y1="5" x2="20" y2="35" gradientUnits="userSpaceOnUse">
              <stop stopColor="#E9D5FF" />
              <stop offset="1" stopColor="#6366F1" />
            </linearGradient>
          </defs>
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
          <rect x="15.5" y="15.5" width="9" height="9" rx="2" fill="#064E3B" />
        </svg>
      );
  }
}
