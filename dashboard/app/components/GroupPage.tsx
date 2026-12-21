// One group of the report: a card per section with every line it checks, one row each (components/Line.tsx): problems and
// warnings, then what was fixed, then the rest. "History" beside the section's badge lists the section's results in a
// window; picking one shows it in the card. Shown before the first scan too, with nothing in it yet. With a past scan
// picked on the dashboard (?run=): what that scan found.
// Styles: app/styles/scan.css.
import { useState } from "react";
import { Link, Navigate, useParams } from "react-router";
import { runsOf, sectionsOf } from "../lib/groups";
import { isGroup } from "../lib/pane";
import { rowsOf } from "../lib/rows";
import type { SectionRun } from "../lib/scans.server";
import { UNMEASURED } from "../lib/sections";
import { isScore } from "../lib/values";
import { appliesTo } from "../lib/relevant";
import { sectionKey } from "../i18n/source";
import { useI18n } from "../i18n/t";
import { Dialog } from "./Dialog";
import { LineRow } from "./Line";
import { ResultBadges } from "./ResultBadges";
import { usePage } from "./Shell";

/** How many past results the window lists before "Show more". */
const RUNS_SHOWN = 10;

/** A section's results, newest first; picking one shows it in the card. */
function Runs({ runs, shown, onPick }: { runs: SectionRun[]; shown: string | undefined; onPick: (at: string) => void }) {
  const { t, num, dateTime } = useI18n();
  const [all, setAll] = useState(false);
  const rest = runs.length - RUNS_SHOWN;
  return (
    <div className="kk-runs">
      <ul>
        {(all ? runs : runs.slice(0, RUNS_SHOWN)).map((r) => (
          <li key={r.at}>
            <button type="button" className="kk-run" aria-current={r.at === shown ? "true" : undefined} onClick={() => onPick(r.at)}>
              <time dateTime={r.at}>{dateTime(r.at)}</time>
              <ResultBadges {...r} />
            </button>
          </li>
        ))}
      </ul>
      {!all && rest > 0 && (
        <button type="button" className="kk-link" onClick={() => setAll(true)}>
          {t("sections.more", { n: num(rest) })}
        </button>
      )}
    </div>
  );
}

/** past: the result of the past scan being looked at; the card is then only that result. */
function SectionCard({ slug, past }: { slug: string; past?: SectionRun }) {
  const { t, tr, num, date, dateTime } = useI18n();
  const { host, mailDomain, connected, board, check } = usePage();
  const [showRuns, setShowRuns] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const latest = board.latest[slug];
  const runs = board.history[slug] ?? [];
  const old = picked && picked !== latest?.at ? runs.find((r) => r.at === picked) : undefined;
  const r = past ?? old ?? latest;
  const rows = rowsOf(slug, r && { ...r, only: r.only }, runs);
  const checking = !past && check.checking.includes(slug);
  const measured = !UNMEASURED.has(slug);
  // The domain's own checks, on a store that still has Shopify's address (Email still applies to a sender domain of its own).
  const applies = !!past || !!latest || appliesTo(slug, host, mailDomain);

  const historyWords = t("finding.history", { n: num(runs.length) });
  const title = t(sectionKey(slug, "title"));

  return (
    <s-section>
      <div className="kk-section" id={slug} tabIndex={-1}>
          <div className="kk-section-head">
            <h2>{title}</h2>
            {checking ? (
              <s-badge tone="info">{t("sections.checking")}</s-badge>
            ) : r && r.status !== "skipped" ? (
              <ResultBadges {...r} />
            ) : (
              <s-badge>{t(!applies ? "finding.na" : measured ? "sections.notYet" : "results.notChecked")}</s-badge>
            )}
            {measured && applies && !past && (
              <div className="kk-section-do">
                <s-button disabled={!check.can || check.needsPassword || undefined} onClick={() => check.onCheck(slug)}>
                  {t("sections.checkOnly")}
                </s-button>
                {runs.length > 1 && <s-button onClick={() => setShowRuns(true)}>{historyWords}</s-button>}
              </div>
            )}
          </div>
          <p className="kk-muted">
            {t(sectionKey(slug, "short"))}
            {r && applies && <> {tr("sections.checked", { time: <time dateTime={r.at}>{date(r.at)}</time> })}.</>}
          </p>
          {!applies && <p>{connected ? t("finding.naDomainConnected", { domain: connected }) : t("finding.naDomain")}</p>}
          {!measured && <p className="kk-muted">{t("sections.notMeasured")}</p>}
          {old && (
            <p className="kk-old" role="status">
              {tr("sections.pastResult", { time: <time dateTime={old.at}>{dateTime(old.at)}</time> })}{" "}
              <button type="button" className="kk-link" onClick={() => setPicked(null)}>
                {t("sections.showNewest")}
              </button>
            </p>
          )}

          <ul className="kk-rows">
            {rows.map((row) => (
              <LineRow key={`${r?.at} ${row.key}`} row={applies ? row : { ...row, state: "na", looks: [], value: undefined, noValue: false }} slug={slug} measured={measured} />
            ))}
          </ul>
          {r?.metrics?.some((m) => isScore(m.id)) && <p className="kk-muted">{t("metric.lab")}</p>}
          {r && !r.findings && r.problems + r.warnings > 0 && <p className="kk-muted">{t("sections.onlyTotals")}</p>}
        <Dialog title={showRuns ? `${title}: ${t("sections.history")}` : null} onClose={() => setShowRuns(false)}>
          <Runs
            runs={runs}
            shown={r?.at}
            onPick={(at) => {
              setPicked(at);
              setShowRuns(false);
            }}
          />
        </Dialog>
      </div>
    </s-section>
  );
}

export function GroupPage() {
  const { t, tr, dateTime } = useI18n();
  const { id } = useParams();
  const { board, run, to } = usePage();
  if (!isGroup(id)) return <Navigate to={to({ group: null, run: null })} replace />;

  const past = run ? runsOf(board, id, Infinity).find((r) => r.at === run) : undefined;
  // A past scan shows only what it measured.
  const sections = sectionsOf(id).filter((s) => !past || past.results[s.slug]);

  return (
    <s-stack gap="base">
      {past && (
        <s-banner tone="info">
          {tr("sections.pastResult", { time: <time dateTime={past.at}>{dateTime(past.at)}</time> })} <Link to={to({ group: id, run: null })}>{t("sections.showNewest")}</Link>
        </s-banner>
      )}
      {/* key: another page or scan starts with every card at its newest result. */}
      {sections.map(({ slug }) => (
        <SectionCard key={`${slug} ${run}`} slug={slug} past={past?.results[slug]} />
      ))}
    </s-stack>
  );
}
