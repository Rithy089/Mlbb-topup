import { Headphones, QrCode, ShieldCheck, Zap } from "lucide-react";
import { useI18n } from "../i18n/useI18n";

export function TrustStrip() {
  const { t } = useI18n();

  const items = [
    {
      icon: Zap,
      title: t("trustInstantTitle"),
      desc: t("trustInstantDesc"),
      color: "text-cyan-300 bg-cyan-400/10 border-cyan-400/20",
    },
    {
      icon: QrCode,
      title: t("trustKhqrTitle"),
      desc: t("trustKhqrDesc"),
      color: "text-rose-300 bg-[#E1232E]/15 border-[#E1232E]/30",
    },
    {
      icon: ShieldCheck,
      title: t("trustSafeTitle"),
      desc: t("trustSafeDesc"),
      color: "text-emerald-300 bg-emerald-400/10 border-emerald-400/20",
    },
    {
      icon: Headphones,
      title: t("trustSupportTitle"),
      desc: t("trustSupportDesc"),
      color: "text-amber-300 bg-amber-400/10 border-amber-400/20",
    },
  ];

  return (
    <section className="trust-strip grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <div
            key={item.title}
            className="glass-surface flex items-center gap-3 rounded-2xl p-3 sm:p-3.5 transition hover:border-white/15"
          >
            <div
              className={`flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl border ${item.color}`}
            >
              <Icon className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs sm:text-sm font-bold text-white">{item.title}</p>
              <p className="hidden sm:block truncate text-[11px] sm:text-xs text-slate-400">{item.desc}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
