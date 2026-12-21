// The Kautkata dashboard inside wp-admin: the same React components as the Shopify app (shopify/app/components), routed
// in the page's #hash, with data and actions through the plugin's own REST route (/wp-json/kautkata/v1/app). That route
// asks app.kautkata.com from the site's server, so the browser talks only to the WordPress site.
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createHashRouter, RouterProvider, useLoaderData, useRouteError, type ActionFunctionArgs } from "react-router";
import { Shell, PreviewNav, type DashboardData } from "~/components/Shell";
import { Dashboard } from "~/components/Dashboard";
import { GroupPage } from "~/components/GroupPage";
import { I18nProvider } from "~/i18n/t";
import { isRtl } from "~/i18n/locales";
import { revalidateUnlessPane } from "~/lib/pane";
import "~/styles/scan.css";
import "./wp.css";
import { definePolaris } from "./polaris";

/** Where the plugin's PHP put the REST route's address, a REST nonce, the admin's language and a fallback error text. */
interface Config {
  api: string;
  nonce: string;
  locale: string;
  error: string;
}
let cfg: Config;

interface Loaded {
  locale: string;
  messages: Record<string, string>;
  dashboard: DashboardData;
}

/** What went wrong, as the plugin's PHP put it on the page in the admin's language. */
class Problem extends Error {}

async function call(init?: RequestInit): Promise<unknown> {
  const url = new URL(cfg.api, window.location.href);
  url.searchParams.set("locale", cfg.locale);
  const res = await fetch(url, { ...init, credentials: "same-origin", headers: { "X-WP-Nonce": cfg.nonce, ...init?.headers } });
  const body = (await res.json().catch(() => null)) as { message?: string } | null;
  if (!res.ok) throw new Problem(body?.message || cfg.error);
  return body;
}

const loader = () => call() as Promise<Loaded>;
const action = async ({ request }: ActionFunctionArgs) => call({ method: "POST", body: new URLSearchParams((await request.formData()) as unknown as Record<string, string>) });

function Root() {
  const { locale, messages, dashboard } = useLoaderData() as Loaded;
  return (
    <I18nProvider locale={locale} messages={messages}>
      <div className="kk-admin kk-wp kk-wp-native" lang={locale} dir={isRtl(locale) ? "rtl" : "ltr"}>
        <PreviewNav base="" />
        <div>
          <Shell data={dashboard} base="" newTab />
        </div>
      </div>
    </I18nProvider>
  );
}

function Failed() {
  const error = useRouteError();
  return (
    <div className="notice notice-error inline">
      <p>{error instanceof Problem ? error.message : cfg.error}</p>
    </div>
  );
}

const shared = { action, shouldRevalidate: revalidateUnlessPane };

export function mount(el: HTMLElement) {
  const d = el.dataset;
  cfg = { api: d.api ?? "", nonce: d.nonce ?? "", locale: d.locale ?? "en", error: d.error ?? "" };
  definePolaris();
  const router = createHashRouter([
    {
      path: "/",
      element: <Root />,
      loader,
      errorElement: <Failed />,
      ...shared,
      children: [
        { index: true, element: <Dashboard />, ...shared },
        { path: "group/:id", element: <GroupPage />, ...shared },
      ],
    },
  ]);
  createRoot(el).render(
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>,
  );
}

const el = document.getElementById("kautkata-app");
if (el) mount(el);
