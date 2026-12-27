/** Rows per page, as in the template's list screens. */
export const PAGE_SIZE = 6;

/** The rows of one page; `page` is clamped to the pages that exist. */
export function pageOf<T>(list: readonly T[], page: number) {
  const pageCount = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const current = Math.min(Math.max(1, page), pageCount);
  return { rows: list.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE), page: current };
}

export const paginationLabels = (name: string) => ({
  navigation: `${name} pages`,
  previous: '← Prev',
  next: 'Next →',
});

export const formatTotal = ({ total }: { total: number }) => `Total: ${total} results`;
export const formatPageOf = ({ page, pageCount }: { page: number; pageCount: number }) =>
  `Page ${page} of ${pageCount}`;
