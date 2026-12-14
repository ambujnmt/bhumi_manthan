"use client";

import React, { useEffect, useState } from "react";
import { Spinner } from "@heroui/react";
import { FiDownload, FiSearch, FiTrash2 } from "react-icons/fi";
import Tmodal from "../../Tmodal/Tmodal";
import { deleteLeadExport, downloadLeads, getLeadExports } from "../../../utils/adminFetchApi";
import { showToast } from "../../../store/toast";

const inputClass =
    "mt-1 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100";
const labelClass = "block text-sm font-medium text-[#1A1F36]";

const inr = (value) =>
    Number(value || 0).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

const formatDate = (value) =>
    value
        ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
        : "-";

// Filter keys -> readable labels (history)
const FILTER_LABELS = {
    type: "Lead type",
    status: "Status",
    period: "Received",
    from: "From",
    to: "To",
    q: "Search",
    unique: "Unique buyers",
    state: "State",
    city: "City",
    category: "Category",
    property_type: "Type",
    listing_type: "Sale / Rent",
    data_sold: "Data",
};

// Readable values: "month" -> "This month", "unsold" -> "Not sold yet" ...
const FILTER_VALUES = {
    type: { profile: "Get Number", property: "Property", property_get_number: "Property Get Number", project: "Project" },
    period: { today: "Today", month: "This month", year: "This year", custom: "Custom dates" },
    data_sold: { unsold: "Not sold yet", sold: "Already sold" },
};

const filterChips = (filters = {}) =>
    Object.entries(filters || {})
        .filter(([key]) => key !== "lead_ids")
        .map(([key, value]) => {
            if (key === "unique") return "Unique buyers only";
            const text = FILTER_VALUES[key]?.[value] || (key === "status" ? String(value).replace(/_/g, " ") : value);
            return `${FILTER_LABELS[key] || key}: ${text}`;
        });

/**
 * Download the filtered leads; optionally record who this data is sold to.
 * params  = filters for /leads/export (without format)
 * count   = leads in the file, alreadySold = how many of them were sold before (+ names)
 * "Sold to" is only a name typed by admin (no seller / broker list).
 */
export default function DownloadSellModal({ format, onClose, params, count, alreadySold, onDone }) {
    const [selling, setSelling] = useState(true);
    const [name, setName] = useState("");
    const [phone, setPhone] = useState("");
    const [amount, setAmount] = useState("");
    const [note, setNote] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    useEffect(() => {
        if (!format) return;
        setSelling(true);
        setName("");
        setPhone("");
        setAmount("");
        setNote("");
        setError("");
    }, [format]);

    const close = () => {
        if (!busy) onClose();
    };

    const submit = async () => {
        let sale = {};
        const buyerName = name.trim();

        if (selling) {
            if (!buyerName) {
                setError("Please enter the name of the person this data is sold to.");
                document.getElementById("dl_buyer_name")?.focus();
                return;
            }

            sale = {
                sold_to_name: buyerName,
                sold_to_phone: phone.trim(),
                sale_amount: amount === "" ? "" : Number(amount),
                sale_note: note.trim(),
            };
        }

        setBusy(true);
        setError("");

        try {
            const fileName = await downloadLeads({ ...params, format, ...sale }, selling ? buyerName : "");
            showToast(selling ? `Downloaded ${fileName} and saved as sold to ${buyerName}.` : `Downloaded ${fileName}`);
            onDone?.(selling);
            onClose();
        } catch (err) {
            setError(err?.message || "Download failed. Please try again.");
        } finally {
            setBusy(false);
        }
    };

    return (
        <Tmodal
            isOpen={Boolean(format)}
            onClose={close}
            size="2xl"
            title={`Download ${format === "xlsx" ? "Excel" : "CSV"} · ${count} ${count === 1 ? "lead" : "leads"}`}
            footer={
                <div className="flex gap-3">
                    <button type="button" onClick={close} disabled={busy} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700">
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={submit}
                        disabled={busy}
                        className="flex items-center gap-2 rounded-lg bg-[#E87722] px-4 py-2 text-white hover:bg-[#d96818] disabled:opacity-60"
                    >
                        {busy ? <Spinner size="sm" color="white" /> : <FiDownload size={15} />}
                        {selling ? "Save Sale & Download" : "Download"}
                    </button>
                </div>
            }
        >
            {format && (
                <div className="space-y-4">
                    {/* Just download / sell */}
                    <div role="radiogroup" aria-label="Download for" className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {[
                            [true, "Selling this data", "Add the buyer's name so you know which data went to whom."],
                            [false, "Only download", "For your own use. Nothing is saved."],
                        ].map(([value, label, help]) => (
                            <label
                                key={label}
                                className={`flex cursor-pointer gap-2.5 rounded-lg border p-3 transition ${selling === value ? "border-[#E87722] bg-orange-50" : "border-gray-200 hover:border-orange-200"}`}
                            >
                                <input type="radio" name="dl_mode" checked={selling === value} onChange={() => setSelling(value)} className="mt-1 accent-[#E87722]" />
                                <span>
                                    <span className="block text-sm font-semibold text-[#1A1F36]">{label}</span>
                                    <span className="block text-xs text-[#62748E]">{help}</span>
                                </span>
                            </label>
                        ))}
                    </div>

                    {alreadySold?.count > 0 && (
                        <p className="mb-0 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                            <b>{alreadySold.count}</b> of these {count} leads were already sold before
                            {alreadySold.names.length > 0 && <> (to {alreadySold.names.join(", ")})</>}. Use the filter
                            <b> “Not sold yet”</b> to download only fresh data.
                        </p>
                    )}

                    {selling && (
                        <>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                                <div>
                                    <label htmlFor="dl_buyer_name" className={labelClass}>
                                        Sold to<span className="text-red-500"> *</span>
                                    </label>
                                    <input
                                        id="dl_buyer_name"
                                        value={name}
                                        maxLength={255}
                                        autoComplete="off"
                                        onChange={(e) => setName(e.target.value)}
                                        placeholder="Buyer name, e.g. Rahul Estates"
                                        className={inputClass}
                                    />
                                </div>
                                <div>
                                    <label htmlFor="dl_buyer_phone" className={labelClass}>Buyer Phone</label>
                                    <input id="dl_buyer_phone" value={phone} maxLength={30} autoComplete="off" onChange={(e) => setPhone(e.target.value)} placeholder="Optional" className={inputClass} />
                                </div>
                                <div>
                                    <label htmlFor="dl_amount" className={labelClass}>Amount (₹)</label>
                                    <input id="dl_amount" type="number" min="0" step="1" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Optional" className={inputClass} />
                                </div>
                            </div>

                            <div>
                                <label htmlFor="dl_note" className={labelClass}>Note</label>
                                <textarea id="dl_note" rows={2} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className={inputClass} />
                            </div>

                            <p className="mb-0 text-xs text-[#62748E]">
                                Saved in <b>Download History</b> with the filters used. Each of these leads will show “Sold to {name.trim() || "…"}”.
                            </p>
                        </>
                    )}

                    {error && <p role="alert" className="mb-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
                </div>
            )}
        </Tmodal>
    );
}

/**
 * Download History: which leads data was sold to whom (+ download the same file again)
 */
// canDelete: show Delete; onChanged: a record was deleted (refresh the leads page)
export function DownloadHistoryModal({ isOpen, onClose, canDelete = false, onChanged }) {
    const [exports, setExports] = useState([]);
    const [total, setTotal] = useState(0);
    // all sales together: leads (enquiries) sold and different mobile numbers
    const [leadTotals, setLeadTotals] = useState({ total: 0, unique: 0 });
    const [loading, setLoading] = useState(false);
    const [search, setSearch] = useState("");
    const [downloadingId, setDownloadingId] = useState(null);
    // Delete asks once inline ("Delete?" -> Yes / No), no browser popup
    const [confirmId, setConfirmId] = useState(null);
    const [deletingId, setDeletingId] = useState(null);

    useEffect(() => {
        if (!isOpen) return;
        setSearch("");
        setConfirmId(null);
        setLoading(true);
        getLeadExports()
            .then((res) => {
                setExports(res?.data?.exports || []);
                setTotal(res?.data?.total_amount || 0);
                setLeadTotals({ total: res?.data?.total_leads || 0, unique: res?.data?.unique_leads || 0 });
            })
            .catch((error) => showToast(error?.message || "Unable to load download history.", "error"))
            .finally(() => setLoading(false));
    }, [isOpen]);

    const term = search.trim().toLowerCase();
    const list = exports.filter(
        (item) => !term || [item.export_no, item.buyer_name, item.buyer_phone, item.note, ...filterChips(item.filters)].some((value) => String(value || "").toLowerCase().includes(term))
    );
    const buyerCount = new Set(exports.map((item) => String(item.buyer_name || "").trim().toLowerCase())).size;

    const downloadAgain = async (item) => {
        setDownloadingId(item.id);
        try {
            const fileName = await downloadLeads({ export_id: item.id, format: item.format || "xlsx" }, item.buyer_name);
            showToast(`Downloaded ${fileName}`);
        } catch (error) {
            showToast(error?.message || "Download failed. Please try again.", "error");
        } finally {
            setDownloadingId(null);
        }
    };

    const removeSale = async (item) => {
        setDeletingId(item.id);
        try {
            const res = await deleteLeadExport(item.id);
            if (res?.status === false) throw new Error(res.message);
            setExports((list) => list.filter((row) => row.id !== item.id));
            setTotal((sum) => Math.max(0, Number(sum || 0) - Number(item.amount || 0)));
            showToast(res?.message || "Sale deleted.");
            onChanged?.();
        } catch (error) {
            showToast(error?.message || "Unable to delete. Please try again.", "error");
        } finally {
            setDeletingId(null);
            setConfirmId(null);
        }
    };

    return (
        <Tmodal isOpen={isOpen} onClose={onClose} size="5xl" title="Download History · Leads data sold">
            <div className="space-y-4 pb-2">
                {/* Totals */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {[
                        ["Sales", exports.length, "Downloads sold"],
                        ["Buyers", buyerCount, "Different names"],
                        ["Total leads", leadTotals.total, "All enquiries sold", "border-blue-100 bg-blue-50 text-blue-700"],
                        ["Unique leads", leadTotals.unique, "Different mobile numbers", "border-purple-100 bg-purple-50 text-purple-700"],
                        ["Total amount", inr(total), "All sales", "border-green-100 bg-green-50 text-green-700"],
                    ].map(([label, value, help, tone]) => (
                        <div key={label} className={`rounded-xl border px-4 py-3 ${tone || "border-gray-100 bg-gray-50 text-[#1A1F36]"}`}>
                            <p className="mb-0 text-[11px] font-semibold uppercase tracking-wide text-[#62748E]">{label}</p>
                            <p className="mb-0 mt-0.5 text-xl font-bold tabular-nums">{loading ? "–" : value}</p>
                            <p className="mb-0 text-[11px] text-[#94A3B8]">{help}</p>
                        </div>
                    ))}
                </div>

                <div className="relative">
                    <FiSearch size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" />
                    <input autoComplete="off" name="search_query" type="search"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search buyer, phone, download no., city, category..."
                        aria-label="Search download history"
                        className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                    />
                </div>

                {loading ? (
                    <div className="flex justify-center py-12"><Spinner /></div>
                ) : list.length === 0 ? (
                    <p className="mb-0 rounded-xl border border-dashed border-gray-300 py-12 text-center text-sm text-[#62748E]">
                        {exports.length === 0 ? "No data sold yet. Choose “Selling this data” when you download." : "No sale matches your search."}
                    </p>
                ) : (
                    <ul className="mb-0 space-y-2.5">
                        {list.map((item) => {
                            const chips = filterChips(item.filters);

                            return (
                                <li key={item.id} className="rounded-xl border border-gray-200 bg-white p-3.5 transition hover:border-orange-200 hover:shadow-sm">
                                    <div className="flex flex-col gap-3 md:flex-row md:items-start">
                                        {/* Buyer */}
                                        <div className="flex min-w-0 items-start gap-3 md:w-64 md:shrink-0">
                                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-purple-100 text-sm font-bold uppercase text-purple-700">
                                                {(item.buyer_name || "?").trim().charAt(0)}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="mb-0 truncate font-semibold text-[#1A1F36]" title={item.buyer_name}>{item.buyer_name}</p>
                                                {item.buyer_phone && <p className="mb-0 text-xs text-[#62748E]">{item.buyer_phone}</p>}
                                                <p className="mb-0 mt-0.5 font-mono text-[11px] text-[#94A3B8]">{item.export_no}</p>
                                            </div>
                                        </div>

                                        {/* What was sold */}
                                        <div className="min-w-0 flex-1">
                                            <div className="flex flex-wrap gap-1.5">
                                                {chips.length > 0
                                                    ? chips.map((chip) => (
                                                        <span key={chip} className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#283A86]">{chip}</span>
                                                    ))
                                                    : <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-[#62748E]">All leads</span>}
                                            </div>
                                            {item.note && <p className="mb-0 mt-1.5 text-xs italic text-[#62748E]">“{item.note}”</p>}
                                            <p className="mb-0 mt-1.5 text-[11px] text-[#94A3B8]">
                                                {formatDate(item.created_at)}
                                                {item.exported_by && <> · by {item.exported_by}</>}
                                                {item.format && <> · {String(item.format).toUpperCase()}</>}
                                            </p>
                                        </div>

                                        {/* Numbers + action */}
                                        <div className="flex items-center justify-between gap-4 border-t border-gray-100 pt-3 md:justify-end md:border-0 md:pt-0">
                                            <div className="text-right">
                                                <p className="mb-0 flex justify-end gap-1.5 text-xs">
                                                    <span className="rounded-md bg-blue-50 px-2 py-0.5 font-semibold tabular-nums text-blue-700" title="All enquiries sold in this sale">{item.total_leads ?? item.lead_count} total</span>
                                                    <span className="rounded-md bg-purple-50 px-2 py-0.5 font-semibold tabular-nums text-purple-700" title="Different mobile numbers">{item.unique_leads ?? item.lead_count} unique</span>
                                                </p>
                                                <p className="mb-0 text-sm font-semibold tabular-nums text-[#16A34A]">{item.amount !== null && item.amount !== undefined ? inr(item.amount) : <span className="font-normal text-[#94A3B8]">No amount</span>}</p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => downloadAgain(item)}
                                                disabled={downloadingId === item.id}
                                                title="Download the same leads again"
                                                aria-label={`Download ${item.export_no} again`}
                                                className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 px-3 text-xs font-semibold text-[#001737] hover:border-[#E87722] hover:text-[#E87722] disabled:opacity-50"
                                            >
                                                {downloadingId === item.id ? <Spinner size="sm" /> : <FiDownload size={13} />} Download again
                                            </button>
                                            {canDelete && (confirmId === item.id ? (
                                                <span className="flex items-center gap-1.5 whitespace-nowrap text-xs">
                                                    <span className="font-semibold text-red-600">Delete?</span>
                                                    <button
                                                        type="button"
                                                        onClick={() => removeSale(item)}
                                                        disabled={deletingId === item.id}
                                                        className="flex h-9 items-center gap-1 rounded-lg bg-red-600 px-3 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                                                    >
                                                        {deletingId === item.id ? <Spinner size="sm" color="white" /> : "Yes"}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => setConfirmId(null)}
                                                        disabled={deletingId === item.id}
                                                        className="h-9 rounded-lg border border-gray-300 px-3 font-semibold text-[#1A1F36] hover:bg-gray-50"
                                                    >
                                                        No
                                                    </button>
                                                </span>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() => setConfirmId(item.id)}
                                                    title="Delete this sale record (leads are kept)"
                                                    aria-label={`Delete sale ${item.export_no}`}
                                                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-gray-300 text-red-600 hover:border-red-300 hover:bg-red-50"
                                                >
                                                    <FiTrash2 size={14} />
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </Tmodal>
    );
}
