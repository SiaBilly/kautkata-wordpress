// Stand-ins for the Shopify Polaris web components the dashboard is written with (<s-page>, <s-button>, …), drawn in
// wp-admin's own look. In Shopify the real ones come from cdn.shopify.com; a WordPress.org plugin loads nothing from
// outside, so these small custom elements take their place. Only the attributes the dashboard uses are supported.
// Each element keeps its children in the light DOM (a <slot>), so the dashboard's text stays where React put it.

type Props = Record<string, unknown>;

const ICONS: Record<string, string> = {
  "alert-octagon": '<path d="M7 2h6l5 5v6l-5 5H7l-5-5V7z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M10 6v5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14" r="1.1" fill="currentColor"/>',
  "alert-triangle": '<path d="M10 2.5 18 17H2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 8v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="10" cy="14.5" r="1.1" fill="currentColor"/>',
  "check-circle": '<circle cx="10" cy="10" r="7.5" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="m6.5 10 2.4 2.4 4.6-4.8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  check: '<path d="m4.5 10.5 3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  minus: '<path d="M5 10h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  "circle-dashed": '<circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 2.5"/>',
  lightbulb: '<path d="M10 2.5a5 5 0 0 0-3 9c.6.5 1 1.2 1 2v.5h4v-.5c0-.8.4-1.5 1-2a5 5 0 0 0-3-9z" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M8 17h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  x: '<path d="m5 5 10 10M15 5 5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  "arrow-up": '<path d="M10 16V4m-5 5 5-5 5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  "arrow-down": '<path d="M10 4v12m-5-5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  "chevron-up": '<path d="m5 12.5 5-5 5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  "chevron-down": '<path d="m5 7.5 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  external: '<path d="M11 3h6v6M17 3l-8 8M14 12v4H4V6h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
};

export const icon = (type: string) =>
  `<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true" focusable="false">${ICONS[type] ?? ICONS["circle-dashed"]}</svg>`;

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/** wp-admin's colours (the admin colour scheme's own variables where there are any). */
const BASE = `:host { box-sizing: border-box; } *, *::before, *::after { box-sizing: inherit; }
  .tone-critical { --tone: #d63638; --tone-bg: #fcf0f1; } .tone-warning { --tone: #dba617; --tone-bg: #fcf9e8; }
  .tone-success { --tone: #00a32a; --tone-bg: #edfaef; } .tone-info { --tone: #72aee6; --tone-bg: #f0f6fc; }
  .tone-neutral { --tone: #8c8f94; --tone-bg: #f6f7f7; }`;

/** An element drawn from its properties into its shadow root; React sets the properties named in `props`. */
abstract class Element extends HTMLElement {
  static props: string[] = [];
  protected p: Props = {};
  protected root: ShadowRoot;
  private queued = false;
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
  }
  static define(tag: string) {
    const C = this as unknown as typeof Element & (new () => Element);
    for (const name of C.props) {
      // A class's own accessor (a field's live `value`) wins over the plain one.
      let own = false;
      for (let q = C.prototype; q && q !== Element.prototype; q = Object.getPrototypeOf(q)) {
        if (Object.getOwnPropertyDescriptor(q, name)) own = true;
      }
      if (own) continue;
      Object.defineProperty(C.prototype, name, {
        get(this: Element) { return this.p[name] ?? this.getAttribute(name.toLowerCase()) ?? undefined; },
        set(this: Element, v: unknown) { this.p[name] = v; this.update(); },
      });
    }
    if (!customElements.get(tag)) customElements.define(tag, C);
  }
  protected get(name: string): unknown {
    return (this as unknown as Props)[name];
  }
  connectedCallback() { this.update(); }
  protected update() {
    if (this.queued) return;
    this.queued = true;
    queueMicrotask(() => { this.queued = false; this.draw(); });
  }
  protected abstract draw(): void;
}

class Page extends Element {
  static props = ["heading"];
  draw() {
    this.root.innerHTML = `<style>${BASE}
      header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin: 8px 0 16px; }
      h1 { margin: 0; font-size: 23px; font-weight: 400; line-height: 1.3; color: #1d2327; }
      .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }</style>
      <header><h1>${esc(this.get("heading"))}</h1><div class="actions"><slot name="secondary-actions"></slot><slot name="primary-action"></slot></div></header><slot></slot>`;
  }
}

class Section extends Element {
  static props = ["heading", "accessibilityLabel"];
  draw() {
    const h = this.get("heading");
    const label = this.get("accessibilityLabel");
    this.root.innerHTML = `<style>${BASE}
      section { background: #fff; border: 1px solid #c3c4c7; box-shadow: 0 1px 1px rgba(0,0,0,.04); padding: 12px 16px 16px; }
      h2 { margin: 0 0 12px; font-size: 14px; font-weight: 600; color: #1d2327; }</style>
      <section ${label ? `aria-label="${esc(label)}"` : ""}>${h ? `<h2>${esc(h)}</h2>` : ""}<slot></slot></section>`;
  }
}

class Stack extends Element {
  static props = ["gap", "direction"];
  draw() {
    const gap = { "small-200": "4px", small: "8px", base: "16px", large: "24px" }[String(this.get("gap") ?? "base")] ?? "16px";
    const dir = this.get("direction") === "inline" ? "row" : "column";
    this.root.innerHTML = `<style>:host { display: flex; flex-direction: ${dir}; gap: ${gap}; flex-wrap: ${dir === "row" ? "wrap" : "nowrap"}; }</style><slot></slot>`;
  }
}

class Badge extends Element {
  static props = ["tone", "icon"];
  draw() {
    const tone = String(this.get("tone") ?? "neutral");
    this.root.innerHTML = `<style>${BASE}
      :host { display: inline-block; vertical-align: middle; }
      span { display: inline-flex; align-items: center; gap: 4px; padding: 0 8px; border-radius: 10px; font-size: 12px; line-height: 20px; white-space: nowrap;
        background: var(--tone-bg); color: #1d2327; box-shadow: inset 0 0 0 1px var(--tone); }</style>
      <span class="tone-${esc(tone)}"><slot></slot></span>`;
  }
}

class Banner extends Element {
  static props = ["tone", "heading"];
  draw() {
    const tone = String(this.get("tone") ?? "info");
    const h = this.get("heading");
    this.root.innerHTML = `<style>${BASE}
      div { background: #fff; border: 1px solid #c3c4c7; border-inline-start: 4px solid var(--tone); box-shadow: 0 1px 1px rgba(0,0,0,.04); padding: 8px 12px; }
      strong { display: block; margin-bottom: 4px; }</style>
      <div class="tone-${esc(tone)}" role="${tone === "critical" ? "alert" : "status"}">${h ? `<strong>${esc(h)}</strong>` : ""}<slot></slot></div>`;
  }
}

class Icon extends Element {
  static props = ["type", "tone", "color"];
  draw() {
    const tone = this.get("tone");
    const color = tone ? `var(--tone)` : this.get("color") === "subdued" ? "#8c8f94" : "currentColor";
    this.root.innerHTML = `<style>${BASE} :host { display: inline-flex; vertical-align: middle; } span { display: inline-flex; color: ${color}; }</style>
      <span class="${tone ? `tone-${esc(tone)}` : ""}">${icon(String(this.get("type") ?? ""))}</span>`;
  }
}

class Spinner extends Element {
  static props = ["accessibilityLabel"];
  draw() {
    this.root.innerHTML = `<style>:host { display: inline-block; vertical-align: middle; } span { display: block; width: 16px; height: 16px; border: 2px solid #c3c4c7; border-top-color: #2271b1; border-radius: 50%; animation: s 0.8s linear infinite; }
      @keyframes s { to { transform: rotate(360deg); } } @media (prefers-reduced-motion: reduce) { span { animation: none; } }</style>
      <span role="status" aria-label="${esc(this.get("accessibilityLabel") ?? "")}"></span>`;
  }
}

/** wp-admin's .button look, inside the shadow root. */
const BUTTON = `.b { display: inline-flex; align-items: center; gap: 4px; min-height: 30px; margin: 0; padding: 0 10px; font: inherit; font-size: 13px; line-height: 2.15384615;
    border: 1px solid #2271b1; border-radius: 3px; background: #f6f7f7; color: #2271b1; cursor: pointer; text-decoration: none; white-space: nowrap; }
  .b:hover { background: #f0f0f1; border-color: #0a4b78; color: #0a4b78; }
  .b:focus-visible { outline: 2px solid transparent; box-shadow: 0 0 0 1px #fff, 0 0 0 3px #2271b1; }
  .primary { background: #2271b1; color: #fff; } .primary:hover { background: #135e96; color: #fff; }
  .tertiary { border-color: transparent; background: transparent; } .tertiary:hover { background: #f0f0f1; border-color: transparent; }
  .b[disabled], .b[aria-disabled="true"] { color: #a7aaad; border-color: #dcdcde; background: #f6f7f7; cursor: default; pointer-events: none; }`;

class Button extends Element {
  static props = ["variant", "tone", "href", "target", "disabled", "icon", "accessibilityLabel", "type"];
  draw() {
    const variant = String(this.get("variant") ?? "secondary");
    const href = this.get("href");
    const disabled = this.get("disabled") === true || this.get("disabled") === "" || this.get("disabled") === "true";
    this.toggleAttribute("aria-disabled", false);
    const ic = this.get("icon") ? icon(String(this.get("icon"))) : "";
    const label = this.get("accessibilityLabel") ? ` aria-label="${esc(this.get("accessibilityLabel"))}"` : "";
    const inner = `<slot></slot>${ic}`;
    this.root.innerHTML = `<style>${BUTTON} :host { display: inline-block; } :host([disabled]) { pointer-events: none; }</style>` +
      (href
        ? `<a class="b ${esc(variant)}" href="${esc(href)}"${this.get("target") ? ` target="${esc(this.get("target"))}" rel="noopener noreferrer"` : ""}${label}${disabled ? ' aria-disabled="true" tabindex="-1"' : ""}>${inner}</a>`
        : `<button class="b ${esc(variant)}" type="button"${label}${disabled ? " disabled" : ""}>${inner}</button>`);
  }
}

class Link extends Element {
  static props = ["href", "target", "accessibilityLabel"];
  draw() {
    const label = this.get("accessibilityLabel") ? ` aria-label="${esc(this.get("accessibilityLabel"))}"` : "";
    this.root.innerHTML = `<style>a { color: #2271b1; } a:hover { color: #135e96; } a:focus-visible { box-shadow: 0 0 0 2px #2271b1; outline: none; }</style>
      <a href="${esc(this.get("href") ?? "#")}"${this.get("target") ? ` target="${esc(this.get("target"))}" rel="noopener noreferrer"` : ""}${label}><slot></slot></a>`;
  }
}

/** Text fields: the inner control's input events reach the host (React's onInput), and host.value reads the control. */
abstract class Field extends Element {
  static props = ["label", "placeholder", "value", "error", "details", "autocomplete", "labelAccessibilityVisibility", "rows", "name"];
  protected control(): HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null {
    return this.root.querySelector("input, textarea, select");
  }
  protected abstract field(id: string): string;
  draw() {
    const c = this.control();
    const focused = c && this.root.activeElement === c;
    const value = this.p.value ?? "";
    // While typing, a redraw would lose the caret: only the value and the message change.
    if (c && focused) {
      if (c.value !== String(value)) c.value = String(value);
      const err = this.root.querySelector(".error");
      if (err) err.textContent = String(this.get("error") ?? "");
      c.setAttribute("aria-invalid", this.get("error") ? "true" : "false");
      return;
    }
    const hidden = this.get("labelAccessibilityVisibility") === "exclusive";
    this.root.innerHTML = `<style>
      label { display: block; margin-bottom: 4px; font-weight: 600; }
      .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(1px,1px,1px,1px); white-space: nowrap; }
      input, textarea, select { box-sizing: border-box; width: 100%; max-width: 32em; min-height: 30px; padding: 0 8px; font: inherit; font-size: 14px; line-height: 2;
        color: #2c3338; border: 1px solid #8c8f94; border-radius: 4px; background: #fff; }
      textarea { line-height: 1.5; padding: 6px 8px; font-family: Consolas, Monaco, monospace; }
      input:focus, textarea:focus, select:focus { border-color: #2271b1; box-shadow: 0 0 0 1px #2271b1; outline: 2px solid transparent; }
      [aria-invalid="true"] { border-color: #d63638; }
      .details { margin: 4px 0 0; color: #646970; font-size: 13px; } .error { margin: 4px 0 0; color: #d63638; font-size: 13px; } .error:empty { display: none; }</style>
      <label for="f" class="${hidden ? "sr" : ""}">${esc(this.get("label"))}</label>${this.field("f")}
      ${this.get("details") ? `<p class="details" id="d">${esc(this.get("details"))}</p>` : ""}<p class="error" id="e" aria-live="polite">${esc(this.get("error") ?? "")}</p>`;
    const n = this.control();
    if (n) {
      n.value = String(value);
      n.setAttribute("aria-invalid", this.get("error") ? "true" : "false");
      n.setAttribute("aria-describedby", this.get("details") ? "d e" : "e");
    }
  }
  get value(): string {
    return this.control()?.value ?? String(this.p.value ?? "");
  }
  set value(v: string) {
    this.p.value = v;
    this.update();
  }
  focus() { this.control()?.focus(); }
}

class TextField extends Field {
  protected type = "text";
  field(id: string) {
    const ac = this.get("autocomplete");
    return `<input id="${id}" type="${this.type}" placeholder="${esc(this.get("placeholder") ?? "")}"${ac ? ` autocomplete="${esc(ac)}"` : ""}>`;
  }
}
class PasswordField extends TextField {
  protected type = "password";
}
class TextArea extends Field {
  field(id: string) {
    return `<textarea id="${id}" rows="${Number(this.get("rows")) || 4}" placeholder="${esc(this.get("placeholder") ?? "")}"></textarea>`;
  }
}
/** Its options are the <s-option> children: value and text. */
class Select extends Field {
  private watch = new MutationObserver(() => this.update());
  connectedCallback() {
    super.connectedCallback();
    this.watch.observe(this, { childList: true, subtree: true, characterData: true });
  }
  disconnectedCallback() { this.watch.disconnect(); }
  field(id: string) {
    const opts = [...this.querySelectorAll("s-option")].map((o) => `<option value="${esc(o.getAttribute("value") ?? (o as unknown as Props).value ?? "")}">${esc(o.textContent)}</option>`).join("");
    return `<select id="${id}">${opts}</select>`;
  }
}
/** Only read by <s-select>; draws nothing itself. */
class Option extends HTMLElement {
  value = "";
  connectedCallback() { this.hidden = true; }
}

const kinds: [string, { define(tag: string): void }][] = [
  ["s-page", Page], ["s-section", Section], ["s-stack", Stack], ["s-badge", Badge], ["s-banner", Banner], ["s-icon", Icon],
  ["s-spinner", Spinner], ["s-button", Button], ["s-link", Link], ["s-text-field", TextField], ["s-password-field", PasswordField],
  ["s-text-area", TextArea], ["s-select", Select],
];

export function definePolaris() {
  for (const [tag, C] of kinds) C.define(tag);
  if (!customElements.get("s-option")) customElements.define("s-option", Option);
}
