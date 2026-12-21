// The full report: the offer (or why not now) and the reports bought so far.
// Styles: app/styles/scan.css (design website-audit-waiting.html).
import { useI18n } from "../i18n/t";
import { SITE } from "./HelpText";
import type { FullReportView } from "../lib/full-report.server";

export type FullReportOffer = { canBuy: boolean; locked: boolean; buying: boolean; onBuy: () => void; reports: FullReportView[]; justBought: boolean };

/** offer.onBuy opens Shopify's one-time charge. */
export function FullReport({ offer }: { offer: FullReportOffer }) {
  const { t, dateTime } = useI18n();

  return (
    <s-section heading={t("results.fullReportTitle")}>
      <div className="kk-section">
        <p className="kk-muted">{t("results.fullReportCopy")}</p>
        {offer.justBought && <s-banner tone="success">{t("results.bought")}</s-banner>}
        <p className="kk-muted">{t("results.fullReportPrice")}</p>
        {offer.locked && <p className="kk-muted">{t("results.fullReportLocked")}</p>}
        <div className="kk-section-foot">
          <s-button onClick={offer.onBuy} disabled={!offer.canBuy || offer.buying || undefined}>
            {offer.buying ? t("results.buying") : t("results.fullReport")}
          </s-button>
          <s-button variant="tertiary" href={`${SITE}/sample`} target="_blank">
            {t("results.sample")}
          </s-button>
        </div>
        {offer.reports.length > 0 && (
          <div className="kk-reports">
            <h3>{t("results.yourReports")}</h3>
            <ul>
              {offer.reports.map((r) => (
                <li key={r.createdAt}>
                  <span className="kk-strong">{r.domain}</span>
                  <span className="kk-muted">
                    <time dateTime={r.createdAt}>{dateTime(r.createdAt)}</time>
                    {r.test ? ` · ${t("results.testCharge")}` : ""}
                    {r.orderUrl ? "" : ` · ${t("results.reportPending")}`}
                  </span>
                  {r.orderUrl && (
                    <s-link href={r.orderUrl} target="_blank" accessibilityLabel={`${t("results.openReport")}: ${r.domain}, ${dateTime(r.createdAt)}`}>
                      {t("results.openReport")}
                    </s-link>
                  )}
                </li>
              ))}
            </ul>
            <p className="kk-muted">{t("results.invoice")}</p>
          </div>
        )}
      </div>
    </s-section>
  );
}
