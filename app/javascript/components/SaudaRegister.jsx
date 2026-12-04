import React, { useEffect, useMemo, useState } from "react";
import { deleteSauda, listParties, listSaudas, saudaRegisterUrl } from "../lib/api";
import Combobox from "./Combobox";
import SaudaList from "./SaudaList";
import SaudaDetailModal from "./SaudaDetailModal";

// What the year dropdown means when nothing is being narrowed to.
const ALL_YEARS = "";

// A synthetic entry at the top of the seller dropdown: not a real seller, so
// it is never in `sellers` and never sent to the server, but choosing it
// switches the register into showing every seller's saudas at once.
const ALL_SELLERS_ID = "all";
const ALL_SELLERS_OPTION = { id: ALL_SELLERS_ID, name: "All" };

// How many rows the register shows at once, so a long register doesn't
// render every sauda's marks and bills onto the page in one go.
const PAGE_SIZE = 50;

// Years are matched on the four digits they start with, which is all that says
// which financial year something falls in.
const startYear = (year) => String(year ?? "").slice(0, 4);

// India's financial year runs 1 April to 31 March, so January to March still
// belong to the year that started the previous April. Only the April boundary
// is read here; the labels themselves are written by the server.
const currentStartYear = () => {
  const today = new Date();
  return String(today.getMonth() < 3 ? today.getFullYear() - 1 : today.getFullYear());
};

// A lot no. lives on the sauda's marks, not the sauda itself, so the search
// box checks every mark's own list rather than a field on the sauda. A plain
// substring, not a whole-lot match, so "a" still finds lot "aa".
const matchesLotNo = (sauda, query) => {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;

  return sauda.sauda_marks.some((mark) => (mark.lot_nos || "").toLowerCase().includes(needle));
};

// The sauda register starts from a seller: pick one (or create one on the spot)
// and the register for that seller opens below.
export default function SaudaRegister({
  sellerId,
  sellerJustAdded,
  saudaSaved,
  onNavigate,
}) {
  const [sellers, setSellers] = useState([]);
  const [loadingSellers, setLoadingSellers] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(sellerId ?? null);

  const [saudas, setSaudas] = useState([]);
  const [loadingSaudas, setLoadingSaudas] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [year, setYear] = useState(ALL_YEARS);
  const [saudaNoFilter, setSaudaNoFilter] = useState("");
  const [lotNoFilter, setLotNoFilter] = useState("");
  const [saudaDateFilter, setSaudaDateFilter] = useState("");
  const [viewingSauda, setViewingSauda] = useState(null);
  const [page, setPage] = useState(1);

  // Whether there's enough typed to search by, on its own, before any seller
  // is picked.
  const hasActiveFilters = Boolean(saudaNoFilter || lotNoFilter || saudaDateFilter);

  useEffect(() => {
    let current = true;
    setLoadingSellers(true);

    listParties("seller")
      .then((records) => {
        if (!current) return;
        setSellers(records);
        setError(null);
      })
      .catch(() => {
        if (current) setError("Could not load the seller list.");
      })
      .finally(() => {
        if (current) setLoadingSellers(false);
      });

    return () => {
      current = false;
    };
  }, []);

  // Arriving back from "add new" with ?seller_id=… preselects what was created.
  useEffect(() => {
    setSelectedId(sellerId ?? null);
  }, [sellerId]);

  useEffect(() => {
    if (!selectedId) {
      setSaudas([]);
      return undefined;
    }

    let current = true;
    setLoadingSaudas(true);
    // A search typed for the seller just left behind shouldn't silently narrow
    // the one just picked.
    setSaudaNoFilter("");
    setLotNoFilter("");
    setSaudaDateFilter("");

    listSaudas(selectedId === ALL_SELLERS_ID ? null : selectedId)
      .then((records) => {
        if (!current) return;
        setSaudas(records);
        // Open on the financial year we are in when the seller has saudas in it,
        // and on everything when they do not, so the register never opens empty
        // on a year nothing was traded in.
        const thisYear = records.find(
          (sauda) => startYear(sauda.financial_year) === currentStartYear(),
        );
        setYear(thisYear ? thisYear.financial_year : ALL_YEARS);
        setError(null);
      })
      .catch(() => {
        if (current) setError("Could not load the sauda register for this seller.");
      })
      .finally(() => {
        if (current) setLoadingSaudas(false);
      });

    return () => {
      current = false;
    };
  }, [selectedId]);

  // Lets a sauda no., lot no., or sauda date be searched for on its own,
  // before any seller is picked — the seller-driven effect above only loads
  // anything once one is. Bails out once a seller is picked, leaving that to
  // the effect above instead. A plain boolean dependency rather than the
  // filter values themselves, so this only refetches at the edges of typing
  // (none typed -> something typed, or back to none), not on every keystroke;
  // narrowing further as more is typed is left to `visible` below.
  useEffect(() => {
    if (selectedId) return undefined;

    if (!hasActiveFilters) {
      setSaudas([]);
      return undefined;
    }

    let current = true;
    setLoadingSaudas(true);

    listSaudas(null)
      .then((records) => {
        if (!current) return;
        setSaudas(records);
        setError(null);
      })
      .catch(() => {
        if (current) setError("Could not load the sauda register.");
      })
      .finally(() => {
        if (current) setLoadingSaudas(false);
      });

    return () => {
      current = false;
    };
  }, [selectedId, hasActiveFilters]);

  const addNewSeller = (name) => {
    const params = new URLSearchParams({ return: "/sauda" });
    if (name) params.set("name", name);

    onNavigate(`/sellers/new?${params}`);
  };

  // A download leaves the page where it is, so the menu has to be shut by hand.
  const closeDropdown = (event) => {
    event.currentTarget.closest("details").open = false;
  };

  // The new-sauda form picks its own seller from a dropdown rather than
  // inheriting whichever one is selected here, so nothing is passed along.
  const addNewSauda = () => onNavigate("/sauda/new");

  // The sauda's own seller, not whatever is selected here — in the "All"
  // register that is not a real seller at all.
  const editSauda = (sauda) =>
    onNavigate(`/sauda/edit?seller_id=${sauda.seller_id}&sauda_id=${sauda.id}`);

  // A sauda takes its marks and grades down with it, so the confirmation names
  // the sauda rather than asking about "this row".
  const removeSauda = async (sauda) => {
    const label = sauda.sauda_no ? `sauda ${sauda.sauda_no}` : "this sauda";
    if (!window.confirm(`Delete ${label} for ${sauda.buyer_name}? This cannot be undone.`)) {
      return;
    }

    setDeletingId(sauda.id);
    try {
      await deleteSauda(sauda.id);
      setSaudas((records) => records.filter((record) => record.id !== sauda.id));
      setError(null);
    } catch {
      setError("Could not delete that sauda.");
    } finally {
      setDeletingId(null);
    }
  };

  const selected = sellers.find((seller) => String(seller.id) === String(selectedId)) ?? null;
  const isAll = selectedId === ALL_SELLERS_ID;
  // Searching by sauda no., lot no., or sauda date on its own, with no
  // seller picked yet — spans every seller, same as "All" does.
  const searching = !selectedId && hasActiveFilters;

  // Only the years this seller has saudas in, newest first. Deleting the last
  // sauda of a year takes that year off the list, so what is chosen is read
  // back through it rather than trusted on its own.
  const years = useMemo(
    () => [...new Set(saudas.map((sauda) => sauda.financial_year))].sort().reverse(),
    [saudas],
  );
  const activeYear = years.includes(year) ? year : ALL_YEARS;
  const visible = useMemo(() => {
    const saudaNoNeedle = saudaNoFilter.trim().toLowerCase();

    return saudas
      .filter((sauda) => activeYear === ALL_YEARS || sauda.financial_year === activeYear)
      .filter((sauda) => !saudaNoNeedle || (sauda.sauda_no || "").toLowerCase().includes(saudaNoNeedle))
      .filter((sauda) => !saudaDateFilter || sauda.sauda_date === saudaDateFilter)
      .filter((sauda) => matchesLotNo(sauda, lotNoFilter));
  }, [saudas, activeYear, saudaNoFilter, saudaDateFilter, lotNoFilter]);

  // Narrowing the register to a different seller, year, or search starts back
  // at its first page rather than leaving it wherever the last one was.
  useEffect(() => {
    setPage(1);
  }, [selectedId, activeYear, saudaNoFilter, saudaDateFilter, lotNoFilter]);

  const clearFilters = () => {
    setSaudaNoFilter("");
    setLotNoFilter("");
    setSaudaDateFilter("");
  };

  // Both flashes are driven by the query string, so they only belong to the
  // seller we were sent back with.
  const cameBackWith = selected && String(sellerId) === String(selected.id);
  const justAdded = sellerJustAdded && cameBackWith;
  const justSaved = saudaSaved && cameBackWith;

  return (
    <div className="card panel" role="tabpanel">
      <div className="panel__header">
        <h2>Sauda Register</h2>
        <div className="panel__actions">
          {/* A native disclosure rather than a menu built from state: the open
              and closed of it, and the keyboard, are the browser's job. Only
              worth offering once there is a seller (and so a register) to
              export. */}
          {selected && (
            <details className="dropdown">
              <summary className="button">Export</summary>
              <ul className="dropdown__menu" onClick={closeDropdown}>
                <li>
                  <a
                    className="dropdown__item"
                    href={saudaRegisterUrl(selectedId, "pdf", activeYear)}
                    download
                  >
                    PDF
                  </a>
                </li>
                <li>
                  <a
                    className="dropdown__item"
                    href={saudaRegisterUrl(selectedId, "xlsx", activeYear)}
                    download
                  >
                    Excel
                  </a>
                </li>
              </ul>
            </details>
          )}

          {/* Always available: the new-sauda form picks its own seller from a
              dropdown rather than requiring one to already be selected here. */}
          <button type="button" className="button button--primary" onClick={addNewSauda}>
            New Sauda
          </button>
        </div>
      </div>

      {error && <p className="alert alert--error">{error}</p>}
      {justAdded && (
        <p className="alert alert--success">{selected.name} was added and selected.</p>
      )}
      {justSaved && <p className="alert alert--success">Sauda saved.</p>}

      <div className="filters">
        <Combobox
          label="Seller"
          options={[ALL_SELLERS_OPTION, ...sellers]}
          value={selectedId}
          loading={loadingSellers}
          onSelect={(seller) => setSelectedId(seller ? seller.id : null)}
          onAddNew={addNewSeller}
          addNewLabel="Add new seller"
          placeholder="Type a seller name…"
          emptyMessage="No sellers on record yet."
        />

        {/* Narrow the rows already loaded for this seller/year rather than
            going back to the server — there's nothing here the register
            doesn't already have in hand. Right beside Seller, and on offer
            even before one is picked: typing a sauda no., lot no., or sauda
            date on its own searches across every seller. */}
        <div className="field">
          <label htmlFor="register-sauda-no">Sauda no.</label>
          <input
            id="register-sauda-no"
            type="text"
            value={saudaNoFilter}
            placeholder="Search sauda no…"
            onChange={(event) => setSaudaNoFilter(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="register-lot-no">Lot no.</label>
          <input
            id="register-lot-no"
            type="text"
            value={lotNoFilter}
            placeholder="Search lot no…"
            onChange={(event) => setLotNoFilter(event.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="register-sauda-date">Sauda date</label>
          <input
            id="register-sauda-date"
            type="date"
            value={saudaDateFilter}
            onChange={(event) => setSaudaDateFilter(event.target.value)}
          />
        </div>

        {hasActiveFilters && (
          <button type="button" className="button button--small" onClick={clearFilters}>
            Clear filters
          </button>
        )}

        {/* Only the years there are saudas in are worth offering. */}
        {(selected || isAll) && years.length > 0 && (
          <div className="field">
            <label htmlFor="register-year">Financial year</label>
            <select
              id="register-year"
              value={activeYear}
              onChange={(event) => setYear(event.target.value)}
            >
              {years.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
              <option value={ALL_YEARS}>All years</option>
            </select>
          </div>
        )}
      </div>

      {selected || isAll || searching ? (
        <SaudaList
          saudas={visible}
          loading={loadingSaudas}
          sellerName={selected ? selected.name : null}
          showSaudaNo={isAll || searching}
          emptyMessage={
            hasActiveFilters && saudas.length > 0
              ? "No saudas match those filters."
              : undefined
          }
          page={page}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
          onView={setViewingSauda}
          onEdit={editSauda}
          onDelete={removeSauda}
          deletingId={deletingId}
        />
      ) : (
        <p className="muted">
          Pick a seller (or “All”) to see their saudas, or search by sauda no., lot no., or
          sauda date above. Seller not in the list? Type the name and choose “Add new seller”.
        </p>
      )}

      {viewingSauda && (
        <SaudaDetailModal
          sauda={viewingSauda}
          onClose={() => setViewingSauda(null)}
          onEdit={(sauda) => {
            setViewingSauda(null);
            editSauda(sauda);
          }}
        />
      )}
    </div>
  );
}
