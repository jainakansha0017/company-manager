import React from "react";
import { formatKg } from "./SaudaMarkFields";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun",
                "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "2026-09-21" -> "21 Sep 2026". Spelled out rather than run through
// toLocaleDateString, which abbreviates September to the wider "Sept" in every
// day-first English locale and so wraps the column. Reading the parts straight
// off the string also keeps a timezone from shifting the day.
export const formatDate = (value) => {
  const [year, month, day] = value.split("-");
  return `${day} ${MONTHS[Number(month) - 1]} ${year}`;
};

// A dash for a figure the sauda does not carry yet, rather than a bare zero.
const money = (value) =>
  value == null
    ? "—"
    : Number(value).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });

const gradeList = (mark) => mark.sauda_grades.map((entry) => entry.grade).join(", ") || "—";

// A sauda split into more than one bill shows every bill no. (or date, or
// buyer) joined together, rather than only the first — the buyer is each
// bill's own now, so a split sauda can show more than one.
const billNos = (sauda) => sauda.sauda_bills.map((bill) => bill.bill_no).filter(Boolean).join(", ") || "—";
const billDates = (sauda) =>
  sauda.sauda_bills.map((bill) => (bill.bill_date ? formatDate(bill.bill_date) : null))
    .filter(Boolean).join(", ") || "—";
const buyerNames = (sauda) =>
  [...new Set(sauda.sauda_bills.map((bill) => bill.buyer_name).filter(Boolean))].join(", ") || "—";
const destinations = (sauda) =>
  [...new Set(sauda.sauda_bills.map((bill) => bill.destination).filter(Boolean))].join(", ") || "—";

// What the seller's register comes to. A sauda that carries no figure yet
// contributes nothing rather than breaking the sum.
const totalOf = (saudas, field) =>
  saudas.reduce((sum, sauda) => sum + Number(sauda[field] ?? 0), 0);

export default function SaudaList({
  saudas,
  loading,
  sellerName,
  showSaudaNo = false,
  emptyMessage,
  page = 1,
  pageSize = 50,
  onPageChange,
  onView,
  onEdit,
  onDelete,
  deletingId,
}) {
  if (loading) return <p className="muted">Loading saudas…</p>;

  if (saudas.length === 0) {
    return (
      <p className="muted">
        {emptyMessage ?? (
          <>
            {sellerName ? `No saudas for ${sellerName} yet. ` : "No saudas yet. "}
            Use “Add New Sauda” to create the first one.
          </>
        )}
      </p>
    );
  }

  // The Sauda band gains a leading Sauda no. column only in the "All"
  // register, where a row's own number is what ties it back to one seller.
  const saudaColumns = showSaudaNo ? 6 : 5;

  // The totals above add up every row that matches, but the table itself only
  // ever shows one page of them. Clamped rather than trusted as given, so a
  // deletion that leaves the current page past the end doesn't blank the
  // table until the parent catches up.
  const totalPages = Math.max(1, Math.ceil(saudas.length / pageSize));
  const safePage = Math.min(Math.max(page, 1), totalPages);
  const firstRow = (safePage - 1) * pageSize;
  const pageSaudas = saudas.slice(firstRow, firstRow + pageSize);

  return (
    <>
      {/* What the register adds up to, before the rows it is made of. */}
      <dl className="totals">
        <div className="totals__item">
          <dt>Total tax bill amt</dt>
          <dd>{money(totalOf(saudas, "total_tax_bill_amt"))}</dd>
        </div>
        <div className="totals__item">
          <dt>Total amount</dt>
          <dd>{money(totalOf(saudas, "amount"))}</dd>
        </div>
        <div className="totals__item">
          <dt>Total brokerage amt</dt>
          <dd>{money(totalOf(saudas, "brokerage_amt"))}</dd>
        </div>
      </dl>

      <div className="table-scroll">
        <table className="table table--register">
          {/* A fixed layout sizes its columns from the first row, and that row is
              the bands, whose cells each span five. The widths live here instead,
              in companies.css against `col`. */}
          <colgroup>
            {showSaudaNo && <col className="col-sauda-no" />}
            <col className="col-date" />
            <col className="col-invoice" />
            <col className="col-bill-date" />
            <col className="col-destination" />
            <col className="col-buyer" />
            <col className="col-mark" />
            <col className="col-lot" />
            <col className="col-grade" />
            <col className="col-bags" />
            <col className="col-kg" />
            <col className="col-total" />
            <col className="col-gst" />
            <col className="col-amount" />
            <col className="col-brokerage" />
            <col className="col-actions" />
          </colgroup>

          {/* Three bands: what the sauda is, what went out under each mark, and
              what the bill came to. Each column's own heading can stay short
              because the band above it says which of the three it belongs to. */}
          <thead>
            <tr className="table__bands">
              <th colSpan={saudaColumns}>Sauda</th>
              <th colSpan={5} className="col--band-start">
                Mark
              </th>
              <th colSpan={4} className="col--band-start">
                Bill
              </th>
              <th className="col--band-start" aria-label="Actions" />
            </tr>
            <tr>
              {showSaudaNo && <th>Sauda no.</th>}
              <th>Date</th>
              <th>Tax invoice no.</th>
              <th>Tax invoice date</th>
              <th>Destination</th>
              <th>Buyer</th>

              <th className="col--band-start">Mark</th>
              <th>Lot no.</th>
              <th>Grade</th>
              <th className="numeric">Bags</th>
              <th className="numeric">Kg</th>

              <th className="numeric col--band-start">Total tax bill amt</th>
              <th className="numeric">GST</th>
              <th className="numeric">Amount</th>
              <th className="numeric">Brokerage</th>

              <th className="col--band-start" />
            </tr>
          </thead>
          <tbody>
            {pageSaudas.map((sauda, saudaIndex) => {
              // A row per mark, with the sauda's own columns spanned down the
              // side of them. A sauda with no marks still gets its one row.
              const marks = sauda.sauda_marks.length ? sauda.sauda_marks : [null];
              const span = marks.length;
              // Every other sauda is tinted as a whole, so a group of mark rows
              // reads as one sauda without having to trace the spanned cells.
              const tint = saudaIndex % 2 ? " table__row--tinted" : "";

              return marks.map((mark, index) => (
                <tr
                  key={mark ? `${sauda.id}-${mark.id}` : sauda.id}
                  className={`table__row--clickable ${index === 0 ? "table__row--sauda" : ""}${tint}`}
                  onClick={() => onView(sauda)}
                >
                  {index === 0 && (
                    <>
                      {showSaudaNo && <td rowSpan={span}>{sauda.sauda_no || "—"}</td>}
                      <td rowSpan={span}>{formatDate(sauda.sauda_date)}</td>
                      <td rowSpan={span}>{billNos(sauda)}</td>
                      <td rowSpan={span}>{billDates(sauda)}</td>
                      <td rowSpan={span}>{destinations(sauda)}</td>
                      <td rowSpan={span}>{buyerNames(sauda)}</td>
                    </>
                  )}

                  <td className="col--band-start">{mark ? mark.mark_name : "—"}</td>
                  <td>{mark?.lot_nos || "—"}</td>
                  <td>{mark ? gradeList(mark) : "—"}</td>
                  <td className="numeric">{mark ? mark.total_bags : "—"}</td>
                  <td className="numeric">{mark ? formatKg(Number(mark.total_kg)) : "—"}</td>

                  {index === 0 && (
                    <>
                      <td rowSpan={span} className="numeric col--band-start">
                        {money(sauda.total_tax_bill_amt)}
                      </td>
                      <td rowSpan={span} className="numeric">
                        {money(sauda.gst_amt)}
                      </td>
                      <td rowSpan={span} className="numeric">
                        {money(sauda.amount)}
                      </td>
                      <td rowSpan={span} className="numeric">
                        {money(sauda.brokerage_amt)}
                      </td>

                      {/* Edit and delete act on the whole sauda, so like its
                          other columns they sit beside all of its marks. */}
                      <td rowSpan={span} className="col--band-start">
                        <div className="table__actions table__actions--stacked">
                          <button
                            type="button"
                            className="button button--small"
                            onClick={(event) => {
                              event.stopPropagation();
                              onEdit(sauda);
                            }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="button button--small button--danger"
                            onClick={(event) => {
                              event.stopPropagation();
                              onDelete(sauda);
                            }}
                            disabled={deletingId === sauda.id}
                          >
                            {deletingId === sauda.id ? "Deleting…" : "Delete"}
                          </button>
                        </div>
                      </td>
                    </>
                  )}
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>

      {totalPages > 1 && (
        <div className="pagination">
          <span className="muted">
            Showing {firstRow + 1}–{Math.min(firstRow + pageSize, saudas.length)} of{" "}
            {saudas.length}
          </span>
          <button
            type="button"
            className="button button--small"
            disabled={safePage <= 1}
            onClick={() => onPageChange(safePage - 1)}
          >
            Previous
          </button>
          <span>
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            className="button button--small"
            disabled={safePage >= totalPages}
            onClick={() => onPageChange(safePage + 1)}
          >
            Next
          </button>
        </div>
      )}
    </>
  );
}
