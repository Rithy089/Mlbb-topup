import { FileText, X } from "lucide-react";
import { Dialog } from "radix-ui";
import { useI18n } from "../i18n/useI18n";

interface CheckoutTermsProps {
  accepted: boolean;
  disabled: boolean;
  onChange: (accepted: boolean) => void;
}

export function CheckoutTerms({ accepted, disabled, onChange }: CheckoutTermsProps) {
  const { t } = useI18n();
  const sections = [
    [t("termsAccountTitle"), t("termsAccount")],
    [t("termsPaymentTitle"), t("termsPayment")],
    [t("termsDeliveryTitle"), t("termsDelivery")],
    [t("termsSupportTitle"), t("termsSupport")],
  ];

  return (
    <div className="flex flex-wrap items-center gap-x-1 text-xs font-semibold leading-relaxed text-slate-200">
      <label className="inline-flex min-h-10 cursor-pointer items-center gap-2">
        <input
          type="checkbox"
          required
          checked={accepted}
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          aria-label={`${t("termsAgree")} ${t("termsTitle")}`}
          className="h-[18px] w-[18px] cursor-pointer accent-cyan-400 focus-visible:outline-offset-2 focus-visible:outline-cyan-300"
        />
        {t("termsAgree")}
      </label>
      <Dialog.Root>
        <Dialog.Trigger disabled={disabled} className="min-h-10 font-bold text-cyan-300 underline decoration-cyan-400/60 underline-offset-4 hover:text-cyan-100">
          {t("termsTitle")}
        </Dialog.Trigger>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm animate-fade-in" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[85dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 flex-col rounded-3xl border border-cyan-300/20 bg-[#092033] text-white shadow-2xl">
            <div className="flex items-center gap-3 border-b border-white/10 px-5 py-3">
              <FileText className="h-5 w-5 shrink-0 text-cyan-300" aria-hidden />
              <Dialog.Title className="flex-1 text-base font-extrabold">{t("termsTitle")}</Dialog.Title>
              <Dialog.Close aria-label={t("termsClose")} className="rounded-lg p-2 text-slate-300 hover:bg-white/10">
                <X className="h-5 w-5" />
              </Dialog.Close>
            </div>
            <div tabIndex={0} className="overflow-y-auto overscroll-contain px-5 py-4 text-sm leading-6">
              <Dialog.Description className="text-slate-300">{t("termsIntro")}</Dialog.Description>
              <ol className="mt-4 space-y-4">
                {sections.map(([title, body]) => (
                  <li key={title}>
                    <h3 className="font-bold text-cyan-200">{title}</h3>
                    <p className="mt-1 text-slate-200">{body}</p>
                  </li>
                ))}
              </ol>
            </div>
            <div className="border-t border-white/10 p-4">
              <Dialog.Close className="w-full rounded-xl bg-cyan-300 px-4 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-200">
                {t("termsClose")}
              </Dialog.Close>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
