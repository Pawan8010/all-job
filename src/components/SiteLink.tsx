import type { AnchorHTMLAttributes } from 'react';

/**
 * A real link to another page of this site. Search engines can follow it and people can open it
 * in a new tab, while a normal click still changes the page without a reload.
 */
export function SiteLink({
  to,
  onNavigate,
  ...rest
}: { to: string; onNavigate: (path: string) => void } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href' | 'onClick'>) {
  return (
    <a
      {...rest}
      data-site-link=""
      href={to}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        onNavigate(to);
      }}
    />
  );
}
