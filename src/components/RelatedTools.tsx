import type { ToolDefinition } from '../data/catalog';
import { getRelatedTools } from '../data/relatedTools';
import { SiteLink } from './SiteLink';
import { ToolIconBadge } from './ToolIconBadge';

export function RelatedTools({ tool, onNavigate }: { tool: ToolDefinition; onNavigate: (path: string) => void }) {
  return (
    <nav aria-label="Related tools" data-no-print="true" className="max-w-[1040px] mx-auto px-4 sm:px-6 mt-8 mb-10">
      <h2 className="font-display text-xl font-bold text-ink mb-3">Related tools</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {getRelatedTools(tool).map((item) => (
          <li key={item.id}>
            <SiteLink
              to={item.slug}
              onNavigate={onNavigate}
              className="h-full min-h-[60px] flex items-center gap-3 p-3 rounded-[12px] border border-line bg-surface hover:border-line-strong"
            >
              <ToolIconBadge toolId={item.id} product={item.product} size="sm" />
              <span className="text-[14px] font-semibold text-ink">{item.title}</span>
            </SiteLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
