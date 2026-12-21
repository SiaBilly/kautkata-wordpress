import type { Tally } from "../lib/groups";
import { useI18n } from "../i18n/t";

/** What a result came to, in words: its problems and warnings, or "Pass" when there are none. */
export function ResultBadges({ problems, warnings }: Pick<Tally, "problems" | "warnings">) {
  const { t, tp } = useI18n();
  return (
    <span className="kk-badges">
      {problems > 0 && <s-badge tone="critical">{tp("results.problemCount", problems)}</s-badge>}
      {warnings > 0 && <s-badge tone="warning">{tp("results.warningCount", warnings)}</s-badge>}
      {!problems && !warnings && <s-badge tone="success">{t("results.pass")}</s-badge>}
    </span>
  );
}
