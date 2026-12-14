"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Spinner } from "@heroui/react";
import { FiCheck, FiClock, FiEye, FiMail, FiPhone, FiSearch, FiX } from "react-icons/fi";
import { FaCrown } from "react-icons/fa";
import { AgentAvatar } from "../../Home/Main/HomeSections/AgentStars";
import PageTitle from "../../Breadcrumb/PageTitle";
import Tmodal from "../../Tmodal/Tmodal";
import { showToast } from "../../../store/toast";
import { useAdminPermission } from "../../../utils/adminPermissions";
import { refreshApprovalCounts } from "../../../utils/approvalCounts";
import { approveFeaturedRequest, getFeaturedRequests, rejectFeaturedRequest } from "../../../utils/adminFetchApi";

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100 disabled:bg-gray-50";
const labelClass = "block text-sm font-medium text-[#283A86]";

const TABS = [
    ["pending", "Pending"],
    ["approved", "Approved"],
    ["rejected", "Rejected"],
    ["withdrawn", "Withdrawn"],
    ["all", "All"],
];

const STATUS = {
    pending: { label: "Pending", className: "bg-orange-100 text-[#c25e12]" },
    approved: { label: "Approved", className: "bg-green-100 text-green-700" },
    rejected: { label: "Rejected", className: "bg-red-100 text-red-700" },
    withdrawn: { label: "Withdrawn", className: "bg-gray-100 text-gray-500" },
};

const ACTION_HELP = {
    new: "A new featured booking will be created.",
    update_pending: "Admin already booked a slot (payment pending): its dates / amount will be updated.",
    renew: "Already featured: the booking will be renewed. Payment must be received.",
};

const inr = (value) =>
    Number(value || 0).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

const formatDate = (value) =>
    value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

const addDays = (value, days) => {
    const date = new Date(`${value}T00:00:00`);
    date.setDate(date.getDate() + days);
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

function DetailSection({ title, children }) {
    return (
        <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#62748E]">{title}</p>
            {children}
        </div>
    );
}

function DetailRow({ label, value }) {
    return (
        <div className="flex gap-3 py-0.5">
            <span className="w-32 shrink-0 text-[#62748E]">{label}</span>
            <span className="min-w-0 break-words font-medium text-[#1A1F36]">{value || "-"}</span>
        </div>
    );
}

/**
 * Admin: sellers / brokers asking to be shown on the home
 * "Top Rated Sellers & Brokers Near You" section.
 */
export default function RequestList() {
    const can = useAdminPermission();
    const canApprove = can("featured_agents.create|featured_agents.edit");
    const canReject = can("featured_agents.edit");

    const [tab, setTab] = useState("pending");
    const [requests, setRequests] = useState([]);
    const [counts, setCounts] = useState({});
    const [methods, setMethods] = useState({});
    const [loading, setLoading] = useState(true);

    const [saving, setSaving] = useState(false);
    const [modalError, setModalError] = useState("");
    const [approveFor, setApproveFor] = useState(null);
    const [form, setForm] = useState(null);
    const [rejectFor, setRejectFor] = useState(null);
    const [rejectNote, setRejectNote] = useState("");
    const [viewFor, setViewFor] = useState(null);
    const [search, setSearch] = useState("");

    const load = useCallback(async (status) => {
        setLoading(true);
        try {
            const res = await getFeaturedRequests(status);
            setRequests(res.data.requests || []);
            setCounts(res.data.status_counts || {});
            setMethods(res.data.payment_methods || {});
        } catch (error) {
            showToast(error.message, "error");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load(tab);
    }, [tab, load]);

    const openApprove = (r) => {
        // Renewal cannot start inside the paid period
        const starts = r.action === "renew" && r.booking?.ends_at && r.starts_at <= r.booking.ends_at ? addDays(r.booking.ends_at, 1) : r.starts_at;

        setModalError("");
        setApproveFor(r);
        setForm({
            starts_at: starts,
            ends_at: addDays(starts, r.days - 1),
            amount: r.amount,
            sort_order: "",
            admin_note: "",
            payment_received: r.action === "renew",
            payment_method: "upi",
            payment_reference: "",
            paid_at: "",
        });
    };

    const run = async (action, onDone) => {
        setSaving(true);
        setModalError("");
        try {
            const res = await action();
            showToast(res.message);
            onDone();
            refreshApprovalCounts();
            load(tab);
        } catch (error) {
            setModalError(error.message);
        } finally {
            setSaving(false);
        }
    };

    const handleApprove = () => {
        const isFree = form.payment_received && form.payment_method === "free";

        run(
            () =>
                approveFeaturedRequest(approveFor.id, {
                    starts_at: form.starts_at,
                    ends_at: form.ends_at,
                    amount: isFree ? 0 : Number(form.amount || 0),
                    sort_order: form.sort_order === "" ? undefined : Number(form.sort_order),
                    admin_note: form.admin_note || undefined,
                    payment_received: form.payment_received,
                    ...(form.payment_received
                        ? { payment_method: form.payment_method, payment_reference: form.payment_reference, paid_at: form.paid_at || undefined }
                        : {}),
                }),
            () => setApproveFor(null)
        );
    };

    const handleReject = () => {
        if (!rejectNote.trim()) {
            setModalError("Please write the reason (the seller / broker will see it).");
            return;
        }

        run(() => rejectFeaturedRequest(rejectFor.id, { admin_note: rejectNote }), () => setRejectFor(null));
    };

    const footer = (onClose, onConfirm, text, danger = false) => (
        <div className="flex gap-3">
            <button type="button" onClick={onClose} disabled={saving} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700">
                Close
            </button>
            <button
                type="button"
                onClick={onConfirm}
                disabled={saving}
                className={`flex items-center gap-2 rounded-lg px-4 py-2 text-white disabled:opacity-70 ${danger ? "bg-red-600" : "bg-[rgb(232,119,34)]"}`}
            >
                {saving && <Spinner size="sm" color="white" />}
                {text}
            </button>
        </div>
    );

    const q = search.trim().toLowerCase();
    const shown = q
        ? requests.filter((r) =>
              [r.agent_name, r.request_no, r.user?.phone, r.agent_phone, r.user?.email, r.note]
                  .filter(Boolean)
                  .some((v) => String(v).toLowerCase().includes(q))
          )
        : requests;

    const openReject = (r) => {
        setModalError("");
        setRejectNote("");
        setRejectFor(r);
    };

    return (
        <div>
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "Featured Requests", active: true },
                ]}
                title="Featured Requests"
            />

            <p className="mt-1 mb-0 text-sm text-[#62748E]">
                Sellers / brokers asking to be shown on the home “Top Rated Sellers & Brokers Near You” section.
                Approve to book the slot (live once the payment is marked paid), or reject with a reason.
            </p>

            {/* Status tabs */}
            <div className="mt-4 flex flex-wrap gap-2">
                {TABS.map(([value, label]) => {
                    const active = tab === value;
                    const count = value === "all" ? Object.values(counts).reduce((a, b) => a + Number(b), 0) : Number(counts[value] || 0);

                    return (
                        <button
                            key={value}
                            type="button"
                            onClick={() => {
                                setTab(value);
                                setSearch("");
                            }}
                            className={`flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition
                                ${active
                                    ? "bg-[#E87722] text-white shadow-sm"
                                    : "border border-gray-200 bg-white text-[#1A1F36] hover:border-[#E87722] hover:text-[#E87722]"
                                }`}
                        >
                            {label}
                            <span className={`min-w-[22px] rounded-full px-1.5 text-center text-xs ${active ? "bg-white/25 text-white" : "bg-gray-100 text-[#62748E]"}`}>
                                {count}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Search */}
            <div className="relative mt-3 mb-3 w-full sm:max-w-sm">
                <FiSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                    autoComplete="off"
                    name="search_query"
                    type="search"
                    placeholder="Search by name, phone, email, request no..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                />
            </div>

            {loading ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {[1, 2, 3].map((key) => (
                        <div key={key} className="animate-pulse space-y-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
                            <div className="flex items-center gap-3">
                                <div className="h-12 w-12 rounded-full bg-gray-200" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-4 w-2/3 rounded bg-gray-200" />
                                    <div className="h-3 w-1/2 rounded bg-gray-100" />
                                </div>
                            </div>
                            <div className="h-16 rounded-lg bg-gray-100" />
                            <div className="h-9 rounded bg-gray-100" />
                        </div>
                    ))}
                </div>
            ) : shown.length > 0 ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {shown.map((r) => {
                        const isPending = r.status === "pending";

                        return (
                            <div key={r.id} className="flex flex-col rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md">
                                {/* Header: seller / broker + status */}
                                <div className="flex items-start gap-2.5 border-b border-gray-100 px-3 py-2.5">
                                    <AgentAvatar agent={{ name: r.agent_name }} className="h-9 w-9 shrink-0 text-xs" />
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-start justify-between gap-2">
                                            <p className="mb-0 truncate text-sm font-bold text-[#1A1F36]" title={r.agent_name}>{r.agent_name}</p>
                                            <span className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${STATUS[r.status]?.className}`}>
                                                {STATUS[r.status]?.label || r.status}
                                            </span>
                                        </div>
                                        {r.agent_type && (
                                            <span className="mt-0.5 inline-block rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#E87722]">{r.agent_type}</span>
                                        )}
                                        {(r.user?.phone || r.agent_phone) && (
                                            <p className="mb-0 mt-1 flex items-center gap-1.5 text-[12px] text-[#62748E]">
                                                <FiPhone size={12} className="shrink-0 text-[#E87722]" /> {r.user?.phone || r.agent_phone}
                                            </p>
                                        )}
                                        {r.user?.email && (
                                            <p className="mb-0 mt-0.5 flex items-center gap-1.5 truncate text-[12px] text-[#62748E]" title={r.user.email}>
                                                <FiMail size={12} className="shrink-0 text-[#E87722]" /> <span className="truncate">{r.user.email}</span>
                                            </p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex flex-1 flex-col px-3 py-2.5">
                                    {/* Period + price */}
                                    <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-50 px-2.5 py-2">
                                        <div>
                                            <p className="mb-0 text-[11px] text-[#62748E]">Asked Period</p>
                                            <p className="mb-0 text-[12px] font-semibold text-[#1A1F36]">
                                                {formatDate(r.starts_at)} – {formatDate(r.ends_at)}
                                            </p>
                                            <p className="mb-0 text-[11px] text-[#62748E]">{r.days} days</p>
                                        </div>
                                        <div className="text-right">
                                            <p className="mb-0 text-[11px] text-[#62748E]">Price</p>
                                            <p className="mb-0 text-[14px] font-extrabold text-[#E87722]">{r.amount > 0 ? inr(r.amount) : "-"}</p>
                                        </div>
                                    </div>

                                    {r.booking && (
                                        <p className="mb-0 mt-2 flex items-center gap-1.5 text-[12px] text-[#283A86]">
                                            <FaCrown size={12} className="shrink-0 text-[#E87722]" />
                                            <span className="truncate">
                                                Featured: {r.booking.order_no} · {r.booking.status} · till {formatDate(r.booking.ends_at)}
                                            </span>
                                        </p>
                                    )}

                                    {r.note && (
                                        <p className="mb-0 mt-1.5 line-clamp-1 rounded-lg bg-orange-50/60 px-2.5 py-1.5 text-[12px] text-[#1A1F36]" title={r.note}>
                                            <span className="font-semibold">Message: </span>
                                            {r.note}
                                        </p>
                                    )}

                                    {!isPending && r.admin_note && (
                                        <p className="mb-0 mt-1.5 line-clamp-1 rounded-lg bg-gray-50 px-2.5 py-1.5 text-[12px] text-[#1A1F36]" title={r.admin_note}>
                                            <span className="font-semibold">Admin note: </span>
                                            {r.admin_note}
                                        </p>
                                    )}

                                    <p className="mb-0 mt-2 flex items-center gap-1.5 text-[12px] text-[#62748E]">
                                        <FiClock size={12} className="shrink-0 text-[#E87722]" />
                                        {isPending || !r.processed_at
                                            ? `${r.request_no} · Sent ${formatDateTime(r.created_at)}`
                                            : `${r.request_no} · ${STATUS[r.status]?.label} ${formatDateTime(r.processed_at)}${r.processed_by ? ` by ${r.processed_by}` : ""}`}
                                    </p>

                                    <div className="mt-auto pt-2.5">
                                        {isPending && (canApprove || canReject) && (
                                            <div className="mb-1.5 grid grid-cols-2 gap-1.5">
                                                {canApprove && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openApprove(r)}
                                                        className={`flex h-8 items-center justify-center gap-1 rounded-lg bg-green-600 text-xs font-semibold text-white transition hover:bg-green-700 ${canReject ? "" : "col-span-2"}`}
                                                    >
                                                        <FiCheck size={14} /> Approve
                                                    </button>
                                                )}
                                                {canReject && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openReject(r)}
                                                        className={`flex h-8 items-center justify-center gap-1 rounded-lg border border-red-600 text-xs font-semibold text-red-600 transition hover:bg-red-50 ${canApprove ? "" : "col-span-2"}`}
                                                    >
                                                        <FiX size={14} /> Reject
                                                    </button>
                                                )}
                                            </div>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => setViewFor(r)}
                                            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#E87722] text-xs font-semibold text-white transition hover:bg-[#d96818]"
                                        >
                                            <FiEye size={15} /> View Detail
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="rounded-xl border border-dashed border-gray-300 bg-white py-14 text-center text-[#62748E]">
                    {q ? "No requests match your search" : `No ${tab === "all" ? "" : `${TABS.find(([v]) => v === tab)?.[1].toLowerCase()} `}featured requests`}
                </div>
            )}

            <div className="h-4" />

            {/* View Detail */}
            <Tmodal
                isOpen={Boolean(viewFor)}
                onClose={() => setViewFor(null)}
                size="2xl"
                title={viewFor ? `Request ${viewFor.request_no}` : "Request Detail"}
                footer={
                    viewFor && (
                        <div className="flex gap-3">
                            <button type="button" onClick={() => setViewFor(null)} className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700">
                                Close
                            </button>
                            {viewFor.status === "pending" && canReject && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const r = viewFor;
                                        setViewFor(null);
                                        setModalError("");
                                        setRejectNote("");
                                        setRejectFor(r);
                                    }}
                                    className="rounded-lg border border-red-200 px-4 py-2 font-semibold text-red-600 hover:bg-red-50"
                                >
                                    Reject
                                </button>
                            )}
                            {viewFor.status === "pending" && canApprove && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const r = viewFor;
                                        setViewFor(null);
                                        openApprove(r);
                                    }}
                                    className="rounded-lg bg-green-600 px-4 py-2 font-semibold text-white hover:bg-green-700"
                                >
                                    Approve
                                </button>
                            )}
                        </div>
                    )
                }
            >
                {viewFor && (
                    <div className="space-y-4 pb-2 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS[viewFor.status]?.className}`}>
                                {STATUS[viewFor.status]?.label || viewFor.status}
                            </span>
                            <span className="text-xs text-[#62748E]">Requested on {formatDateTime(viewFor.created_at)}</span>
                        </div>

                        <DetailSection title="Seller / Broker">
                            <DetailRow label="Name" value={viewFor.agent_name} />
                            <DetailRow label="Type" value={viewFor.agent_type || viewFor.user?.role} />
                            <DetailRow label="Account" value={viewFor.user?.name} />
                            <DetailRow label="Phone" value={viewFor.user?.phone || viewFor.agent_phone} />
                            <DetailRow label="Email" value={viewFor.user?.email} />
                        </DetailSection>

                        <DetailSection title="Requested Period">
                            <DetailRow label="Start" value={formatDate(viewFor.starts_at)} />
                            <DetailRow label="End" value={formatDate(viewFor.ends_at)} />
                            <DetailRow label="Duration" value={`${viewFor.days} days`} />
                            <DetailRow label="Price (quoted)" value={viewFor.amount > 0 ? inr(viewFor.amount) : "-"} />
                        </DetailSection>

                        <DetailSection title="Message from Seller / Broker">
                            <p className="mb-0 whitespace-pre-line text-[#1A1F36]">{viewFor.note || "-"}</p>
                        </DetailSection>

                        <DetailSection title="Current Featured Booking">
                            {viewFor.booking ? (
                                <>
                                    <DetailRow label="Order No" value={viewFor.booking.order_no} />
                                    <DetailRow label="Status" value={viewFor.booking.status} />
                                    <DetailRow label="Period" value={`${formatDate(viewFor.booking.starts_at)} – ${formatDate(viewFor.booking.ends_at)}`} />
                                </>
                            ) : (
                                <p className="mb-0 text-[#62748E]">Not featured yet.</p>
                            )}
                            {viewFor.status === "pending" && <p className="mb-0 mt-2 text-xs text-[#283A86]">On approve: {ACTION_HELP[viewFor.action]}</p>}
                        </DetailSection>

                        {viewFor.status !== "pending" && (
                            <DetailSection title="Admin Action">
                                <DetailRow label="By" value={viewFor.processed_by} />
                                <DetailRow label="On" value={formatDateTime(viewFor.processed_at)} />
                                <DetailRow label="Note" value={viewFor.admin_note} />
                            </DetailSection>
                        )}
                    </div>
                )}
            </Tmodal>

            {/* Approve */}
            <Tmodal
                isOpen={Boolean(approveFor)}
                onClose={() => !saving && setApproveFor(null)}
                size="2xl"
                title="Approve Featured Request"
                footer={form && footer(() => setApproveFor(null), handleApprove, form.payment_received ? "Approve & Feature" : "Approve (Payment Pending)")}
            >
                {approveFor && form && (
                    <div className="space-y-4">
                        <div className="rounded-lg bg-gray-50 p-3 text-sm">
                            <p className="mb-0 font-semibold text-[#1A1F36]">{approveFor.agent_name} <span className="font-normal text-[#62748E]">({approveFor.request_no})</span></p>
                            <p className="mb-0 mt-1 text-xs text-[#283A86]">{ACTION_HELP[approveFor.action]}</p>
                        </div>

                        <div className="grid gap-4 sm:grid-cols-3">
                            <div>
                                <label className={labelClass}>Start Date</label>
                                <input type="date" className={inputClass} value={form.starts_at} onChange={(e) => setForm({ ...form, starts_at: e.target.value })} />
                            </div>
                            <div>
                                <label className={labelClass}>End Date</label>
                                <input type="date" className={inputClass} min={form.starts_at} value={form.ends_at} onChange={(e) => setForm({ ...form, ends_at: e.target.value })} />
                            </div>
                            <div>
                                <label className={labelClass}>Amount (₹)</label>
                                <input
                                    type="number"
                                    min="0"
                                    className={inputClass}
                                    disabled={form.payment_received && form.payment_method === "free"}
                                    value={form.payment_received && form.payment_method === "free" ? 0 : form.amount}
                                    onChange={(e) => setForm({ ...form, amount: e.target.value })}
                                />
                            </div>
                            <div>
                                <label className={labelClass}>Display Order</label>
                                <input type="number" min="0" placeholder="0 = first" className={inputClass} value={form.sort_order} onChange={(e) => setForm({ ...form, sort_order: e.target.value })} />
                            </div>
                            <div className="sm:col-span-2">
                                <label className={labelClass}>Note (seller / broker sees it)</label>
                                <input type="text" maxLength={1000} className={inputClass} value={form.admin_note} onChange={(e) => setForm({ ...form, admin_note: e.target.value })} />
                            </div>
                        </div>

                        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-[#1A1F36]">
                            <input
                                type="checkbox"
                                className="h-4 w-4 accent-[#E87722]"
                                checked={form.payment_received}
                                disabled={approveFor.action === "renew"}
                                onChange={(e) => setForm({ ...form, payment_received: e.target.checked })}
                            />
                            Payment received
                            {!form.payment_received && <span className="text-xs font-normal text-[#62748E]">(slot is saved as Payment Pending; mark it paid later on Featured Sellers)</span>}
                        </label>

                        {form.payment_received && (
                            <div className="grid gap-4 sm:grid-cols-3">
                                <div>
                                    <label className={labelClass}>Method</label>
                                    <select className={inputClass} value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
                                        {Object.entries(methods).map(([value, label]) => (
                                            <option key={value} value={value}>{label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>Reference / UTR</label>
                                    <input type="text" className={inputClass} value={form.payment_reference} onChange={(e) => setForm({ ...form, payment_reference: e.target.value })} />
                                </div>
                                <div>
                                    <label className={labelClass}>Paid On</label>
                                    <input type="date" className={inputClass} value={form.paid_at} onChange={(e) => setForm({ ...form, paid_at: e.target.value })} />
                                </div>
                            </div>
                        )}

                        {modalError && <p className="mb-0 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{modalError}</p>}
                    </div>
                )}
            </Tmodal>

            {/* Reject */}
            <Tmodal
                isOpen={Boolean(rejectFor)}
                onClose={() => !saving && setRejectFor(null)}
                title="Reject Featured Request"
                footer={footer(() => setRejectFor(null), handleReject, "Reject", true)}
            >
                {rejectFor && (
                    <div className="space-y-3">
                        <p className="mb-0 text-sm text-[#62748E]">
                            Reject <b>{rejectFor.agent_name}</b>'s request {rejectFor.request_no}? They will get a notification with your reason.
                        </p>
                        <div>
                            <label className={labelClass}>Reason</label>
                            <textarea rows={3} maxLength={1000} className={inputClass} value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />
                        </div>
                        {modalError && <p className="mb-0 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{modalError}</p>}
                    </div>
                )}
            </Tmodal>
        </div>
    );
}
