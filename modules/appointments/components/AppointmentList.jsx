import { useEffect, useRef, useState } from "react";
import { getAppointments, updateAppointmentStatus } from "../api";

const STATUS_FILTERS = [
  ["", "All"],
  ["pending", "Pending"],
  ["confirmed", "Confirmed"],
  ["completed", "Completed"],
  ["cancelled", "Cancelled"],
];

const STATUS_BADGES = {
  pending: "bg-amber-100 text-amber-800",
  confirmed: "bg-emerald-100 text-emerald-800",
  completed: "bg-blue-100 text-blue-800",
  cancelled: "bg-gray-200 text-gray-700",
};

const ACTIONS = {
  confirmed: { label: "Confirm", className: "bg-emerald-600 text-white hover:bg-emerald-700" },
  completed: { label: "Complete", className: "bg-blue-600 text-white hover:bg-blue-700" },
};

// 30 appointments a page
const PER_PAGE = 30;

// Page numbers with gaps: 1 … 4 5 6 … 12
const pageNumbers = (current, last) => {
  const pages = new Set([1, last, current - 1, current, current + 1]);
  const sorted = [...pages].filter((n) => n >= 1 && n <= last).sort((a, b) => a - b);
  return sorted.flatMap((n, i) => (i > 0 && n - sorted[i - 1] > 1 ? ["gap-" + n, n] : [n]));
};

// "Fri, 20 Nov 2026, 10:00 AM - 11:20 AM" -> ["Fri, 20 Nov 2026", "10:00 AM - 11:20 AM"]
const splitWhen = (label = "") => {
  const at = label.lastIndexOf(", ");
  return at > 0 ? [label.slice(0, at), label.slice(at + 2)] : [label, ""];
};

export default function AppointmentList({ getBookableUrl, onStatusChange }) {
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const latestRequest = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);

    return () => clearTimeout(timer);
  }, [search]);

  const load = async () => {
    const requestId = ++latestRequest.current;
    setLoading(true);

    try {
      const result = await getAppointments({ status, search: debouncedSearch, page, per_page: PER_PAGE });
      if (requestId !== latestRequest.current) return;
      setData(result);
      setError("");
    } catch (err) {
      if (requestId === latestRequest.current) setError(err.message);
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, debouncedSearch, page]);

  const changeStatus = async (id, nextStatus) => {
    setBusyId(id);
    setError("");
    setConfirmCancelId(null);

    try {
      await updateAppointmentStatus(id, nextStatus);
      onStatusChange?.();
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  const appointments = data?.appointments || [];
  const pagination = data?.pagination;

  return (
    <div>
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_FILTERS.map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={status === value}
              onClick={() => { setStatus(value); setPage(1); }}
              className={`rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition ${status === value ? "bg-[var(--primary-color)] text-white" : "bg-white text-[#62748E] hover:text-[var(--primary-color)]"}`}
            >
              {label}
            </button>
          ))}
        </div>
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search name, phone, email or listing"
          aria-label="Search appointments"
          className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[var(--primary-color)] lg:w-80"
        />
      </div>

      {error && <p role="alert" className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

      {/* Appointments as cards */}
      <div className={`transition-opacity ${loading && data ? "opacity-60" : ""}`} aria-busy={loading}>
        {!data && loading && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {[...Array(6)].map((_, index) => (
              <div key={index} className="h-56 animate-pulse rounded-xl border border-gray-200 bg-white" />
            ))}
          </div>
        )}

        {data && appointments.length === 0 && (
          <div className="rounded-xl border border-gray-200 bg-white px-4 py-12 text-center text-sm text-[#62748E]">
            {status || debouncedSearch ? "No appointments match this filter." : "No appointments yet. New bookings will appear here."}
          </div>
        )}

        {appointments.length > 0 && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {appointments.map((item) => {
              const url = getBookableUrl?.(item);
              const canCancel = item.allowed_statuses.includes("cancelled");
              const isBusy = busyId === item.id;
              const [day, time] = splitWhen(item.time_label);
              const actions = item.allowed_statuses.filter((next) => ACTIONS[next]);

              return (
                <div key={item.id} className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md">
                  {/* Date / time + status */}
                  <div className="flex items-start justify-between gap-2 border-b border-gray-100 bg-gray-50 px-4 py-2.5">
                    <div>
                      <p className="mb-0 text-sm font-semibold text-[#1A1F36]">{day}</p>
                      {time && <p className="mb-0 text-xs text-[#62748E]">{time}</p>}
                    </div>
                    <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${STATUS_BADGES[item.status]}`}>{item.status}</span>
                  </div>

                  <div className="flex flex-1 flex-col px-4 py-3">
                    {/* Customer */}
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold uppercase text-[var(--primary-color)]">
                        {(item.name || "?").trim().charAt(0)}
                      </span>
                      <div className="min-w-0 leading-tight">
                        <p className="mb-0 font-semibold text-[#1A1F36]">{item.name}</p>
                        <a href={`tel:${item.phone}`} className="mt-0.5 block text-xs text-[#62748E] no-underline hover:text-[var(--primary-color)]">{item.phone}</a>
                        <a href={`mailto:${item.email}`} className="mt-0.5 block break-all text-xs text-[#62748E] no-underline hover:text-[var(--primary-color)]">{item.email}</a>
                      </div>
                    </div>

                    {item.message && (
                      <p className="mb-0 mt-2.5 whitespace-pre-line break-words rounded-lg bg-gray-50 px-3 py-2 text-xs italic text-[#62748E]">&ldquo;{item.message}&rdquo;</p>
                    )}

                    {/* Listing + owner */}
                    <div className="mt-3 space-y-1 text-xs">
                      <p className="mb-0">
                        <span className="text-[#94A3B8]">Listing: </span>
                        {url ? (
                          <a href={url} target="_blank" rel="noreferrer" className="font-medium text-[#1A1F36] no-underline hover:text-[var(--primary-color)] hover:underline">{item.bookable_title}</a>
                        ) : (
                          <span className="font-medium text-[#1A1F36]">{item.bookable_title}</span>
                        )}
                      </p>
                      {data.can_view_all && (
                        <p className="mb-0">
                          <span className="text-[#94A3B8]">Owner: </span>
                          <span className="font-medium text-[#1A1F36]">{item.owner_name || "-"}</span>
                        </p>
                      )}
                    </div>

                    <div className="mt-auto" />

                    {/* Actions */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3">
                      {confirmCancelId === item.id ? (
                        <>
                          <span className="text-xs text-[#62748E]">Cancel this?</span>
                          <button type="button" disabled={isBusy} onClick={() => changeStatus(item.id, "cancelled")} className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">Yes, cancel</button>
                          <button type="button" onClick={() => setConfirmCancelId(null)} className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-semibold text-[#62748E] hover:bg-gray-50">No</button>
                        </>
                      ) : (
                        <>
                          {actions.map((next) => (
                            <button key={next} type="button" disabled={isBusy} onClick={() => changeStatus(item.id, next)} className={`flex-1 rounded-md px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${ACTIONS[next].className}`}>
                              {ACTIONS[next].label}
                            </button>
                          ))}
                          {canCancel && (
                            <button type="button" disabled={isBusy} onClick={() => setConfirmCancelId(item.id)} className="flex-1 rounded-md border border-red-300 bg-white px-3 py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50">Cancel</button>
                          )}
                          {item.allowed_statuses.length === 0 && <span className="text-xs text-gray-400">No action needed</span>}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
      {/* Count + numbered pages (30 a page) */}
      {pagination && pagination.total > 0 && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 text-sm text-[#62748E]">
          <span>
            Showing {(pagination.current_page - 1) * pagination.per_page + 1}–{Math.min(pagination.current_page * pagination.per_page, pagination.total)} of {pagination.total} appointments
          </span>

          {pagination.last_page > 1 && (
            <nav className="flex flex-wrap items-center gap-1.5" aria-label="Appointments pages">
              <button type="button" disabled={page <= 1 || loading} onClick={() => setPage(page - 1)} className="h-9 rounded-md border border-gray-300 bg-white px-3 font-semibold transition hover:border-[var(--primary-color)] hover:text-[var(--primary-color)] disabled:opacity-40">Previous</button>
              {pageNumbers(pagination.current_page, pagination.last_page).map((n) =>
                typeof n === "string" ? (
                  <span key={n} className="px-1 text-[#94A3B8]">…</span>
                ) : (
                  <button
                    key={n}
                    type="button"
                    disabled={loading}
                    aria-current={n === pagination.current_page ? "page" : undefined}
                    onClick={() => setPage(n)}
                    className={`h-9 min-w-[36px] rounded-md border px-2 font-semibold transition ${n === pagination.current_page ? "border-[var(--primary-color)] bg-[var(--primary-color)] text-white" : "border-gray-300 bg-white hover:border-[var(--primary-color)] hover:text-[var(--primary-color)]"}`}
                  >
                    {n}
                  </button>
                )
              )}
              <button type="button" disabled={page >= pagination.last_page || loading} onClick={() => setPage(page + 1)} className="h-9 rounded-md border border-gray-300 bg-white px-3 font-semibold transition hover:border-[var(--primary-color)] hover:text-[var(--primary-color)] disabled:opacity-40">Next</button>
            </nav>
          )}
        </div>
      )}
    </div>
  );
}
