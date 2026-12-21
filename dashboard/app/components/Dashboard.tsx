// The dashboard: what the store's results add up to, a status card per group, what to fix first, the scores, the past
// scans and the full report. With a past full scan picked (?run=): the status cards of that scan.
// Styles: app/styles/scan.css.
import { useState } from "react";
import { Link } from "react-router";
import checks from "../data/checks.json";
import { change, latestOf, runsOf, tally } from "../lib/groups";
import { fixFirst } from "../lib/rows";
import { scoreOf } from "../lib/score";
import { groupKey, sectionKey } from "../i18n/source";
import { useI18n } from "../i18n/t";
import { Compare } from "./Compare";
import { LineRow } from "./Line";
import { MetricBox } from "./Metrics";
import { ResultBadges } from "./ResultBadges";
import { usePage } from "./Shell";

const groupOf = (slug: string) => checks.sections.find((s) => s.slug === slug)?.group ?? null;

/** One count of a status card, and how it changed since the results before: green when that is good news, red when not. */
function Count({ tone, words, n, by }: { tone: "critical" | "warning" | "success"; words: string; n: number; by: number | undefined }) {
  const { t, num } = useI18n();
  if (!n && !by) return null;
  const good = tone === "success" ? (by ?? 0) > 0 : (by ?? 0) < 0;
  return (
    <li>
      <s-badge tone={n ? tone : "neutral"}>{words}</s-badge>
      {!!by && (
        <span className="kk-change">
          <span className={good ? "is-better" : "is-worse"} aria-hidden="true">
            <s-icon type={by > 0 ? "arrow-up" : "arrow-down"} tone={good ? "success" : "critical"} />
            {num(Math.abs(by))}
          </span>
          <span>{t("dash.before", { n: num(n - by) })}</span>
        </span>
      )}
    </li>
  );
}

function StatusCard({ group }: { group: string }) {
  const { t, tp, num } = useI18n();
  const { board, run, to, checkingGroups } = usePage();
  const past = run ? runsOf(board, group, Infinity).find((r) => r.at === run) : undefined;
  const results = run ? Object.values(past?.results ?? {}) : latestOf(board, group);
  const n = tally(results);
  const diff = change(board, group, run);
  const score = run ? null : scoreOf(board).groups[group];
  return (
    <s-section>
      <s-stack gap="small">
        <h2>
          <Link className="kk-plain" to={to({ group, run: past ? run : null })}>
            {t(groupKey(group))}
          </Link>
        </h2>
        {!run && checkingGroups.includes(group) ? (
          <s-badge tone="info">{t("sections.checking")}</s-badge>
        ) : results.length ? (
          <ul className="kk-status-counts">
            <Count tone="critical" words={tp("results.problemCount", n.problems)} n={n.problems} by={diff?.problems} />
            <Count tone="warning" words={tp("results.warningCount", n.warnings)} n={n.warnings} by={diff?.warnings} />
            <Count tone="success" words={t("dash.inOrder", { n: num(n.ok), total: num(results.length) })} n={n.ok} by={diff?.ok} />
          </ul>
        ) : (
          <s-badge>{t("sections.notYet")}</s-badge>
        )}
        {score != null && <p className="kk-muted">{t("score.group", { n: num(score) })}</p>}
      </s-stack>
    </s-section>
  );
}

/** The sections whose Lighthouse score the dashboard shows, and which of their numbers. */
const SCORES: [slug: string, id: string][] = [["speed", "score-mobile"], ["speed", "score-desktop"], ["accessibility", "score"], ["best-practices", "score"], ["search-engines", "score"]];

/** How many sections these scores come from: what PageSpeed Insights shows too. */
const LIGHTHOUSE_SECTIONS = new Set(SCORES.map(([slug]) => slug)).size;

/** The newest scores, each against the result before. */
function Scores() {
  const { t, num } = useI18n();
  const { board } = usePage();
  const boxes = SCORES.flatMap(([slug, id]) => {
    const [m, before] = (board.history[slug] ?? []).slice(0, 2).map((r) => r.metrics?.find((x) => x.id === id));
    return m ? [{ slug, id, m, before }] : [];
  });
  if (!boxes.length) return null;
  return (
    <s-section heading={t("dash.scores")}>
      <dl className="kk-metrics">
        {boxes.map(({ slug, id, m, before }) => (
          <MetricBox key={`${slug} ${id}`} label={id === "score" ? t(sectionKey(slug, "title")) : t(`metric.${id}`)} m={m} before={before} />
        ))}
      </dl>
      <p className="kk-muted">{t("metric.lab")}</p>
      <p className="kk-muted">{t("dash.pagespeed", { n: num(checks.sections.length - LIGHTHOUSE_SECTIONS) })}</p>
    </s-section>
  );
}

/** How many findings the dashboard lists before "Show all". */
const FIRST = 5;

/** The newest results' problems and warnings in the order to fix them; each opens in place. */
function FixFirst() {
  const { t, num } = useI18n();
  const { board } = usePage();
  const [all, setAll] = useState(false);
  const list = fixFirst(board);
  if (!list.length) return null;
  return (
    <s-section heading={t("dash.fixFirst")}>
      <ul className="kk-rows">
        {(all ? list : list.slice(0, FIRST)).map((row) => (
          <LineRow key={row.key} row={row} slug={row.slug} where={t(sectionKey(row.slug, "title"))} />
        ))}
      </ul>
      {!all && list.length > FIRST && (
        <p className="kk-more">
          <s-button onClick={() => setAll(true)}>{t("dash.showAll", { n: num(list.length) })}</s-button>
        </p>
      )}
    </s-section>
  );
}

/** How many fixes "Worth the most points" lists. */
const GAINS = 3;

/** The fixes that would raise the score most, each with its points. */
function Gains() {
  const { t, num } = useI18n();
  const { board } = usePage();
  const { gains } = scoreOf(board);
  if (!gains.length) return null;
  return (
    <s-section heading={t("score.gains")}>
      <ul className="kk-rows">
        {gains.slice(0, GAINS).map((g) => (
          <LineRow key={`${g.slug} ${g.row.key}`} row={g.row} slug={g.slug} where={t("score.gain", { n: num(g.points), where: t(sectionKey(g.slug, "title")) })} />
        ))}
      </ul>
    </s-section>
  );
}

/** The answer to "how is my store": the score, what the newest results add up to, and when they were measured. */
function Summary({ at }: { at: string }) {
  const { t, tp, tr, num, dateTime } = useI18n();
  const { host, board } = usePage();
  const n = tally(checks.groups.flatMap((g) => latestOf(board, g.id)));
  const clean = !n.problems && !n.warnings;
  const { total } = scoreOf(board);
  return (
    <div className="kk-summary">
      {total != null && (
        <p className="kk-score">
          <span className="kk-score-n">{num(total)}</span>
          <span className="kk-muted">
            {t("score.title")} · {t("score.of")}{" "}
            <a href="https://kautkata.com/score" target="_blank" rel="noopener noreferrer">
              {t("score.how")}
            </a>
          </span>
        </p>
      )}
      <h2>
        {clean
          ? t("dash.clean", { host })
          : t("dash.found", { problems: tp("results.problemCount", n.problems), warnings: tp("results.warningCount", n.warnings), host })}
      </h2>
      <p className="kk-muted">{tr("dash.lastScan", { time: <time dateTime={at}>{dateTime(at)}</time> })}</p>
    </div>
  );
}

/** Every scan of the store: a full one opens its totals here, a "Check only this" opens its section's group. */
function PastScans() {
  const { t, dateTime } = useI18n();
  const { board, run, to } = usePage();
  const runs = runsOf(board, null, 10);
  if (!runs.length) return null;
  return (
    <s-section heading={t("dash.pastScans")}>
      <ol className="kk-rows">
        {runs.map((r) => (
          <li key={r.at}>
            <Link className="kk-row" to={to({ group: r.only && groupOf(r.only), run: r.at })} aria-current={run === r.at ? "true" : undefined}>
              <span className="kk-grow">
                <time className="kk-strong" dateTime={r.at}>
                  {dateTime(r.at)}
                </time>{" "}
                <span className="kk-muted">{r.only ? t(sectionKey(r.only, "title")) : t("sections.historyFull")}</span>
              </span>
              <ResultBadges {...tally(Object.values(r.results))} />
            </Link>
          </li>
        ))}
      </ol>
    </s-section>
  );
}

export function Dashboard() {
  const { t, tr, dateTime } = useI18n();
  const { host, board, run, to, hasResults, report, bought } = usePage();
  const last = runsOf(board, null, 1)[0];
  return (
    <s-stack gap="base">
      {/* Back from paying: the thank-you first. */}
      {bought && report}
      {!hasResults && (
        <s-section heading={t("start.titleFirst")}>
          <p className="kk-muted">{tr("start.copy", { host: <strong>{host}</strong> })}</p>
        </s-section>
      )}
      {run ? (
        <s-banner tone="info">
          {tr("sections.pastResult", { time: <time dateTime={run}>{dateTime(run)}</time> })} <Link to={to({ group: null, run: null })}>{t("sections.showNewest")}</Link>
        </s-banner>
      ) : (
        last && <Summary at={last.at} />
      )}
      <div className="kk-cards">
        {checks.groups.map((g) => (
          <StatusCard key={g.id} group={g.id} />
        ))}
      </div>
      {!run && <Gains />}
      {!run && <FixFirst />}
      {!run && <Scores />}
      {!run && board.fullAt && <Compare />}
      <PastScans />
      {!bought && report}
    </s-stack>
  );
}
