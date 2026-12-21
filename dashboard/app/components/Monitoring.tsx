// Monthly monitoring: the offer, or the plan that runs (next report, the latest note on what changed, the reports, where
// to manage it). The plan runs on kautkata.com (www/worker/monitor.ts); the host takes the money (lib/monitor.server.ts).
// Styles: app/styles/scan.css.
import { useState } from "react";
import { useI18n } from "../i18n/t";
import { isLive, type MonitorCard } from "../lib/monitor";

export type MonitoringOffer = MonitorCard & { starting: boolean; onStart: (competitor: string) => void; competitors: string[] };

export function Monitoring({ offer }: { offer: MonitoringOffer }) {
  const { t, tp, dateTime } = useI18n();
  const [rival, setRival] = useState(offer.competitors[0] ?? "");
  const m = offer.monitor;
  if (!offer.open && !isLive(m)) return null;

  if (isLive(m)) {
    const note = m!.reports.find((r) => r.kind === "monthly" && r.note);
    return (
      <s-section heading={t("mon.title")}>
        <div className="kk-section">
          <p>
            {m!.status === "cancelling" && m!.until
              ? t("mon.cancelling", { date: dateTime(m!.until) })
              : m!.next && Date.parse(m!.next) > Date.now()
                ? t("mon.active", { date: dateTime(m!.next) })
                : t("mon.soon")}
            {m!.competitor ? ` ${t("mon.rival", { domain: m!.competitor })}` : ""}
          </p>
          {note && (
            <div className="kk-note">
              <h3>{t("mon.noteTitle")}</h3>
              {note.note!.split(/\n{2,}/).map((x, i) => <p key={i}>{x.trim()}</p>)}
            </div>
          )}
          {m!.reports.length > 0 && (
            <ul className="kk-reports">
              {m!.reports.slice(0, 6).map((r) => (
                <li key={r.id}>
                  <span className="kk-strong">{t(`mon.kind.${r.kind}`)}</span>
                  <span className="kk-muted">
                    <time dateTime={r.at}>{dateTime(r.at)}</time>
                    {r.kind === "weekly" && r.changes ? ` · ${r.changes.newProblems ? tp("mon.newProblems", r.changes.newProblems) : t("mon.quiet")}` : ""}
                    {r.kind === "monthly" && r.changes ? ` · ${t("mon.changes", r.changes)}` : ""}
                  </span>
                  <s-link href={`https://kautkata.com/order/${r.id}`} target="_blank">{t("results.openReport")}</s-link>
                </li>
              ))}
            </ul>
          )}
          <div className="kk-section-foot">
            <s-button href={m!.manage} target="_blank">{t("mon.manage")}</s-button>
          </div>
          <p className="kk-muted">{t(m!.cancelHere ? "mon.cancelHere" : "mon.cancelHost")}</p>
        </div>
      </s-section>
    );
  }

  return (
    <s-section heading={t("mon.title")}>
      <div className="kk-section">
        <p className="kk-muted">{t("mon.copy")}</p>
        <ul className="kk-list">
          {[1, 2, 3, 4].map((n) => <li key={n}>{t(`mon.get.${n}`)}</li>)}
        </ul>
        <s-text-field label={t("mon.rivalField")} placeholder="theirstore.com" value={rival} autocomplete="off" onInput={(e) => setRival(e.currentTarget.value)} />
        <p className="kk-muted">{t("mon.price")}</p>
        <div className="kk-section-foot">
          <s-button onClick={() => offer.onStart(rival)} disabled={offer.starting || undefined}>
            {offer.starting ? t("results.buying") : t("mon.start")}
          </s-button>
        </div>
      </div>
    </s-section>
  );
}
