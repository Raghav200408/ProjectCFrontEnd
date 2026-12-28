import "./ListPagination.css";

export const LIST_PAGE_SIZE = 20;

export default function ListPagination({ page, total, pageSize = LIST_PAGE_SIZE, onPageChange }) {
  const pageCount = Math.ceil(total / pageSize);
  if (pageCount <= 1) return null;
  const current = Math.min(Math.max(page, 1), pageCount);
  return (
    <nav aria-label="List pages" className="list-pagination">
      <button type="button" disabled={current === 1} onClick={() => onPageChange(current - 1)}>Previous</button>
      <span>Page {current} of {pageCount} · {total} items</span>
      <button type="button" disabled={current === pageCount} onClick={() => onPageChange(current + 1)}>Next</button>
    </nav>
  );
}
