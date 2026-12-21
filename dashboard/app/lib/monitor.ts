// Monthly monitoring as the dashboard shows it (pure, for the browser too); the server part is monitor.server.ts.
type Counts = { problem: number; warn: number; ok: number } | null;
/** kautkata.com's view of a monitor (www/worker/monitor.ts view()). */
export type MonitorView = {
  id: string; domain: string; status: "active" | "cancelling" | "ended"; source: string; since: string | null; until: string | null; ended: string | null;
  next: string | null; competitor: string | null; manage: string; cancelHere: boolean;
  reports: { id: string; kind: "monthly" | "weekly"; status: string; at: string; counts: Counts; note: string | null;
    changes: { fixed: number; left: number; added: number; newProblems: number } | null }[];
};
/** What the dashboard's monitoring card shows: whether it is offered here, and the site's monitor if it has one. */
export type MonitorCard = { open: boolean; monitor: MonitorView | null };

export const isLive = (m: MonitorView | null | undefined) => !!m && (m.status === "active" || m.status === "cancelling");

