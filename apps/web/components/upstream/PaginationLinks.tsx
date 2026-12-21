'use client';

// Numbered-window/count logic adapted from OpenReview PaginationLinks.js. AGPL-3.0-or-later.
export default function PaginationLinks({
  currentPage,
  itemsPerPage,
  totalCount,
  setCurrentPage,
}: {
  currentPage: number;
  itemsPerPage: number;
  totalCount: number;
  setCurrentPage: (page: number) => void;
}) {
  const pageCount = Math.ceil(totalCount / itemsPerPage);
  if (pageCount <= 1) return null;
  const pageListLength = Math.min(7, pageCount);
  const firstPage = Math.min(
    Math.max(currentPage - Math.floor(pageListLength / 2), 1),
    Math.max(pageCount - pageListLength + 1, 1),
  );
  const pages: {
    label: string;
    name: string;
    number: number;
    extra?: string;
    disabled?: boolean;
  }[] = [
    { label: '«', name: 'First', number: 1, extra: 'left-arrow', disabled: currentPage === 1 },
    {
      label: '‹',
      name: 'Previous',
      number: currentPage - 1,
      extra: 'left-arrow',
      disabled: currentPage === 1,
    },
    ...Array.from({ length: pageListLength }, (_, i) => ({
      label: String(firstPage + i),
      name: `Page ${firstPage + i}`,
      number: firstPage + i,
    })),
    {
      label: '›',
      name: 'Next',
      number: currentPage + 1,
      extra: 'right-arrow',
      disabled: currentPage === pageCount,
    },
    {
      label: '»',
      name: 'Last',
      number: pageCount,
      extra: 'right-arrow',
      disabled: currentPage === pageCount,
    },
  ];
  return (
    <nav className="pagination-container" aria-label="Page navigation">
      <ul className="pagination">
        {pages.map((page) => {
          const active = page.number === currentPage && !page.extra;
          return (
            <li
              key={page.name}
              className={[page.extra, active ? 'active' : '', page.disabled ? 'disabled' : '']
                .filter(Boolean)
                .join(' ')}
            >
              <button
                type="button"
                aria-label={page.name}
                aria-current={active ? 'page' : undefined}
                disabled={page.disabled}
                onClick={() => {
                  if (!active) setCurrentPage(page.number);
                }}
              >
                {page.label}
              </button>
            </li>
          );
        })}
      </ul>
      <span className="pagination-count">
        Showing {(currentPage - 1) * itemsPerPage + 1}-
        {Math.min(currentPage * itemsPerPage, totalCount)} of {totalCount}
      </span>
    </nav>
  );
}
