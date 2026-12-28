import { useMemo } from "react";
import { AllCommunityModule, themeQuartz } from "ag-grid-community";
import { AgGridProvider, AgGridReact } from "ag-grid-react";
import "./ReusableAgGrid.css";

const modules = [AllCommunityModule];
const theme = themeQuartz.withParams({
  accentColor: "#2563eb",
  borderRadius: 0,
  fontFamily: "inherit",
  fontSize: 13,
  headerBackgroundColor: "#f0f4f9",
  headerTextColor: "#46546b",
  rowHoverColor: "#fafbfd",
});

const defaultColDef = {
  autoHeight: true,
  cellDataType: false,
  flex: 1,
  minWidth: 120,
  resizable: true,
  sortable: false,
  suppressMovable: true,
  suppressKeyboardEvent: ({ event }) =>
    Boolean(event.target.closest("button, a, input, textarea, select, [role='combobox']")),
};

function GridCell({ value }) {
  return <div className="reusable-ag-grid-cell">{value}</div>;
}

function rowId({ data }) {
  return String(data.id);
}

export default function ReusableAgGrid({
  label,
  captionClassName,
  className = "",
  headers,
  columnMinWidths,
  rows,
  emptyMessage = "No records found.",
  pageSize = 20,
  sortable = false,
}) {
  const columnDefs = useMemo(() => headers.map((header, index) => ({
    colId: header || `column-${index}`,
    headerName: header,
    valueGetter: ({ data }) => data?.cells[index],
    cellRenderer: GridCell,
    sortable: sortable && header !== "Actions",
    comparator: sortable ? (_valueA, _valueB, nodeA, nodeB) => {
      const a = nodeA.data?.sortValues?.[index];
      const b = nodeB.data?.sortValues?.[index];
      return typeof a === "number" && typeof b === "number"
        ? a - b
        : String(a ?? "").localeCompare(String(b ?? ""));
    } : undefined,
    minWidth: columnMinWidths?.[header] ?? (header === "Options" ? 300 : header === "Actions" ? 180 : 120),
  })), [columnMinWidths, headers, sortable]);

  return (
    <section aria-label={label}>
      {captionClassName && <div className={captionClassName}>{label}</div>}
      <div className={`reusable-ag-grid ${className}`}>
        {rows.length === 0 ? (
          <div className="reusable-ag-grid-empty" role="status">{emptyMessage}</div>
        ) : (
          <AgGridProvider modules={modules}>
            <AgGridReact
              theme={theme}
              rowData={rows}
              columnDefs={columnDefs}
              defaultColDef={defaultColDef}
              getRowId={rowId}
              domLayout="autoHeight"
              suppressCellFocus
              pagination={Boolean(pageSize)}
              paginationPageSize={pageSize}
              paginationPageSizeSelector={false}
            />
          </AgGridProvider>
        )}
      </div>
    </section>
  );
}
