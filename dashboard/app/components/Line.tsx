// One check line as a row that opens in place. Closed: its state, name, the value measured, the trend of the last
// results and a badge. Open: what was found and why it matters, how to fix it (the explanation from kautkata.com, with
// the admin page where it is changed and "Check only this" to see whether it worked), and its past results.
// Styles: app/styles/scan.css.
import { useEffect, useState } from "react";
import { adminUrl, isShopify, nameOf, whyOf } from "../lib/fix";
import { loadHelp, type Help } from "../lib/help";
import type { Row } from "../lib/rows";
import { trend, valueText } from "../lib/values";
import { sectionKey, tipKey } from "../i18n/source";
import { useI18n } from "../i18n/t";
import { HelpText, SITE } from "./HelpText";
import { usePage } from "./Shell";
import { StateIcon } from "./StateIcon";

/** The last values as a line, oldest first. Its numbers are in the row's history, so it is hidden from screen readers. */
function Sparkline({ points, width, height }: { points: number[]; width: number; height: number }) {
  const min = Math.min(...points), span = Math.max(...points) - min;
  const x = (i: number) => 1 + (i * (width - 2)) / (points.length - 1);
  const y = (v: number) => (span ? 1 + (1 - (v - min) / span) * (height - 2) : height / 2);
  return (
    <svg className="kk-spark" width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      <polyline points={points.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} />
    </svg>
  );
}

const isBad = (r: Row) => r.state === "problem" || r.state === "warn";

function useName(row: Row): string {
  const { t } = useI18n();
  const [section, line] = row.item?.split("/") ?? [];
  const lineName = row.item ? t(tipKey(section!, line!, "name")) : "";
  if (row.metric && row.metric !== "score") return t(`metric.${row.metric}`);
  // With the value beside it, the line's own name says it shortest; without one, the finding has to.
  if (row.finding && !(row.value && lineName)) return nameOf(row.finding, t);
  return lineName;
}

/** where: the section's name, on the dashboard. */
export function LineRow({ row, slug, measured = true, where }: { row: Row; slug: string; measured?: boolean; where?: string }) {
  const i18n = useI18n();
  const { t, date } = i18n;
  const [opened, setOpened] = useState(false);
  const name = useName(row);
  const points = trend(row.looks.map((l) => l.value));
  const { state, age } = row;
  const tone = state === "problem" ? "critical" : "warning";
  const value = row.value ? valueText(row.value, i18n) : "";

  return (
    <li>
      <details className="kk-check" onToggle={(e) => setOpened(e.currentTarget.open)}>
        <summary>
          <StateIcon state={state} />
          <span className={isBad(row) ? "kk-check-name kk-strong" : "kk-check-name"}>
            {name}
            {where && <span className="kk-muted kk-where">{where}</span>}
          </span>
          {row.noValue ? (
            <span className="kk-check-value kk-muted" role="img" aria-label={t("results.noValue")} title={t("results.noValue")}>—</span>
          ) : (
            <span className="kk-check-value">{value}</span>
          )}
          <span className="kk-check-trend">{new Set(points).size > 1 && <Sparkline points={points} width={48} height={8} />}</span>
          <span className="kk-badges">
            {isBad(row) && <s-badge tone={tone}>{t(state === "problem" ? "results.problem" : "results.warning")}</s-badge>}
            {isBad(row) && age && age.kind !== "since" && (
              <s-badge tone={tone}>{age.kind === "broken" ? t("finding.broken", { date: date(age.at) }) : t(`finding.${age.kind}`)}</s-badge>
            )}
            {row.fixed ? (
              <s-badge tone="success">{t("finding.fixed")}</s-badge>
            ) : state === "pass" ? (
              <s-badge tone="success">{t("results.pass")}</s-badge>
            ) : state === "none" ? (
              <s-badge>{t("finding.none")}</s-badge>
            ) : state === "na" ? (
              <s-badge>{t("finding.na")}</s-badge>
            ) : state === "never" ? (
              <s-badge>{t(measured ? "sections.notYet" : "results.notChecked")}</s-badge>
            ) : null}
          </span>
          <span className="kk-check-open">
            {isBad(row) && row.item && <span className="kk-check-fix">{t("help.fix")}</span>}
            <s-icon type={opened ? "chevron-up" : "chevron-down"} color="subdued" />
          </span>
        </summary>
        {opened && <Opened row={row} slug={slug} name={name} points={points} />}
      </details>
    </li>
  );
}

function Opened({ row, slug, name, points }: { row: Row; slug: string; name: string; points: number[] }) {
  const { t, locale } = useI18n();
  const { shop, check } = usePage();
  const { item, finding } = row;
  const [help, setHelp] = useState<Help | null | undefined>(item ? undefined : null);
  useEffect(() => {
    if (!item) return;
    let gone = false;
    loadHelp(locale, item).then((h) => !gone && setHelp(h));
    return () => {
      gone = true;
    };
  }, [item, locale]);

  const bad = isBad(row);
  const why = bad && finding ? whyOf(finding, t) : null;
  const admin = bad && item && adminUrl(shop, item);
  const said = finding && finding.title !== name ? [finding.title] : row.said;

  return (
    <div className="kk-check-body">
      {said.map((x) => (
        <p key={x}>{x}</p>
      ))}
      {row.noValue && <p>{t("results.noValue")}</p>}
      {help === undefined && <s-spinner accessibilityLabel={t("help.loading")} />}
      {help && !bad && <p className="kk-muted"><HelpText text={help.what} /></p>}
      {why ? <p className="kk-muted"><HelpText text={why} /></p> : help && bad && !finding && <p className="kk-muted"><HelpText text={help.why} /></p>}
      {help && bad && (
        <div>
          <h3>{t("help.fix")}</h3>
          <ol>
            {help.fix.map((x, i) => (
              <li key={i}><HelpText text={x} /></li>
            ))}
          </ol>
          {help.shopify && isShopify(shop) && (
            <p>
              <strong>{t("help.shopify")}:</strong> <HelpText text={help.shopify} />
            </p>
          )}
        </div>
      )}
      {bad && (
        <div className="kk-section-foot">
          {admin && (
            <s-button variant="primary" href={admin} target="_blank" icon="external">
              {t("help.admin")}
            </s-button>
          )}
          <s-button disabled={!check.can || check.needsPassword || undefined} onClick={() => check.onCheck(slug)}>
            {t("sections.checkOnly")}
          </s-button>
        </div>
      )}
      <PastLooks row={row} slug={slug} points={points} />
      {item && (
        <p>
          <s-link href={`${SITE}/checks/${item}`} target="_blank" accessibilityLabel={`${t("help.fullPage")}: ${name}`}>
            {t("help.fullPage")}
          </s-link>
        </p>
      )}
    </div>
  );
}

/** What each result said about the line, newest first, with the value where it has one. */
function PastLooks({ row, slug, points }: { row: Row; slug: string; points: number[] }) {
  const i18n = useI18n();
  const { t, date, dateTime } = i18n;
  if (!row.looks.length) return null;
  const words = { problem: t("results.problem"), warn: t("results.warning"), pass: t("results.pass"), none: t("finding.none"), unknown: "" };
  return (
    <div>
      <h3>
        {t("sections.history")}
        {isBad(row) && row.age?.kind === "since" && <span className="kk-muted"> · {t("finding.since", { date: date(row.age.at) })}</span>}
      </h3>
      {new Set(points).size > 1 && <Sparkline points={points} width={240} height={40} />}
      <ul className="kk-looks">
        {row.looks.map((l) => (
          <li key={l.at}>
            <StateIcon state={l.state} />
            <span>
              <time dateTime={l.at}>{dateTime(l.at)}</time> <span className="kk-muted">{l.only ? t(sectionKey(slug, "title")) : t("sections.historyFull")}</span>
            </span>
            <span className="kk-look-said">{l.value ? valueText(l.value, i18n) : l.values.filter((x) => x !== row.finding?.title).join(" · ")}</span>
            <span className="kk-muted">{words[l.state]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
