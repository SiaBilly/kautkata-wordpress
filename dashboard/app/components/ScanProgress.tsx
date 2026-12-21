// What the merchant sees while a scan runs, at the top of every page: the progress bar, the step being measured and the
// time left, and a "While you wait" tip about the section being measured, from the explanation pages on kautkata.com.
// Styles: app/styles/scan.css.
import { useEffect, useMemo, useState } from "react";
import checks from "../data/checks.json";
import { currentStep } from "../lib/progress";
import type { ScanView } from "../lib/scans.server";
import { sectionKey, stepKey, tipKey } from "../i18n/source";
import { useI18n, type I18n } from "../i18n/t";
import { isRtl } from "../i18n/locales";

const SITE = "https://kautkata.com";
const TIP_EVERY = 12_000;

function timeLeft(s: number | null, { t, num }: I18n): string | null {
  if (s === null) return null;
  if (s < 60) return t("progress.secondsLeft", { n: num(Math.max(5, Math.round(s / 5) * 5)) });
  return t("progress.minutesLeft", { n: num(Math.round(s / 60)) });
}

/** "Check only this": the one section the scan measures. */
const onlyOf = (scan: ScanView) => (scan.sections?.length === 1 ? scan.sections[0]! : null);
const progressOf = (scan: ScanView) => (scan.status === "running" ? scan.progress : null);

export function ScanProgress({ scan }: { scan: ScanView }) {
  const i18n = useI18n();
  const { t, num } = i18n;
  const p = progressOf(scan);
  const only = onlyOf(scan);
  const pct = p && p.total && p.done > 0 ? Math.round((p.done / p.total) * 100) : null;
  const queued = scan.status === "queued";
  const status = queued ? t("progress.queued") : pct === null ? t("progress.starting") : t("progress.measuring", { step: t(stepKey(currentStep(p?.last ?? null, scan.sections).label)) });

  return (
    <s-section accessibilityLabel={t("progress.scanningTitle")}>
      <div className="kk-progress">
        <h2>{queued ? t("progress.waitingTitle") : only ? t("progress.checkingTitle", { section: t(sectionKey(only, "title")) }) : t("progress.scanningTitle")}</h2>
        <div
          className={pct === null ? "kk-track is-waiting" : "kk-track"}
          role="progressbar"
          aria-labelledby="kk-scan-status"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct ?? undefined}
        >
          {pct !== null && <div className="kk-fill" style={{ width: `${Math.max(pct, 4)}%` }} />}
        </div>
        <p id="kk-scan-status" role="status">
          {status}
        </p>
        <p className="kk-status">
          {p && pct !== null && <span>{t("progress.step", { n: num(Math.min(p.done + 1, p.total)), total: num(p.total) })}</span>}
          <span>{timeLeft(p?.left ?? null, i18n) ?? t("progress.usually")}</span>
        </p>
        <p className="kk-status">{t("progress.leave")}</p>
        <ScanTip scan={scan} />
      </div>
    </s-section>
  );
}

function ScanTip({ scan }: { scan: ScanView }) {
  const { t, locale } = useI18n();
  const section = onlyOf(scan) ?? currentStep(progressOf(scan)?.last ?? null).section;

  // A new tip every 12 s, and at once when the section changes.
  const tips = useMemo(() => checks.tips.filter((t) => t.section === section), [section]);
  // Start at 0 so server and browser render the same tip, then pick a random one in the browser.
  const [n, setN] = useState(0);
  useEffect(() => setN(Math.floor(Math.random() * 1000)), []);
  useEffect(() => {
    const t = setInterval(() => setN((x) => x + 1), TIP_EVERY);
    return () => clearInterval(t);
  }, [section]);
  const tip = tips.length ? tips[n % tips.length]! : null;
  if (!tip) return null;

  return (
    <div className="kk-tip" key={`${tip.section}/${tip.item}`}>
      <s-icon type="lightbulb" />
      <div>
        <h3>{t("progress.tipTitle")}</h3>
        <p>{t(tipKey(tip.section, tip.item, "text"))}</p>
        <a href={`${SITE}/checks/${tip.section}/${tip.item}`} target="_blank" rel="noreferrer">
          {t(tipKey(tip.section, tip.item, "name"))}
          {!locale.startsWith("en") && <span> ({t("progress.englishPage")})</span>} <span aria-hidden="true">{isRtl(locale) ? "←" : "→"}</span>
        </a>
      </div>
    </div>
  );
}
