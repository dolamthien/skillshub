import React, { ReactNode } from 'react';

interface StandardPageLayoutProps {
  /** The toolbar slot, containing View Mode toggle, Smart Action, New Record button, etc. */
  toolbarSlot?: ReactNode;
  /** The bulk action bar slot, usually shown when rows are selected. Make sure this component uses sticky positioning internally, or StandardPageLayout will wrap it. */
  bulkActionsSlot?: ReactNode;
  /** The search and filter combinations slot. */
  filterSlot?: ReactNode;
  /** The main data grid/list/card rendering slot. */
  children: ReactNode;
  /** The pagination component slot at the footer. */
  paginationSlot?: ReactNode;
}

export function StandardPageLayout({
  toolbarSlot,
  bulkActionsSlot,
  filterSlot,
  children,
  paginationSlot
}: StandardPageLayoutProps) {
  return (
    <div className="flex flex-col gap-2 sm:gap-4 flex-1 h-full min-h-0">
      {/* 1. Toolbar Row */}
      {toolbarSlot && (
        <div className="shrink-0">
          {toolbarSlot}
        </div>
      )}

      {/* 2. Bulk Action Bar */}
      {bulkActionsSlot && (
        <div className="sticky top-0 z-50 overflow-visible">
          {bulkActionsSlot}
        </div>
      )}

      {/* 3. Filter & Search Bar */}
      {filterSlot && (
        <div className="shrink-0">
          {filterSlot}
        </div>
      )}

      {/* 4. Data Content / Grid */}
      <div className="flex-1 min-h-0 relative">
        {children}
      </div>

      {/* 5. Pagination / Footer */}
      {paginationSlot && (
        <div className="mt-auto shrink-0 sticky bottom-0 -mb-3 sm:-mb-4 lg:-mb-4 -mx-3 sm:mx-0 z-40 relative">
          {paginationSlot}
        </div>
      )}
    </div>
  );
}
