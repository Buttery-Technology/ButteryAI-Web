import type { ReactNode } from "react";
import { Link } from "react-router-dom";

const TOKEN = /\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;

const isInternal = (href: string) => href.startsWith("/") && !href.startsWith("//");
const isExternal = (href: string) => href.startsWith("https://");

export const renderInline = (text: string): ReactNode[] => {
  const out: ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(TOKEN)) {
    const at = match.index ?? 0;
    if (at > last) out.push(text.slice(last, at));
    const [whole, bold, code, label, href] = match;
    if (bold !== undefined) {
      out.push(<strong key={at}>{bold}</strong>);
    } else if (code !== undefined) {
      out.push(<code key={at}>{code}</code>);
    } else if (isInternal(href)) {
      out.push(
        <Link key={at} to={href}>
          {label}
        </Link>,
      );
    } else if (isExternal(href)) {
      out.push(
        <a key={at} href={href} rel="noopener noreferrer">
          {label}
        </a>,
      );
    } else {
      out.push(label);
    }
    last = at + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
};
