import type { Line, Look } from "../lib/finding-history";

/** What a result said about a check line. The words go beside it. */
export function StateIcon({ state }: { state: Look["state"] | Line["state"] }) {
  if (state === "problem") return <s-icon type="alert-octagon" tone="critical" />;
  if (state === "warn") return <s-icon type="alert-triangle" tone="warning" />;
  if (state === "pass") return <s-icon type="check-circle" tone="success" />;
  return <s-icon type={state === "none" ? "check" : state === "na" ? "minus" : "circle-dashed"} color="subdued" />;
}
