// "Compare with a competitor": the store's score and group scores beside up to three others', and the lines they have in
// order and the store doesn't. The scans run like the store's own (lib/compare.server.ts).
// Styles: app/styles/scan.css.
import { useEffect, useState } from "react";
import checks from "../data/checks.json";
import { behind, MAX_COMPETITORS, type Competitor } from "../lib/compare";
import { scoreOf } from "../lib/score";
import { groupKey, sectionKey } from "../i18n/source";
import { useI18n } from "../i18n/t";
import { LineRow } from "./Line";
import { usePage } from "./Shell";

/** How many lines it lists before "Show all". */
const FIRST = 5;

const isRunning = (c: Competitor) => c.status === "queued" || c.status === "running";

export function Compare() {
  const { t, num } = useI18n();
  const { host, board, compare } = usePage();
  const { competitors, left, sending, added, onCompare } = compare;
  const [address, setAddress] = useState("");
  const [all, setAll] = useState(false);
  // The field empties once the store is on the list; after a refusal the address stays, to be corrected.
  useEffect(() => setAddress(""), [added]);
  const add = () => address.trim() && !sending && onCompare("add", address);
  const own = scoreOf(board);
  const measured = competitors.filter((c) => c.at);
  const list = behind(board, measured);
  const scores: { id: string; name: string; of: (s: { total: number | null; groups: Record<string, number | null> }) => number | null }[] = [
    { id: "total", name: t("score.title"), of: (s) => s.total },
    ...checks.groups.map((g) => ({ id: g.id, name: t(groupKey(g.id)), of: (s: { groups: Record<string, number | null> }) => s.groups[g.id] ?? null })),
  ];

  return (
    <s-section heading={t("compare.title")}>
      <s-stack gap="base">
        <p className="kk-muted">{t("compare.copy", { n: num(MAX_COMPETITORS) })}</p>
        {compare.error && <s-banner tone="critical">{t(compare.error)}</s-banner>}

        {competitors.length > 0 && (
          <div className="kk-compare">
            <table>
              <thead>
                <tr>
                  <td />
                  <th scope="col">
                    {t("compare.you")}
                    <span className="kk-muted kk-where">{host}</span>
                  </th>
                  {competitors.map((c) => (
                    <th key={c.domain} scope="col">
                      {c.domain}
                      <CompetitorState c={c} />
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {scores.map(({ id, name, of }) => (
                  <tr key={id}>
                    <th scope="row">{name}</th>
                    {[own, ...competitors].map((s, i) => {
                      const n = of(s);
                      return <td key={i}>{n === null ? <span className="kk-muted">–</span> : num(n)}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td />
                  <td />
                  {competitors.map((c) => (
                    <td key={c.domain}>
                      <div className="kk-compare-do">
                        {!isRunning(c) && left > 0 && (
                          <button type="button" className="kk-link" disabled={sending} onClick={() => onCompare("again", c.domain)} aria-label={`${t("start.buttonAgain")}: ${c.domain}`}>
                            {t("start.buttonAgain")}
                          </button>
                        )}
                        <button type="button" className="kk-link" disabled={sending} onClick={() => onCompare("remove", c.domain)} aria-label={`${t("compare.remove")}: ${c.domain}`}>
                          {t("compare.remove")}
                        </button>
                      </div>
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {competitors.length < MAX_COMPETITORS && left > 0 && (
          // eslint-disable-next-line jsx-a11y/no-static-element-interactions -- Enter in the field adds the store
          <div className="kk-compare-add" onKeyDown={(e) => e.key === "Enter" && add()}>
            <div className="kk-password-field">
              <s-text-field label={t("compare.address")} placeholder="example.com" autocomplete="off" value={address} onInput={(e) => setAddress(e.currentTarget.value)} />
            </div>
            <s-button onClick={add} disabled={!address.trim() || sending || undefined}>
              {t(sending ? "start.starting" : "compare.add")}
            </s-button>
          </div>
        )}
        {!left && <p className="kk-muted">{t("compare.error.day")}</p>}

        {list.length > 0 ? (
          <div>
            <h3>{t("compare.behind")}</h3>
            <ul className="kk-rows kk-compare-lines">
              {(all ? list : list.slice(0, FIRST)).map((b) => (
                <LineRow key={`${b.slug} ${b.row.key}`} row={b.row} slug={b.slug} where={t("compare.where", { section: t(sectionKey(b.slug, "title")), hosts: b.hosts.join(", ") })} />
              ))}
            </ul>
            {!all && list.length > FIRST && (
              <p className="kk-more">
                <s-button onClick={() => setAll(true)}>{t("dash.showAll", { n: num(list.length) })}</s-button>
              </p>
            )}
          </div>
        ) : (
          measured.length > 0 && <p>{t("compare.ahead")}</p>
        )}
      </s-stack>
    </s-section>
  );
}

/** Under the store's address: being scanned, not reached, or when it was measured. */
function CompetitorState({ c }: { c: Competitor }) {
  const { t, date } = useI18n();
  const words = c.status === "queued" ? t("progress.waitingTitle") : c.status === "running" ? t("progress.scanningTitle") : c.status === "failed" ? t("compare.failed") : c.at && date(c.at);
  return (
    <span className="kk-muted kk-where" role="status">
      {words}
    </span>
  );
}
