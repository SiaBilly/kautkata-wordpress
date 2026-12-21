// The storefront password, above everything else while the store has one: no scan works without it, so it is a warning
// until the password is saved, then one line. "Save" keeps it in this browser tab only (sessionStorage), so a reload
// doesn't ask for it again; nothing is sent before a scan starts.
// Styles: app/styles/scan.css.
import { useEffect, useState } from "react";
import { useI18n } from "../i18n/t";

/** The storefront password typed on this page, and the one saved in this tab for this store address. */
export function usePassword(host: string) {
  const key = `kautkata:storefront:${host}`;
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState(false);
  // A browser that blocks storage in the admin's frame throws: the password then lasts as long as the page.
  useEffect(() => {
    try {
      const kept = sessionStorage.getItem(key);
      if (kept) {
        setValue(kept);
        setSaved(true);
      }
    } catch {
      /* nothing kept */
    }
  }, [key]);
  return {
    value,
    saved,
    onInput: (v: string) => {
      setValue(v);
      setSaved(false);
    },
    onSave: () => {
      try {
        sessionStorage.setItem(key, value);
      } catch {
        /* kept on the page only */
      }
      setSaved(true);
    },
    onChange: () => setSaved(false),
  };
}

/** quiet: there are results to read already, so the password is only for the next scan. */
export function PasswordBanner({ value, saved, onInput, onSave, onChange, quiet }: ReturnType<typeof usePassword> & { quiet: boolean }) {
  const { t } = useI18n();
  if (saved)
    return (
      <s-banner tone="info">
        <div className="kk-password">
          <span className="kk-password-field">{t("password.savedInTab")}</span>
          <button type="button" className="kk-link" onClick={onChange}>
            {t("password.change")}
          </button>
        </div>
      </s-banner>
    );
  return (
    <s-banner tone={quiet ? "info" : "warning"} heading={t("start.passwordHeading")}>
      <s-stack gap="small">
        <p>{t("start.passwordNote")}</p>
        <div className="kk-password">
          {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Enter in the field saves */}
          <div className="kk-password-field" onKeyDown={(e) => e.key === "Enter" && value && onSave()}>
            <s-password-field
              label={t("start.password")}
              labelAccessibilityVisibility="exclusive"
              placeholder={t("start.passwordPlaceholder")}
              autocomplete="off"
              value={value}
              onInput={(e) => onInput(e.currentTarget.value)}
            />
          </div>
          <s-button onClick={onSave} disabled={!value || undefined}>
            {t("password.save")}
          </s-button>
        </div>
      </s-stack>
    </s-banner>
  );
}
