// One of the dashboard's scores, with its rating and how it changed since the result before.
// Styles: app/styles/scan.css.
import type { Metric } from "../lib/summary";
import { isScore, metricValue, valueText } from "../lib/values";
import { useI18n } from "../i18n/t";

/** Up is good for scores and days, down for everything else. */
const better = (id: string, by: number) => (isScore(id) || id === "cert-days" ? by > 0 : by < 0);

export function MetricBox({ label, m, before }: { label: string; m: Metric; before?: Metric }) {
  const i18n = useI18n();
  const { t } = i18n;
  const now = valueText(metricValue(m), i18n), was = before && valueText(metricValue(before), i18n);
  const good = before && better(m.id, m.value - before.value);
  return (
    <div className="kk-metric">
      <dt>{label}</dt>
      <dd>
        <strong>{now}</strong>
      </dd>
      <dd className="kk-metric-foot">
        {m.status !== "info" && <s-badge tone={({ ok: "success", warn: "warning", problem: "critical" } as const)[m.status]}>{t(`metric.${m.status}`)}</s-badge>}
        {/* The certificate loses a day every day: no news. */}
        {before && was !== now && m.id !== "cert-days" && (
          <span className="kk-change">
            <span className={good ? "is-better" : "is-worse"} aria-hidden="true">
              <s-icon type={m.value > before.value ? "arrow-up" : "arrow-down"} tone={good ? "success" : "critical"} />
            </span>
            <span>{t("dash.before", { n: was! })}</span>
          </span>
        )}
      </dd>
    </div>
  );
}
