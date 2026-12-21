// The frame around every page of the app: title, "Scan again" and the report language in the page header, then the
// banners, the running scan, and the open page (routes/app._index.tsx, app.group.$id.tsx). Rendered by routes/app.tsx
// in the admin and routes/preview.tsx outside it. It stays mounted between pages, so a typed password does too.
// Styles: app/styles/scan.css.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, Outlet, useFetcher, useLocation, useOutletContext, useParams, useRevalidator, useSearchParams } from "react-router";
import checks from "../data/checks.json";
import type { dashboard, ScanActionResult } from "../lib/dashboard.server";
import type { Comparison } from "../lib/compare";
import type { CompareError } from "../lib/compare.server";
import { sectionsOf } from "../lib/groups";
import { addressOf, isGroup, type Pane } from "../lib/pane";
import { isMeasured, SECTION_SLUGS } from "../lib/sections";
import { parsePages, PICKED_MAX } from "../lib/picked-pages";
import { groupKey } from "../i18n/source";
import { REPORT_LOCALES } from "../i18n/locales";
import { useI18n } from "../i18n/t";
import { Dialog } from "./Dialog";
import { FullReport } from "./FullReport";
import { Monitoring } from "./Monitoring";
import { PasswordBanner, usePassword } from "./PasswordBanner";
import { ScanProgress } from "./ScanProgress";

const SUPPORT = "support@kautkata.com";

export type DashboardData = Awaited<ReturnType<typeof dashboard>>;

/** "Check only this", for the group pages. checking: the sections the running scan measures. */
export interface SectionChecks {
  can: boolean;
  needsPassword: boolean;
  checking: string[];
  onCheck: (slug: string) => void;
}

export interface Page extends Pick<DashboardData, "shop" | "host" | "mailDomain" | "connected" | "board"> {
  run: string | null;
  /** the address of a page of the app */
  to: (pane: Pane) => ReturnType<typeof addressOf>;
  check: SectionChecks;
  /** the groups the running scan measures something in */
  checkingGroups: string[];
  hasResults: boolean;
  compare: Comparison & {
    sending: boolean;
    error: CompareError | null;
    /** changes when a store was added */
    added: string;
    onCompare: (what: "add" | "again" | "remove", domain: string) => void;
  };
  /** the full report's card, null while there is nothing to offer */
  report: ReactNode;
  /** back from paying */
  bought: boolean;
}

export const usePage = () => useOutletContext<Page>();

/** The app's pages, for the menu: groups by their short names, since the admin's sidebar is narrow. */
export function usePages(base: string) {
  const { t } = useI18n();
  return [
    { group: null, href: base, name: t("dash.title") },
    ...checks.groups.map((g) => ({ group: g.id as string | null, href: `${base}/group/${g.id}`, name: t(`nav.${g.id}`) })),
  ];
}

/** The menu for /preview, like the admin's sidebar: the app's name with its pages under it. In the admin Shopify draws it
 *  (s-app-nav in routes/app.tsx). */
export function PreviewNav({ base }: { base: string }) {
  const { t } = useI18n();
  const [query] = useSearchParams();
  const { id } = useParams();
  return (
    <nav className="kk kk-nav" aria-label={t("page.heading")}>
      <strong>Kautkata</strong>
      {usePages(base).map((p) => (
        <Link key={p.href} to={addressOf(base, query, { group: p.group, run: null })} aria-current={(id ?? null) === p.group ? "page" : undefined}>
          {p.name}
        </Link>
      ))}
    </nav>
  );
}

/** notice: a banner above everything (the Wix app's "publish first"); newTab: the full report is bought in a new tab
 *  that the action's `open` address fills (Wix checkout), not through a redirect of this page (Shopify Billing). */
export function Shell({ data, base, notice, newTab = false }: { data: DashboardData; base: string; notice?: ReactNode; newTab?: boolean }) {
  const { shop, host, locked, reportLocale: savedLang, pages: savedPages, scan, board, canScan, canCheck, nextScanAt, reports, bought, billingTest } = data;
  const { t, tp, tr, num, dateTime, locale } = useI18n();
  const [query] = useSearchParams();
  const { hash } = useLocation();
  const { id } = useParams();
  const group = isGroup(id) ? id : null;
  const run = query.get("run");
  const fetcher = useFetcher<ScanActionResult>();
  const buyer = useFetcher<ScanActionResult>();
  const monitorer = useFetcher<ScanActionResult>();
  // Opened in the click itself, so the browser lets it through; filled once the address is back.
  const buyTab = useRef<Window | null>(null);
  // Both checkouts (the full report, monthly monitoring) open in the tab opened by the click.
  const checkout = monitorer.data?.open || monitorer.data?.error ? monitorer.data : buyer.data;
  useEffect(() => {
    const url = checkout?.open;
    if (!url) {
      if (checkout?.error) buyTab.current?.close();
      buyTab.current = null;
      return;
    }
    if (buyTab.current && !buyTab.current.closed) buyTab.current.location.href = url;
    else window.open(url, "_blank", "noopener");
    buyTab.current = null;
  }, [checkout]);
  const comparer = useFetcher<ScanActionResult>();
  const revalidator = useRevalidator();
  // A scan uses what is typed, saved or not.
  const storefront = usePassword(host);
  const password = storefront.value;
  const [lang, setLang] = useState<string>(savedLang);
  const [choosingLang, setChoosingLang] = useState(false);
  // "Pages to check": one address per line, sent with every scan and kept for the next one (app/lib/picked-pages.ts).
  const [pagesText, setPagesText] = useState<string>(savedPages.join("\n"));
  const [choosingPages, setChoosingPages] = useState(false);
  const picked = parsePages(pagesText, [host, ...(data.connected ? [data.connected] : [])]);
  const pagesWrong = picked.bad.length > 0 || picked.tooMany;
  const names = new Intl.DisplayNames([locale], { type: "language" });
  const busy = !!scan && (scan.status === "queued" || scan.status === "running");
  const submitting = fetcher.state !== "idle";

  const comparing = data.competitors.competitors.some((c) => c.status === "queued" || c.status === "running");

  useEffect(() => {
    if (!busy && !comparing) return;
    const t = setInterval(() => revalidator.state === "idle" && revalidator.revalidate(), 5_000);
    return () => clearInterval(t);
  }, [busy, comparing, revalidator]);

  // Opening another page or scan moves the focus to it, so a screen reader reads the new content.
  const opened = `${group} ${run} ${hash}`;
  const focused = useRef("null null ");
  useEffect(() => {
    if (focused.current === opened) return;
    focused.current = opened;
    const section = hash && document.getElementById(hash.slice(1));
    (section || document.getElementById("kk-page"))?.focus({ preventScroll: true });
    if (section) section.scrollIntoView();
  }, [opened, hash]);

  const submit = (fields: Record<string, string>) => fetcher.submit({ password, reportLocale: lang, pages: picked.pages.join("\n"), ...fields }, { method: "POST" });
  const hasResults = Object.keys(board.latest).length > 0;
  // What the running scan measures: one section ("Check only this") or all of them.
  const checking = busy ? (scan.sections ?? SECTION_SLUGS.filter(isMeasured)) : [];
  const title = group ? t(groupKey(group)) : t("page.heading");

  const needsPassword = locked && !password && !busy;

  const page: Page = {
    shop,
    host,
    mailDomain: data.mailDomain,
    connected: data.connected,
    board,
    run,
    to: (pane) => addressOf(base, query, pane),
    check: { can: canCheck && !busy && !submitting, needsPassword, checking, onCheck: (slug) => submit({ only: slug }) },
    checkingGroups: checks.groups.map((g) => g.id).filter((g) => sectionsOf(g).some((x) => checking.includes(x.slug))),
    hasResults,
    compare: {
      ...data.competitors,
      sending: comparer.state !== "idle",
      error: comparer.state === "idle" ? ((comparer.data?.error as CompareError | null | undefined) ?? null) : null,
      added: data.competitors.competitors.map((c) => c.domain).join(" "),
      onCompare: (what, domain) => comparer.submit({ compare: what, domain }, { method: "POST" }),
    },
    bought,
    report: (hasResults || bought || reports.length > 0) && (
      <>
        <FullReport
          offer={{
            canBuy: !locked || billingTest,
            locked,
            buying: buyer.state !== "idle",
            onBuy: () => {
              if (newTab) buyTab.current = window.open("", "_blank");
              buyer.submit({ intent: "buy" }, { method: "POST" });
            },
            reports,
            justBought: bought,
          }}
        />
        <Monitoring
          offer={{
            ...data.monitor,
            competitors: data.competitors.competitors.map((c) => c.domain),
            starting: monitorer.state !== "idle",
            onStart: (competitor) => {
              if (newTab) buyTab.current = window.open("", "_blank");
              monitorer.submit({ intent: "monitor", competitor }, { method: "POST" });
            },
          }}
        />
      </>
    ),
  };

  return (
    <s-page heading={title}>
      <s-button slot="primary-action" variant="primary" onClick={() => submit({})} disabled={!canScan || busy || submitting || needsPassword || pagesWrong || undefined}>
        {submitting ? t("start.starting") : scan ? t("start.buttonAgain") : t("start.buttonFirst")}
      </s-button>
      <s-button slot="secondary-actions" onClick={() => setChoosingPages(true)}>
        {picked.pages.length ? tp("pages.button", picked.pages.length) : t("pages.title")}
      </s-button>
      <s-button slot="secondary-actions" onClick={() => setChoosingLang(true)}>
        {t("start.reportLanguage")}: {names.of(lang) ?? lang}
      </s-button>

      <div className="kk" id="kk-page" role="group" aria-label={title} tabIndex={-1}>
        <s-stack gap="base">
          {notice}
          {[fetcher.data?.error, buyer.data?.error, monitorer.data?.error].map((e) => e && <s-banner key={e} tone="critical">{t(e)}</s-banner>)}
          {scan?.status === "failed" && (
            <s-banner tone="critical" heading={t("failed.heading")}>
              {t(`failed.${scan.reason ?? "error"}`, { email: SUPPORT })}
            </s-banner>
          )}
          {locked && <PasswordBanner {...storefront} quiet={hasResults} />}
          {busy && <ScanProgress scan={scan} />}
          {!busy && !canScan && nextScanAt && (
            <p className="kk-muted">
              {t("start.buttonAgain")}: {tr("start.availableAfter", { time: <time dateTime={nextScanAt}>{dateTime(nextScanAt)}</time> })}
            </p>
          )}
          <Outlet context={page} />
        </s-stack>

        <Dialog title={choosingPages ? t("pages.title") : null} onClose={() => setChoosingPages(false)}>
          <div className="kk-dialog-pad">
            <s-text-area
              label={t("pages.label")}
              details={t("pages.details", { n: num(PICKED_MAX) })}
              placeholder={"/products/…\n/collections/…\n/blogs/…"}
              rows={6}
              value={pagesText}
              error={pagesWrong ? (picked.tooMany ? t("pages.tooMany", { n: num(PICKED_MAX) }) : t("pages.notOwn", { list: picked.bad.join(", "), host })) : undefined}
              onInput={(e) => setPagesText(e.currentTarget.value)}
            />
            <p className="kk-muted">{t("pages.note")}</p>
          </div>
        </Dialog>
        <Dialog title={choosingLang ? t("start.reportLanguage") : null} onClose={() => setChoosingLang(false)}>
          <div className="kk-dialog-pad">
            <s-select label={t("start.reportLanguage")} labelAccessibilityVisibility="exclusive" value={lang} onInput={(e) => setLang(e.currentTarget.value)}>
              {REPORT_LOCALES.map((code) => (
                <s-option key={code} value={code}>
                  {names.of(code) ?? code}
                </s-option>
              ))}
            </s-select>
            {(REPORT_LOCALES as readonly string[]).length === 1 && <p className="kk-muted">{t("start.reportLanguageNote")}</p>}
          </div>
        </Dialog>
      </div>
    </s-page>
  );
}
