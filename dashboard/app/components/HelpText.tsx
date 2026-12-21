// Explanation text from kautkata.com: `code` spans and [links](/path), the only markup the website's texts use.
import { Fragment } from "react";

export const SITE = "https://kautkata.com";

export function HelpText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(`[^`]+`|\[[^\]]+\]\([^)\s]+\))/).map((part, i) => {
        const code = /^`([^`]+)`$/.exec(part);
        if (code) return <code key={i}>{code[1]}</code>;
        const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(part);
        if (link) {
          const href = link[2]!.startsWith("/") ? SITE + link[2] : link[2];
          return <a key={i} href={href} target="_blank" rel="noreferrer">{link[1]}</a>;
        }
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </>
  );
}

/** The first sentence of a text (the whole text where sentences are not separated by spaces, as in Chinese). */
export const firstSentence = (s: string) => s.split(/(?<=[.!?])\s+/)[0]!;
