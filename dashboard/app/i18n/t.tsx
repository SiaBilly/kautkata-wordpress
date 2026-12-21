// t() and tp() for the app's components. The loader of app.tsx picks the language and sends only its texts.
import { createContext, Fragment, useContext, useMemo, type ReactNode } from "react";
import type { Messages } from "./source";

export interface I18n {
  locale: string;
  t: (key: string, vars?: Record<string, string | number>) => string;
  /** Plural: picks key.<category> for n (Intl.PluralRules), falling back to key.other. {n} is n, formatted. */
  tp: (key: string, n: number, vars?: Record<string, string | number>) => string;
  /** Like t(), but {name} can be an element: tr("start.copy", { host: <strong>{host}</strong> }). */
  tr: (key: string, nodes: Record<string, ReactNode>) => ReactNode;
  num: (n: number) => string;
  dateTime: (iso: string) => string;
  date: (iso: string) => string;
}

const fill = (s: string, vars: Record<string, string | number> = {}) => s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));

export function makeI18n(locale: string, messages: Messages): I18n {
  const plural = new Intl.PluralRules(locale);
  const nf = new Intl.NumberFormat(locale);
  const df = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium" });
  const t: I18n["t"] = (key, vars) => fill(messages[key] ?? key, vars);
  return {
    locale,
    t,
    tp: (key, n, vars) => fill(messages[`${key}.${plural.select(n)}`] ?? messages[`${key}.other`] ?? key, { ...vars, n: nf.format(n) }),
    tr: (key, nodes) =>
      (messages[key] ?? key).split(/(\{\w+\})/).map((part, i) => {
        const name = /^\{(\w+)\}$/.exec(part)?.[1];
        return <Fragment key={i}>{name && name in nodes ? nodes[name] : part}</Fragment>;
      }),
    num: (n) => nf.format(n),
    dateTime: (iso) => df.format(new Date(iso)),
    date: (iso) => day.format(new Date(iso)),
  };
}

const Ctx = createContext<I18n>(makeI18n("en", {}));

export function I18nProvider({ locale, messages, children }: { locale: string; messages: Messages; children: ReactNode }) {
  const value = useMemo(() => makeI18n(locale, messages), [locale, messages]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx);
