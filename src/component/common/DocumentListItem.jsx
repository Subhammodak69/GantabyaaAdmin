import React from 'react';
import { FileText } from 'lucide-react';
import ActionMenu from './ActionMenu';

const DocumentListItem = ({
  document,
  subtitle,
  details = [],
  actions = [],
  onPreview,
  selected,
  onSelect,
}) => {
  const isActive = document.is_active !== false;

  return (
    <article className={`border flex flex-col gap-4 rounded-2xl p-4 transition-colors duration-150 ease-out sm:flex-row sm:items-center ${
      selected ? 'border-primary bg-primary-soft/40' : 'border-border bg-surface hover:border-success hover:bg-success-soft'
    }`}>
      <div className="flex min-w-0 flex-1 items-center gap-3">
        {onSelect && (
          <input
            type="checkbox"
            aria-label={`Select ${document.title || 'document'}`}
            checked={selected}
            onChange={() => onSelect(document.id)}
            disabled={!isActive}
            className="border h-4 w-4 shrink-0 rounded border-border-strong text-success focus:ring-success"
          />
        )}
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-success-soft text-success">
          <FileText className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <button
            type="button"
            onClick={() => isActive && onPreview?.(document)}
            disabled={!isActive || !onPreview}
            className="block max-w-full truncate text-left font-semibold text-content hover:text-success disabled:cursor-default"
          >
            {document.title || document.file_name || 'Untitled document'}
          </button>
          <div className="mt-0.5 truncate text-xs text-content-subtle">
            {subtitle || document.description || document.file_name || 'Document'}
          </div>
        </div>
      </div>

      {details.length > 0 && (
        <dl className="grid min-w-0 flex-1 grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
          {details.map(({ label, value, badge }, index) => (
            <div key={`${label}-${index}`} className="min-w-0">
              <dt className="text-[10px] font-semibold uppercase tracking-wide text-content-subtle">{label}</dt>
              <dd className="mt-0.5 truncate text-sm text-content-muted">
                {badge ? (
                  <span className="inline-flex max-w-full truncate rounded-full bg-success-soft px-2.5 py-1 text-xs font-semibold text-success">
                    {value}
                  </span>
                ) : value}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {actions.length > 0 && (
        <div className="flex shrink-0 justify-end sm:ml-2">
          <ActionMenu menuId={`document-${document.id}`} actions={actions} />
        </div>
      )}
    </article>
  );
};

export default DocumentListItem;
