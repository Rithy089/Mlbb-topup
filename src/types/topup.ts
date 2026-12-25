export type Locale = "en" | "km";

export type CurrencyDisplayMode = "dual" | "usd" | "khr";

export type GamePlatform = "mobile" | "pc";

export type PackageTag = "bestSeller" | "hot" | "instant" | "doubleBonus";

export type PackageCategory = "passes" | "special" | "currency";

export type GameSlug =
  | "mlbb"
  | "mcgg"
  | "free-fire"
  | "pubg-mobile"
  | "honor-of-kings"
  | "genshin-impact"
  | "valorant"
  | "roblox";

export type AccountFieldKey = "userId" | "zoneId" | "server";

export interface AccountFieldConfig {
  key: AccountFieldKey;
  type: "numeric" | "text" | "select";
  required: boolean;
  labelKey:
    | "fieldUserId"
    | "fieldZoneId"
    | "fieldPlayerId"
    | "fieldCharacterId"
    | "fieldUid"
    | "fieldServer"
    | "fieldRiotId"
    | "fieldRobloxUsername";
  placeholderEn: string;
  placeholderKm: string;
  options?: string[];
  defaultValue?: string;
  width?: "half" | "full" | "twoThirds" | "oneThird";
  prefix?: string;
  suffix?: string;
}

export interface TopupPackage {
  id: string;
  nameEn: string;
  nameKm: string;
  amountLabel?: string;
  bonusEn?: string;
  bonusKm?: string;
  priceUsd: number;
  category: PackageCategory;
  tag?: PackageTag;
  iconType: "diamond" | "pass" | "uc" | "token" | "crystal" | "vp" | "robux";
  image?: string;
  /** Keep package in catalog as a draft without showing or selling it on the storefront */
  hidden?: boolean;
}

export interface GameCatalogItem {
  slug: GameSlug;
  region?: { code: string; nameEn: string; nameKm: string };
  name: string;
  shortName: string;
  publisher: string;
  platforms: GamePlatform[];
  popular: boolean;
  featured?: boolean;
  genreEn: string;
  genreKm: string;
  currencyNameEn: string;
  currencyNameKm: string;
  deliveryBadgeEn: string;
  deliveryBadgeKm: string;
  accentFrom: string;
  accentTo: string;
  glowColor: string;
  fields: AccountFieldConfig[];
  hasPassFilter: boolean;
  passFilterLabelEn?: string;
  passFilterLabelKm?: string;
  specialFilterLabelEn?: string;
  specialFilterLabelKm?: string;
  currencyFilterLabelEn?: string;
  currencyFilterLabelKm?: string;
  howToFindEn: string[];
  howToFindKm: string[];
  exampleIdDisplay: string;
  packages: TopupPackage[];
}

export type PaymentMethodId = "khqr" | "aba" | "acleda" | "wing";

export interface AccountInputValues {
  userId: string;
  zoneId: string;
  server: string;
}

export interface PlayerVerificationResult {
  valid: boolean;
  verified: boolean;
  nickname?: string;
  avatarUrl?: string;
  region?: string;
  source?: string;
  errorKey?:
    | "tooManyRequests"
    | "lookupUnavailable"
    | "playerNotFound"
    | "mlbbPlayerNotFound"
    | "errRequired"
    | "errMcggUserId"
    | "errMlbbUserId"
    | "errMlbbZoneId"
    | "errNumericId"
    | "errGenshinUid"
    | "errGenshinServer"
    | "errHokId"
    | "errRiotId"
    | "errRobloxUsername";
}

export type OrderStatus = "completed" | "processing" | "expired";

export interface TopupOrder {
  orderId: string;
  gameSlug: GameSlug;
  gameName: string;
  packageId: string;
  packageNameEn: string;
  packageNameKm: string;
  accountDisplay: string;
  playerIdRaw: string;
  verifiedNickname?: string;
  paymentMethod: PaymentMethodId;
  promoCode?: string;
  discountUsd?: number;
  amountUsd: number;
  amountKhr: number;
  status: OrderStatus;
  paymentConfirmed?: boolean;
  paymentToken?: string;
  allowDemoSimulate?: boolean;
  createdAt: string;
  completedAt?: string;
}

export interface KhqrPaymentSession {
  orderId: string;
  order?: TopupOrder;
  paymentToken?: string;
  qrPayload: string;
  md5?: string;
  merchantName: string;
  merchantCity: string;
  amountUsd: number;
  amountKhr: number;
  paymentMethod: PaymentMethodId;
  expiresAt: number;
  ttlSeconds: number;
  mode?: "live-khqr" | "demo-khqr";
  canAutoVerify?: boolean;
  allowDemoSimulate?: boolean;
}
