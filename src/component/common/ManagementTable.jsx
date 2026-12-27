import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { FaCog } from 'react-icons/fa';
import ActionMenu from './ActionMenu';

function joinClasses(...classes) {
  return classes.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

function resolveRowKey(row, rowKey, index) {
  if (typeof rowKey === 'function') return rowKey(row, index);
  if (row && rowKey in row) return row[rowKey];
  return index;
}

function getTextContent(node) {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (!React.isValidElement(node)) return '';
  return React.Children.toArray(node.props.children).map(getTextContent).join(' ').trim();
}

function collectRows(children) {
  const rows = [];
  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    if (child.type === 'tr') {
      rows.push(child);
    } else if (child.type === React.Fragment) {
      rows.push(...collectRows(child.props.children));
    }
  });
  return rows;
}

function NativeTableCards({ children, mobileDetailsLimit }) {
  const [expandedRows, setExpandedRows] = useState({});
  const table = React.Children.toArray(children).find((child) => React.isValidElement(child) && child.type === 'table');
  if (!table) return children;

  const sections = React.Children.toArray(table.props.children);
  const header = sections.find((section) => React.isValidElement(section) && section.type === 'thead');
  const body = sections.find((section) => React.isValidElement(section) && section.type === 'tbody');
  const headerRow = header && collectRows(header.props.children)[0];
  const headerCells = headerRow
    ? React.Children.toArray(headerRow.props.children).filter((cell) => React.isValidElement(cell) && cell.type === 'th')
    : [];
  const rows = body ? collectRows(body.props.children) : [];
  const actionColumnIndex = headerCells.findIndex((cell) => /^(action|actions)$/i.test(getTextContent(cell.props.children)));

  return (
    <>
      <div className="space-y-3 p-0 md:p-2 md:hidden">
        {rows.map((row, rowIndex) => {
          const cells = React.Children.toArray(row.props.children).filter((cell) => React.isValidElement(cell) && cell.type === 'td');
          if (!cells.length) return null;

          const primaryCell = cells[0];
          const actionCell = actionColumnIndex >= 0 ? cells[actionColumnIndex] : null;
          const detailCells = cells.filter((_, index) => index !== 0 && index !== actionColumnIndex);
          const expansionKey = String(row.key || rowIndex);
          const canExpand = Number.isInteger(mobileDetailsLimit)
            && mobileDetailsLimit >= 0
            && detailCells.length > mobileDetailsLimit;
          const expanded = Boolean(expandedRows[expansionKey]);
          const hiddenCount = Math.max(0, detailCells.length - mobileDetailsLimit);
          const visibleDetails = canExpand && !expanded
            ? detailCells.slice(0, mobileDetailsLimit)
            : detailCells;
          const detailsId = `mobile-details-${rowIndex}-${expansionKey.replace(/[^a-zA-Z0-9_-]/g, '-')}`;

          return (
            <article
              key={row.key || rowIndex}
              onClick={row.props.onClick}
              onKeyDown={row.props.onClick ? (event) => {
                if (event.target !== event.currentTarget) return;
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  row.props.onClick(event);
                }
              } : undefined}
              onContextMenu={row.props.onContextMenu}
              role={row.props.onClick ? 'button' : undefined}
              tabIndex={row.props.onClick ? 0 : undefined}
              className="border rounded-xl border-border bg-surface p-3 text-content shadow-sm"
            >
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">{primaryCell.props.children}</div>
                {actionCell && <div className="shrink-0">{actionCell.props.children}</div>}
              </div>
              {(visibleDetails.length > 0 || canExpand) && (
                <dl id={canExpand ? detailsId : undefined} className="mt-3 grid grid-cols-1 gap-x-3 gap-y-2 border-t border-border pt-3 min-[340px]:grid-cols-2">
                  {visibleDetails.map((cell) => {
                    const index = cells.indexOf(cell);
                    const label = headerCells[index] ? getTextContent(headerCells[index].props.children) : `Detail ${index}`;
                    return (
                      <div key={cell.key || index} className="min-w-0">
                        <dt className="mb-0.5 text-[10px] font-semibold uppercase text-content-subtle">{label}</dt>
                        <dd className="break-words text-xs">{cell.props.children}</dd>
                      </div>
                    );
                  })}
                </dl>
              )}
              {canExpand && (
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    aria-expanded={expanded}
                    aria-controls={detailsId}
                    aria-label={expanded ? 'Show fewer details' : `Show ${hiddenCount} more ${hiddenCount === 1 ? 'detail' : 'details'}`}
                    onClick={(event) => {
                      event.stopPropagation();
                      setExpandedRows((current) => ({ ...current, [expansionKey]: !current[expansionKey] }));
                    }}
                    className="rounded-full border border-primary/20 bg-primary-soft px-2.5 py-1 text-[10px] font-semibold text-primary transition-colors hover:bg-primary/15"
                  >
                    {expanded ? 'Show less' : `+${hiddenCount} more`}
                  </button>
                </div>
              )}
            </article>
          );
        })}
      </div>
      <div className="hidden overflow-x-auto md:block">{table}</div>
    </>
  );
}

export default function ManagementTable({
  children,
  rows = [],
  columns = [],
  rowKey = 'id',
  actions,
  getActions,
  activeId,
  onToggleAction,
  onRowClick,
  emptyState,
  className = '',
  tableClassName = '',
  containerClassName = '',
  headerClassName = '',
  bodyClassName = '',
  rowClassName = '',
  cellClassName = '',
  accent = 'slate',
  compact = false,
  showHeader = true,
  showActionsColumn = true,
  actionsHeader = <FaCog className="ml-auto h-4 w-4" />,
  actionsClassName = '',
  mobileDetailsLimit,
}) {
  const containerRef = useRef(null);
  const [containerWidth, setContainerWidth] = useState(1024);
  const [contextMenu, setContextMenu] = useState(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      if (entries[0]) {
        setContainerWidth(entries[0].contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  const allVisibleColumns = columns.filter((column) => column.visible !== false);

  const actionWidth = showActionsColumn && (actions || getActions) ? 56 : 0;
  const availableWidth = Math.max(0, containerWidth - 24 - actionWidth);
  let usedWidth = 0;
  const visibleColumnKeys = new Set();
  const orderedColumns = allVisibleColumns
    .map((column, index) => ({ column, index }))
    .sort((left, right) => (left.column.responsivePriority ?? left.index) - (right.column.responsivePriority ?? right.index));

  orderedColumns.forEach(({ column, index }) => {
    const minWidth = column.responsiveMinWidth ?? (index === 0 ? 150 : 120);
    if (index === 0 || usedWidth + minWidth <= availableWidth) {
      visibleColumnKeys.add(column.key);
      usedWidth += minWidth;
    }
  });

  const visibleColumns = allVisibleColumns.filter((column) => visibleColumnKeys.has(column.key));
  const densityClasses = compact
    ? 'px-2 py-2 sm:px-3 sm:py-3'
    : 'px-2 py-2 sm:px-3 sm:py-3 lg:px-6 lg:py-4';
  const cardAccentMap = {
    slate: 'border border-border/50 shadow-border/50 dark:shadow-none',
    blue: 'border border-info shadow-info dark:shadow-none',
    green: 'border border-success shadow-success dark:shadow-none',
    emerald: 'border border-success shadow-success dark:shadow-none',
    indigo: 'border border-primary shadow-primary dark:shadow-none',
    violet: 'border border-primary shadow-primary dark:shadow-none',
    amber: 'border border-warning shadow-warning dark:shadow-none',
    rose: 'border border-danger shadow-danger dark:shadow-none',
  };
  const cardClass = cardAccentMap[accent] || cardAccentMap.slate;

  const handleContextMenu = (e, row, index) => {
    const rowActions = typeof getActions === 'function' ? getActions(row, index) : actions;
    if (!rowActions || (Array.isArray(rowActions) && !rowActions.length)) return;
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({ actions: rowActions, x: e.clientX, y: e.clientY, key: `ctx-${resolveRowKey(row, rowKey, index)}` });
  };

  if (children) {
    return <NativeTableCards mobileDetailsLimit={mobileDetailsLimit}>{children}</NativeTableCards>;
  }

  if (!rows.length) {
    return emptyState || null;
  }

  return (
    <motion.div
      ref={containerRef}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      className={joinClasses('overflow-hidden rounded-2xl bg-surface/90 backdrop-blur-sm shadow-lg border w-full', cardClass, containerClassName, className)}
    >
      <div className={joinClasses('w-full', tableClassName)}>
        <div className="space-y-3 p-3 md:hidden">
          {rows.map((row, index) => {
            const key = resolveRowKey(row, rowKey, index);
            const rowActions = typeof getActions === 'function' ? getActions(row, index) : actions;
            const hasRowActions = Array.isArray(rowActions) ? rowActions.length > 0 : Boolean(rowActions);
            const primaryColumn = allVisibleColumns[0];
            const mobileColumns = allVisibleColumns.slice(1).filter((column) => column.mobile !== false);
            const rowId = `row-${String(key)}`;
            const primaryContent = primaryColumn
              ? (typeof primaryColumn.render === 'function' ? primaryColumn.render(row, index) : row?.[primaryColumn.key])
              : null;

            return (
              <div
                key={`mobile-${key}`}
                onClick={onRowClick ? () => onRowClick(row, index) : undefined}
                onKeyDown={onRowClick ? (event) => {
                  if (event.target !== event.currentTarget) return;
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    onRowClick(row, index);
                  }
                } : undefined}
                role={onRowClick ? 'button' : undefined}
                tabIndex={onRowClick ? 0 : undefined}
                onContextMenu={(actions || getActions) ? (event) => handleContextMenu(event, row, index) : undefined}
                className={joinClasses(
                  'border rounded-xl border-border bg-surface p-3',
                  onRowClick && 'cursor-pointer hover:bg-primary-soft/50'
                )}
              >
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1 text-sm">{primaryContent}</div>
                  {showActionsColumn && (actions || getActions) && hasRowActions && (
                    <div className="shrink-0" onClick={(event) => event.stopPropagation()}>
                      <ActionMenu
                        menuId={`mobile-${rowId}`}
                        activeId={activeId}
                        onToggle={onToggleAction}
                        actions={rowActions}
                      />
                    </div>
                  )}
                </div>
                {mobileColumns.length > 0 && (
                  <div className="mt-3 grid grid-cols-1 gap-x-3 gap-y-2 border-t border-border pt-3 min-[340px]:grid-cols-2">
                    {mobileColumns.map((column) => {
                      const content = typeof column.render === 'function'
                        ? column.render(row, index)
                        : row?.[column.key];

                      return (
                        <div key={column.key} className={joinClasses('min-w-0 text-xs', column.mobileClassName)}>
                          <div className="mb-0.5 text-[10px] font-semibold uppercase text-content-subtle">{column.label}</div>
                          <div className="break-words text-content-muted">{content}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="hidden md:block max-h-[calc(100dvh-12rem)] overflow-y-auto overflow-x-auto">
          <table className="w-full table-fixed text-left text-sm text-content-muted">
          {showHeader && (
            <thead className={joinClasses('hidden sm:table-header-group sticky top-0 z-10 bg-gradient-to-r from-surface-muted to-border text-xs uppercase text-content-muted', headerClassName)}>
              <tr>
                {visibleColumns.map((column) => (
                  <th
                    key={column.key}
                    className={joinClasses(densityClasses, 'font-semibold text-left whitespace-nowrap', column.headerClassName)}
                  >
                    {column.label}
                  </th>
                ))}
                {showActionsColumn && (actions || getActions) && (
                  <th className={joinClasses(densityClasses, 'w-16 text-center', actionsClassName)}>
                    <div className="flex items-center justify-center">
                      {actionsHeader}
                    </div>
                  </th>
                )}
              </tr>
            </thead>
          )}

          <tbody className={joinClasses('divide-y divide-border/70', bodyClassName)}>
            {rows.map((row, index) => {
              const key = resolveRowKey(row, rowKey, index);
              const rowActions = typeof getActions === 'function' ? getActions(row, index) : actions;
              const hasRowActions = Array.isArray(rowActions) ? rowActions.length > 0 : Boolean(rowActions);
              const rowId = `row-${String(key)}`;
              const resolvedRowClassName = typeof rowClassName === 'function'
                ? rowClassName(row, index)
                : rowClassName;

              return (
                <tr
                  key={key}
                  onClick={onRowClick ? () => onRowClick(row, index) : undefined}
                  onKeyDown={onRowClick ? (event) => {
                    if (event.target !== event.currentTarget) return;
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      onRowClick(row, index);
                    }
                  } : undefined}
                  role={onRowClick ? 'button' : undefined}
                  tabIndex={onRowClick ? 0 : undefined}
                  onContextMenu={(actions || getActions) ? (e) => handleContextMenu(e, row, index) : undefined}
                  className={joinClasses(
                    'align-middle text-left transition-colors duration-150 ease-out',
                    onRowClick && 'cursor-pointer hover:bg-primary-soft/50',
                    resolvedRowClassName
                  )}
                >
                  {visibleColumns.map((column) => {
                    const content = typeof column.render === 'function'
                      ? column.render(row, index)
                      : row?.[column.key];

                    return (
                      <td
                        key={column.key}
                        className={joinClasses(
                          densityClasses,
                          'max-w-[150px] sm:max-w-[200px] lg:max-w-[250px]',
                          column.className,
                          cellClassName
                        )}
                      >
                        {content}
                      </td>
                    );
                  })}

                  {showActionsColumn && (actions || getActions) && (
                    <td className={joinClasses(densityClasses, 'w-16 text-center', actionsClassName)} onClick={(event) => event.stopPropagation()}>
                      <div className="flex items-center justify-center">
                        {hasRowActions && (
                          <ActionMenu
                            menuId={rowId}
                            activeId={activeId}
                            onToggle={onToggleAction}
                            actions={rowActions}
                          />
                        )}
                      </div>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
          </table>
        </div>
      </div>

      {contextMenu && (
        <ActionMenu
          menuId={contextMenu.key}
          activeId={contextMenu.key}
          onToggle={() => setContextMenu(null)}
          actions={contextMenu.actions}
          anchorCoords={{ x: contextMenu.x, y: contextMenu.y }}
        />
      )}
    </motion.div>
  );
}
