"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Spinner } from "@heroui/react";
import { FiCheck, FiClock, FiEdit2, FiMapPin, FiPause, FiPlay, FiPlus, FiRefreshCw, FiSearch, FiTrash2, FiX } from "react-icons/fi";
import { FaCalendarAlt, FaClock, FaCrown, FaExclamationTriangle, FaHome, FaRupeeSign, FaStar } from "react-icons/fa";
import PageTitle from "../../Breadcrumb/PageTitle";
import Tmodal from "../../Tmodal/Tmodal";
import { AgentAvatar } from "../../Home/Main/HomeSections/AgentStars";
import { showToast } from "../../../store/toast";
import { useAdminPermission } from "../../../utils/adminPermissions";
import {
    addFeaturedAgent,
    cancelFeaturedAgent,
    deleteFeaturedAgent,
    getFeaturedAgentOptions,
    getFeaturedAgents,
    markFeaturedAgentPaid,
    renewFeaturedAgent,
    saveFeaturedAgentSettings,
    toggleFeaturedAgent,
    updateFeaturedAgent,
} from "../../../utils/adminFetchApi";

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100 disabled:bg-gray-50 disabled:text-gray-500";
const labelClass = "block text-sm font-medium text-[#283A86]";

const STATUS = {
    live: { label: "Live", className: "bg-green-100 text-green-700" },
    scheduled: { label: "Scheduled", className: "bg-blue-100 text-blue-700" },
    pending: { label: "Payment Pending", className: "bg-orange-100 text-[#c25e12]" },
    paused: { label: "Paused", className: "bg-gray-200 text-gray-700" },
    expired: { label: "Expired", className: "bg-red-100 text-red-700" },
    cancelled: { label: "Cancelled", className: "bg-gray-100 text-gray-500" },
};

const TABS = [
    ["", "All"],
    ["live", "Live"],
    ["scheduled", "Scheduled"],
    ["pending", "Payment Pending"],
    ["paused", "Paused"],
    ["expired", "Expired"],
    ["cancelled", "Cancelled"],
];

const DURATIONS = [
    [30, "1 Month"],
    [90, "3 Months"],
    [180, "6 Months"],
    [365, "1 Year"],
];

const MODE_HELP = {
    auto: "Website picks the top rated sellers / brokers by itself. Featured slots are ignored.",
    featured_first: "Paid featured sellers / brokers come first with a “Featured” tag, then other top rated ones fill the rest.",
    featured_only: "Only paid featured sellers / brokers are shown. No live slot = section is hidden.",
};

const inr = (value) =>
    Number(value || 0).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

// Payment date + time, e.g. 10 Dec 2026, 11:36 am
const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

const formatDate = (value) =>
    value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";

// Local date (not UTC) as YYYY-MM-DD
const toInputDate = (date) => {
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};
const today = () => toInputDate(new Date());
const addDays = (value, days) => {
    const date = new Date(`${value}T00:00:00`);
    date.setDate(date.getDate() + days);
    return toInputDate(date);
};
const daysBetween = (from, to) =>
    from && to ? Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86400000) + 1 : 0;

// Default charge: price per 30 days x length of the slot
const suggestedAmount = (pricePerMonth, days) => (pricePerMonth > 0 && days > 0 ? Math.round((pricePerMonth * days) / 30) : 0);

const emptyPayment = { payment_method: "cash", payment_reference: "", paid_at: "" };

function StatCard({ icon: Icon, label, value, sub, tone = "orange" }) {
    const tones = {
        orange: "bg-orange-50 text-[#E87722]",
        green: "bg-green-50 text-green-600",
        navy: "bg-[#EEF2FB] text-[#283A86]",
        amber: "bg-amber-50 text-amber-600",
    };

    return (
        <div className="flex items-center gap-3 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
            <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
                <Icon size={18} />
            </span>
            <div className="min-w-0">
                <p className="mb-0 text-xs text-[#62748E]">{label}</p>
                <p className="mb-0 truncate text-[20px] font-extrabold leading-tight text-[#1A1F36]">{value}</p>
                {sub && <p className="mb-0 text-[11px] text-[#62748E]">{sub}</p>}
            </div>
        </div>
    );
}

export default function Listing() {
    const can = useAdminPermission();
    const canCreate = can("featured_agents.create");
    const canEdit = can("featured_agents.edit");
    const canDelete = can("featured_agents.delete");

    const [slots, setSlots] = useState([]);
    const [statusCounts, setStatusCounts] = useState({});
    const [summary, setSummary] = useState(null);
    const [methods, setMethods] = useState({});
    const [modes, setModes] = useState({});
    const [loading, setLoading] = useState(true);
    const [tab, setTab] = useState("");
    const [search, setSearch] = useState("");

    // Home section settings
    const [settings, setSettings] = useState({ mode: "auto", price_per_month: 0 });
    const [settingsForm, setSettingsForm] = useState({ mode: "auto", price_per_month: "" });
    const [savingSettings, setSavingSettings] = useState(false);

    // Modals
    const [saving, setSaving] = useState(false);
    const [modalError, setModalError] = useState("");
    const [addOpen, setAddOpen] = useState(false);
    const [agents, setAgents] = useState([]);
    const [agentsLoading, setAgentsLoading] = useState(false);
    const [agentSearch, setAgentSearch] = useState("");
    const [form, setForm] = useState(null);
    const [editSlot, setEditSlot] = useState(null);
    const [payFor, setPayFor] = useState(null);
    const [payment, setPayment] = useState(emptyPayment);
    const [cancelFor, setCancelFor] = useState(null);
    const [cancelNote, setCancelNote] = useState("");
    const [deleteFor, setDeleteFor] = useState(null);
    const [togglingId, setTogglingId] = useState(null);
    // Payment history of one seller / broker (all their featured bookings, expired too)
    const [historyAgent, setHistoryAgent] = useState(null);
    const [renewFor, setRenewFor] = useState(null);

    const applySettings = (data) => {
        const next = data.settings || { mode: "auto", price_per_month: 0 };
        setSettings(next);
        setSettingsForm({ mode: next.mode, price_per_month: next.price_per_month ? String(next.price_per_month) : "" });
        setModes(data.modes || {});
        setMethods(data.payment_methods || {});
    };

    const load = useCallback(async () => {
        setLoading(true);

        try {
            const res = await getFeaturedAgents();
            setSlots(res.data.slots || []);
            setStatusCounts(res.data.status_counts || {});
            setSummary(res.data.summary || null);
            applySettings(res.data);
        } catch (error) {
            showToast(error?.message || "Failed to load featured sellers & brokers.", "error");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const term = search.trim().toLowerCase();
    const visibleSlots = useMemo(
        () =>
            slots.filter(
                (slot) =>
                    (!tab || slot.status === tab) &&
                    (!term ||
                        [slot.order_no, slot.agent?.name, slot.agent?.phone, slot.agent?.email, slot.payment_reference, ...(slot.agent?.cities || [])]
                            .some((value) => String(value || "").toLowerCase().includes(term)))
            ),
        [slots, tab, term]
    );

    const methodLabel = (value) => methods[value] || value || "-";

    // Every booking of a seller / broker, newest first
    const bookingsOf = (agentKey) =>
        slots
            .filter((item) => item.agent?.key === agentKey)
            .sort((a, b) => String(b.starts_at || b.created_at).localeCompare(String(a.starts_at || a.created_at)) || b.id - a.id);

    const historyList = historyAgent ? bookingsOf(historyAgent.key) : [];
    // Every payment of every booking (first + renewals), newest first
    const historyPayments = historyList
        .flatMap((item) => (item.payments || []).map((pay) => ({ ...pay, order_no: item.order_no, bookingStatus: item.status })))
        .sort((a, b) => String(b.paid_at || "").localeCompare(String(a.paid_at || "")) || b.id - a.id);
    // Bookings with no payment: pending / cancelled
    const historyOpenItems = historyList.filter((item) => item.payment_status !== "paid");
    const historyRenewable = historyList.find((item) => item.payment_status === "paid");
    const historyTotals = {
        paid: historyPayments.reduce((sum, pay) => sum + (Number(pay.amount) || 0), 0),
        pending: historyOpenItems.filter((item) => item.payment_status === "pending").reduce((sum, item) => sum + (Number(item.amount) || 0), 0),
        days: historyPayments.reduce((sum, pay) => sum + (Number(pay.days) || 0), 0),
        renewals: historyPayments.filter((pay) => pay.kind === "renewal").length,
    };

    const errorBox = modalError && (
        <p role="alert" className="mb-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{modalError}</p>
    );

    const modalFooter = (onClose, onConfirm, confirmText, danger = false) => (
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
                {confirmText}
            </button>
        </div>
    );

    // Runs a save action with the shared modal state
    const run = async (action, onDone) => {
        setSaving(true);
        setModalError("");

        try {
            const res = await action();
            showToast(res.message);
            onDone?.();
            load();
        } catch (error) {
            setModalError(error?.message || "Something went wrong.");
        } finally {
            setSaving(false);
        }
    };

    /* ---------- Settings ---------- */
    const settingsChanged =
        settingsForm.mode !== settings.mode || Number(settingsForm.price_per_month || 0) !== Number(settings.price_per_month || 0);

    const handleSaveSettings = async () => {
        setSavingSettings(true);

        try {
            const res = await saveFeaturedAgentSettings({
                mode: settingsForm.mode,
                price_per_month: Number(settingsForm.price_per_month || 0),
            });
            applySettings(res.data);
            showToast(res.message);
        } catch (error) {
            showToast(error?.message || "Failed to save settings.", "error");
        } finally {
            setSavingSettings(false);
        }
    };

    /* ---------- Add ---------- */
    const openAdd = async () => {
        const start = today();
        const end = addDays(start, 29);

        setForm({
            agent_key: "",
            starts_at: start,
            ends_at: end,
            amount: String(suggestedAmount(settings.price_per_month, 30) || ""),
            amountTouched: false,
            sort_order: "",
            admin_note: "",
            payment_received: true,
            ...emptyPayment,
            paid_at: start,
        });
        setAgentSearch("");
        setModalError("");
        setAddOpen(true);
        setAgentsLoading(true);

        try {
            const res = await getFeaturedAgentOptions();
            setAgents(res.data.agents || []);
        } catch (error) {
            setModalError(error?.message || "Failed to load sellers and brokers.");
        } finally {
            setAgentsLoading(false);
        }
    };

    // Dates changed -> suggested charge follows (until admin types an amount)
    const setFormDates = (patch) =>
        setForm((prev) => {
            const next = { ...prev, ...patch };
            if (!next.amountTouched) {
                const amount = suggestedAmount(settings.price_per_month, daysBetween(next.starts_at, next.ends_at));
                next.amount = amount ? String(amount) : prev.amount;
            }
            return next;
        });

    const filteredAgents = agents.filter((agent) => {
        const q = agentSearch.trim().toLowerCase();
        return !q || [agent.name, agent.phone, agent.type, ...(agent.cities || [])].some((value) => String(value || "").toLowerCase().includes(q));
    });

    const selectedAgent = form ? agents.find((agent) => agent.key === form.agent_key) : null;

    // Seller / broker with a booking (anything but cancelled) -> already added; an expired one
    // is extended with Renew on its card, so its payments stay in one history.
    const runningBooking = useMemo(() => {
        const map = {};
        slots.forEach((slot) => {
            if (slot.status !== "cancelled" && slot.agent?.key && !map[slot.agent.key]) map[slot.agent.key] = slot;
        });
        return map;
    }, [slots]);

    const handleAdd = () => {
        if (!form.agent_key) {
            setModalError("Please select a seller / broker.");
            return;
        }

        const isFree = form.payment_received && form.payment_method === "free";

        run(
            () =>
                addFeaturedAgent({
                    agent_key: form.agent_key,
                    starts_at: form.starts_at,
                    ends_at: form.ends_at,
                    amount: isFree ? 0 : Number(form.amount || 0),
                    sort_order: form.sort_order === "" ? undefined : Number(form.sort_order),
                    admin_note: form.admin_note,
                    payment_received: form.payment_received,
                    ...(form.payment_received
                        ? { payment_method: form.payment_method, payment_reference: form.payment_reference, paid_at: form.paid_at || undefined }
                        : {}),
                }),
            () => setAddOpen(false)
        );
    };

    /* ---------- Edit ---------- */
    const openEdit = (slot) => {
        setEditSlot({
            ...slot,
            form: {
                starts_at: slot.starts_at,
                ends_at: slot.ends_at,
                sort_order: String(slot.sort_order ?? 0),
                amount: String(slot.amount ?? ""),
                admin_note: slot.admin_note || "",
            },
        });
        setModalError("");
    };

    const setEditForm = (patch) => setEditSlot((prev) => ({ ...prev, form: { ...prev.form, ...patch } }));

    const handleEdit = () =>
        run(
            () =>
                updateFeaturedAgent(editSlot.id, {
                    starts_at: editSlot.form.starts_at,
                    ends_at: editSlot.form.ends_at,
                    sort_order: Number(editSlot.form.sort_order || 0),
                    admin_note: editSlot.form.admin_note,
                    ...(editSlot.payment_status === "pending" ? { amount: Number(editSlot.form.amount || 0) } : {}),
                }),
            () => setEditSlot(null)
        );

    /* ---------- Renew (same booking, next paid period) ---------- */
    const openRenew = (slot) => {
        // Starts the day after the current period (or today if that is already over)
        const afterEnd = slot.ends_at ? addDays(slot.ends_at, 1) : today();
        const start = afterEnd > today() ? afterEnd : today();
        const length = Math.max(Number(slot.days) || 30, 1);

        setRenewFor({
            ...slot,
            form: {
                starts_at: start,
                ends_at: addDays(start, length - 1),
                amount: String(suggestedAmount(settings.price_per_month, length) || slot.amount || ""),
                amountTouched: false,
                admin_note: "",
                ...emptyPayment,
                paid_at: today(),
            },
        });
        setModalError("");
    };

    const setRenewForm = (patch) => setRenewFor((prev) => ({ ...prev, form: { ...prev.form, ...patch } }));

    // Dates changed -> suggested charge follows (until admin types an amount)
    const setRenewDates = (patch) =>
        setRenewFor((prev) => {
            const form = { ...prev.form, ...patch };
            if (!form.amountTouched) {
                const amount = suggestedAmount(settings.price_per_month, daysBetween(form.starts_at, form.ends_at));
                if (amount) form.amount = String(amount);
            }
            return { ...prev, form };
        });

    const handleRenew = () =>
        run(
            () =>
                renewFeaturedAgent(renewFor.id, {
                    starts_at: renewFor.form.starts_at,
                    ends_at: renewFor.form.ends_at,
                    amount: renewFor.form.payment_method === "free" ? 0 : Number(renewFor.form.amount || 0),
                    payment_method: renewFor.form.payment_method,
                    payment_reference: renewFor.form.payment_reference,
                    paid_at: renewFor.form.paid_at || undefined,
                    admin_note: renewFor.form.admin_note,
                }),
            () => setRenewFor(null)
        );

    /* ---------- Mark paid / cancel / delete / pause ---------- */
    const openPay = (slot) => {
        setPayFor(slot);
        setPayment({ ...emptyPayment, paid_at: today() });
        setModalError("");
    };

    const handlePay = () => run(() => markFeaturedAgentPaid(payFor.id, payment), () => setPayFor(null));
    const handleCancel = () => run(() => cancelFeaturedAgent(cancelFor.id, { admin_note: cancelNote }), () => setCancelFor(null));
    const handleDelete = () => run(() => deleteFeaturedAgent(deleteFor.id), () => setDeleteFor(null));

    const handleToggle = async (slot) => {
        if (togglingId) return;
        setTogglingId(slot.id);

        try {
            const res = await toggleFeaturedAgent(slot.id);
            showToast(res.message);
            load();
        } catch (error) {
            showToast(error?.message || "Failed to change the slot.", "error");
        } finally {
            setTogglingId(null);
        }
    };

    const paymentFields = (value, onChange, idPrefix) => (
        <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                    <label htmlFor={`${idPrefix}_method`} className={labelClass}>
                        Payment Method<span className="ml-1 text-red-500">*</span>
                    </label>
                    <select
                        id={`${idPrefix}_method`}
                        value={value.payment_method}
                        onChange={(e) => onChange({ payment_method: e.target.value })}
                        className={inputClass}
                    >
                        {Object.entries(methods).map(([key, label]) => (
                            <option key={key} value={key}>{label}</option>
                        ))}
                    </select>
                </div>
                <div>
                    <label htmlFor={`${idPrefix}_paid_at`} className={labelClass}>Payment Date</label>
                    <input
                        id={`${idPrefix}_paid_at`}
                        type="date"
                        max={today()}
                        value={value.paid_at}
                        onChange={(e) => onChange({ paid_at: e.target.value })}
                        className={inputClass}
                    />
                </div>
            </div>
            {value.payment_method !== "free" && (
                <div>
                    <label htmlFor={`${idPrefix}_reference`} className={labelClass}>Receipt / UPI / Cheque No.</label>
                    <input
                        id={`${idPrefix}_reference`}
                        value={value.payment_reference}
                        onChange={(e) => onChange({ payment_reference: e.target.value })}
                        maxLength={255}
                        placeholder="e.g. RCPT-1023"
                        className={inputClass}
                    />
                </div>
            )}
        </>
    );

    const dateFields = (value, onChange, idPrefix) => {
        const days = daysBetween(value.starts_at, value.ends_at);

        return (
            <div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                        <label htmlFor={`${idPrefix}_start`} className={labelClass}>
                            Show From<span className="ml-1 text-red-500">*</span>
                        </label>
                        <input
                            id={`${idPrefix}_start`}
                            type="date"
                            value={value.starts_at}
                            onChange={(e) => {
                                const starts = e.target.value;
                                // keep the same length when the start moves
                                onChange({ starts_at: starts, ends_at: starts && days > 0 ? addDays(starts, days - 1) : value.ends_at });
                            }}
                            className={inputClass}
                        />
                    </div>
                    <div>
                        <label htmlFor={`${idPrefix}_end`} className={labelClass}>
                            Show Till<span className="ml-1 text-red-500">*</span>
                        </label>
                        <input
                            id={`${idPrefix}_end`}
                            type="date"
                            min={value.starts_at || undefined}
                            value={value.ends_at}
                            onChange={(e) => onChange({ ends_at: e.target.value })}
                            className={inputClass}
                        />
                    </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {DURATIONS.map(([length, label]) => {
                        const active = days === length;
                        return (
                            <button
                                key={length}
                                type="button"
                                onClick={() => value.starts_at && onChange({ ends_at: addDays(value.starts_at, length - 1) })}
                                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${active
                                    ? "bg-[#E87722] text-white"
                                    : "border border-gray-200 bg-white text-[#62748E] hover:border-[#E87722] hover:text-[#E87722]"}`}
                            >
                                {label}
                            </button>
                        );
                    })}
                    {days > 0 && <span className="ml-1 text-xs text-[#62748E]">{days} {days === 1 ? "day" : "days"}</span>}
                </div>
            </div>
        );
    };

    return (
        <div className="pb-5">
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "Featured Sellers & Brokers", active: true },
                ]}
                title="Featured Sellers & Brokers"
            />
            <p className="mb-0 mt-1 text-sm text-[#62748E]">
                Choose which sellers / brokers appear in the home page section <b>“Top Rated Sellers &amp; Brokers Near You”</b>, and
                record the charge for each slot. A slot shows only after its payment is marked as paid.
            </p>

            {/* Revenue + live cards */}
            {summary && (
                <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <StatCard icon={FaCrown} tone="navy" label="Live Now" value={summary.live_count} sub="Featured on the website today" />
                    <StatCard icon={FaRupeeSign} tone="green" label="Total Collected" value={inr(summary.total_collected)} sub="All paid slots" />
                    <StatCard icon={FaCalendarAlt} tone="orange" label="This Month" value={inr(summary.this_month)} sub={`Last month ${inr(summary.last_month)}`} />
                    <StatCard
                        icon={FaClock}
                        tone="amber"
                        label="Payment Pending"
                        value={inr(summary.pending_amount)}
                        sub={`${summary.pending_count} ${summary.pending_count === 1 ? "slot" : "slots"} not shown yet`}
                    />
                </div>
            )}

            {/* Home section settings */}
            {!loading && (
                <div className="mt-4 rounded-xl border border-gray-100 bg-white p-4 shadow-sm">
                    <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                        <h3 className="mb-0 text-base font-bold text-[#1A1F36]">Home Section Settings</h3>
                        {settings.mode === "auto" && summary?.live_count > 0 && (
                            <p className="mb-0 flex items-center gap-1.5 text-xs font-semibold text-amber-700">
                                <FaExclamationTriangle /> Live slots are not shown while the mode is Automatic.
                            </p>
                        )}
                    </div>

                    <div role="radiogroup" aria-label="Who is shown" className="mt-3 grid grid-cols-1 gap-2 lg:grid-cols-3">
                        {Object.entries(modes).map(([key, label]) => {
                            const active = settingsForm.mode === key;
                            return (
                                <label
                                    key={key}
                                    className={`flex cursor-pointer gap-3 rounded-lg border p-3 transition ${active ? "border-[#E87722] bg-orange-50" : "border-gray-200 hover:border-orange-200"} ${!canEdit ? "cursor-default opacity-80" : ""}`}
                                >
                                    <input
                                        type="radio"
                                        name="featured_mode"
                                        value={key}
                                        checked={active}
                                        disabled={!canEdit}
                                        onChange={() => setSettingsForm((prev) => ({ ...prev, mode: key }))}
                                        className="mt-1 accent-[#E87722]"
                                    />
                                    <span>
                                        <span className="block text-sm font-semibold text-[#1A1F36]">{label}</span>
                                        <span className="block text-xs text-[#62748E]">{MODE_HELP[key]}</span>
                                    </span>
                                </label>
                            );
                        })}
                    </div>

                    <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
                        <div className="sm:w-64">
                            <label htmlFor="price_per_month" className={labelClass}>Default Charge per 30 Days (₹)</label>
                            <input
                                id="price_per_month"
                                type="number"
                                min="0"
                                step="1"
                                value={settingsForm.price_per_month}
                                disabled={!canEdit}
                                onChange={(e) => setSettingsForm((prev) => ({ ...prev, price_per_month: e.target.value }))}
                                placeholder="e.g. 1500"
                                className={inputClass}
                            />
                        </div>
                        <p className="mb-0 flex-1 text-xs text-[#62748E] sm:pb-3">
                            Filled in automatically when you add a slot (by its number of days). You can still change the amount per seller / broker.
                        </p>
                        {canEdit && (
                            <button
                                type="button"
                                onClick={handleSaveSettings}
                                disabled={!settingsChanged || savingSettings}
                                className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#E87722] px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d96818] disabled:opacity-50"
                            >
                                {savingSettings && <Spinner size="sm" color="white" />}
                                Save Settings
                            </button>
                        )}
                    </div>
                </div>
            )}

            {/* Slots */}
            <div className="mt-6 overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
                <div className="flex flex-col gap-3 border-b border-gray-100 px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between">
                    <div>
                        <h3 className="mb-0 text-base font-bold text-[#1A1F36]">Featured Slots</h3>
                        <p className="mb-0 text-xs text-[#62748E]">
                            {loading ? "Loading..." : `${visibleSlots.length} ${visibleSlots.length === 1 ? "slot" : "slots"}`}
                        </p>
                    </div>

                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <div className="relative">
                            <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" size={15} />
                            <input autoComplete="off" name="search_query" type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search name, phone, city, slot no..."
                                className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#E87722] focus:ring-2 focus:ring-orange-100 sm:w-72"
                            />
                        </div>
                        {canCreate && (
                            <button
                                type="button"
                                onClick={openAdd}
                                className="flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-[#E87722] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d96818]"
                            >
                                <FiPlus size={16} /> Add Featured
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap gap-1.5 border-b border-gray-100 bg-gray-50/60 px-4 py-3">
                    {TABS.map(([value, label]) => {
                        const count = value ? statusCounts[value] || 0 : slots.length;
                        return (
                            <button
                                key={value || "all"}
                                type="button"
                                onClick={() => setTab(value)}
                                className={`h-9 rounded-lg px-3.5 text-xs font-semibold transition ${tab === value
                                    ? "bg-[#E87722] text-white shadow-sm"
                                    : "border border-gray-200 bg-white text-[#62748E] hover:border-[#E87722] hover:text-[#E87722]"}`}
                            >
                                {label} <span className="ml-1 opacity-75">({count})</span>
                            </button>
                        );
                    })}
                </div>

                <div className="bg-[#f8f9fc] p-4">
                    {loading ? (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {[1, 2, 3].map((key) => (
                                <div key={key} className="h-56 animate-pulse rounded-xl border border-gray-100 bg-white" />
                            ))}
                        </div>
                    ) : visibleSlots.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-gray-300 bg-white py-14 text-center text-sm text-gray-500">
                            {slots.length === 0 ? "No featured seller / broker yet. Click “Add Featured” to choose one." : "No slots in this filter."}
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                            {visibleSlots.map((slot) => {
                                const status = STATUS[slot.status] || { label: slot.status, className: "" };
                                const agent = slot.agent || {};

                                return (
                                    <div
                                        key={slot.id}
                                        className={`flex flex-col overflow-hidden rounded-xl border bg-white shadow-sm transition hover:shadow-md ${slot.status === "pending" ? "border-orange-200" : slot.status === "live" ? "border-green-200" : "border-gray-200"}`}
                                    >
                                        <div className="flex items-center justify-between gap-2 bg-gray-50 px-4 py-2.5">
                                            <div className="min-w-0">
                                                <p className="mb-0 truncate font-mono text-[13px] font-semibold text-[#1A1F36]">{slot.order_no}</p>
                                                <p className="mb-0 text-[11px] text-[#62748E]">Display order #{slot.sort_order}</p>
                                            </div>
                                            <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${status.className}`}>
                                                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                                                {status.label}
                                            </span>
                                        </div>

                                        <div className="flex flex-1 flex-col px-4 py-3">
                                            {/* Seller / broker */}
                                            <div className="flex items-center gap-3">
                                                <AgentAvatar agent={agent} className="h-11 w-11 text-sm" />
                                                <div className="min-w-0 flex-1">
                                                    <p className="mb-0 flex items-center gap-1.5 text-sm font-semibold text-[#1A1F36]">
                                                        <span className="truncate" title={agent.name}>{agent.name}</span>
                                                        {agent.type && (
                                                            <span className="shrink-0 rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#E87722]">{agent.type}</span>
                                                        )}
                                                    </p>
                                                    <p className="mb-0 truncate text-xs text-[#62748E]">
                                                        {[agent.phone, agent.email].filter(Boolean).join(" · ") || "-"}
                                                    </p>
                                                    {/* Location: cities of their properties */}
                                                    <p className="mb-0 mt-0.5 flex items-center gap-1 text-xs text-[#62748E]">
                                                        <FiMapPin className="shrink-0 text-[#E87722]" size={12} aria-hidden="true" />
                                                        <span className="truncate" title={(agent.cities || []).join(", ")}>
                                                            {(agent.cities || []).join(", ") || "Location not available"}
                                                        </span>
                                                    </p>
                                                </div>
                                            </div>

                                            {/* Rating · Listings · Charge (labelled boxes) */}
                                            <div className="mt-3 grid grid-cols-3 divide-x divide-gray-100 rounded-lg border border-gray-100 bg-gray-50/70 text-center">
                                                <div className="px-2 py-2">
                                                    <p className="mb-0 flex items-center justify-center gap-1 text-sm font-bold text-[#1A1F36]">
                                                        {agent.rating_count > 0 ? (
                                                            <>
                                                                <FaStar className="text-amber-400" size={12} />
                                                                {Number(agent.rating_avg).toFixed(1)}
                                                            </>
                                                        ) : (
                                                            <span className="text-xs font-medium text-[#94A3B8]">No ratings</span>
                                                        )}
                                                    </p>
                                                    <p className="mb-0 mt-0.5 text-[10px] uppercase tracking-wide text-[#94A3B8]">
                                                        {agent.rating_count > 0 ? `${agent.rating_count} review${agent.rating_count === 1 ? "" : "s"}` : "Rating"}
                                                    </p>
                                                </div>
                                                <div className="px-2 py-2">
                                                    <p className="mb-0 flex items-center justify-center gap-1 text-sm font-bold text-[#1A1F36]">
                                                        <FaHome className="text-[#62748E]" size={12} />
                                                        {agent.properties_count ?? 0}
                                                    </p>
                                                    <p className="mb-0 mt-0.5 text-[10px] uppercase tracking-wide text-[#94A3B8]">Listings</p>
                                                </div>
                                                <div className="px-2 py-2">
                                                    <p className="mb-0 text-sm font-extrabold text-[#E87722]">{inr(slot.amount)}</p>
                                                    <p className="mb-0 mt-0.5 text-[10px] uppercase tracking-wide text-[#94A3B8]">Charge</p>
                                                </div>
                                            </div>

                                            {!agent.on_website && !["cancelled", "expired"].includes(slot.status) && (
                                                <p className="mb-0 mt-3 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-xs text-amber-800">
                                                    <FaExclamationTriangle className="mt-0.5 shrink-0" />
                                                    Not shown on the website: no active property now, or the account is blocked.
                                                </p>
                                            )}

                                            <div className="mt-3 space-y-0.5 text-xs text-[#62748E]">
                                                <p className="mb-0">
                                                    <span className="text-[#94A3B8]">Period: </span>
                                                    <span className="font-medium text-[#1A1F36]">{formatDate(slot.starts_at)} – {formatDate(slot.ends_at)}</span>
                                                    {slot.days ? ` (${slot.days} days)` : ""}
                                                </p>
                                                {slot.payment_status === "paid" && (
                                                    <p className="mb-0">
                                                        <span className="text-[#94A3B8]">Paid: </span>
                                                        {methodLabel(slot.payment_method)}
                                                        {slot.paid_at ? ` · ${formatDateTime(slot.paid_at)}` : ""}
                                                        {slot.renewals > 0 ? ` · Renewed ${slot.renewals}×` : ""}
                                                        {slot.payment_reference ? ` · ${slot.payment_reference}` : ""}
                                                    </p>
                                                )}
                                                {(slot.processed_by || slot.created_by) && (
                                                    <p className="mb-0 truncate"><span className="text-[#94A3B8]">By: </span>{slot.processed_by || slot.created_by}</p>
                                                )}
                                            </div>

                                            {slot.admin_note && (
                                                <p className="mb-0 mt-2 line-clamp-2 rounded-lg bg-gray-50 px-2.5 py-1.5 text-xs italic text-[#62748E]" title={slot.admin_note}>
                                                    {slot.admin_note}
                                                </p>
                                            )}

                                            {/* Actions */}
                                            <div className="mt-auto flex flex-wrap gap-2 pt-3">
                                                {canEdit && slot.payment_status === "pending" && (
                                                    <>
                                                        <button
                                                            type="button"
                                                            onClick={() => openPay(slot)}
                                                            className="flex h-9 flex-1 items-center justify-center gap-1 rounded-lg bg-green-600 px-3 text-xs font-semibold text-white transition hover:bg-green-700"
                                                        >
                                                            <FiCheck size={14} /> Mark Paid
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => { setCancelFor(slot); setCancelNote(""); setModalError(""); }}
                                                            className="flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-red-300 px-3 text-xs font-semibold text-red-600 transition hover:bg-red-50"
                                                        >
                                                            <FiX size={14} /> Cancel
                                                        </button>
                                                    </>
                                                )}
                                                {canEdit && slot.payment_status === "paid" && slot.status !== "expired" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleToggle(slot)}
                                                        disabled={togglingId === slot.id}
                                                        className="flex h-9 flex-1 items-center justify-center gap-1 rounded-lg border border-gray-300 px-3 text-xs font-semibold text-[#1A1F36] transition hover:border-[#E87722] hover:text-[#E87722] disabled:opacity-60"
                                                    >
                                                        {slot.is_active ? <><FiPause size={13} /> Pause</> : <><FiPlay size={13} /> Resume</>}
                                                    </button>
                                                )}
                                                {canEdit && slot.payment_status === "paid" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openRenew(slot)}
                                                        title="Extend with a new paid period (old payment stays in history)"
                                                        className={`flex h-9 items-center justify-center gap-1 rounded-lg px-3 text-xs font-semibold transition ${
                                                            slot.status === "expired"
                                                                ? "flex-1 bg-[#E87722] text-white hover:bg-[#d96818]"
                                                                : "border border-gray-300 text-[#1A1F36] hover:border-[#E87722] hover:text-[#E87722]"
                                                        }`}
                                                    >
                                                        <FiRefreshCw size={13} /> Renew
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => setHistoryAgent(agent)}
                                                    title="All payments of this seller / broker (expired periods and renewals too)"
                                                    className="flex h-9 items-center justify-center gap-1 rounded-lg border border-gray-300 px-3 text-xs font-semibold text-[#1A1F36] transition hover:border-[#E87722] hover:text-[#E87722]"
                                                >
                                                    <FiClock size={13} /> Payment History
                                                    {(slot.payments || []).length > 1 && (
                                                        <span className="rounded-full bg-orange-100 px-1.5 text-[10px] font-bold text-[#E87722]">{slot.payments.length}</span>
                                                    )}
                                                </button>
                                                {canEdit && slot.payment_status !== "cancelled" && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEdit(slot)}
                                                        aria-label={`Edit ${slot.order_no}`}
                                                        className="flex h-9 items-center justify-center gap-1 rounded-lg border border-gray-300 px-3 text-xs font-semibold text-[#1A1F36] transition hover:border-[#E87722] hover:text-[#E87722]"
                                                    >
                                                        <FiEdit2 size={13} /> Edit
                                                    </button>
                                                )}
                                                {canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => { setDeleteFor(slot); setModalError(""); }}
                                                        aria-label={`Delete ${slot.order_no}`}
                                                        className="flex h-9 items-center justify-center rounded-lg border border-red-200 px-3 text-red-600 transition hover:bg-red-50"
                                                    >
                                                        <FiTrash2 size={14} />
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>

            {/* Payment history of one seller / broker: every payment (first + renewals) with date & time */}
            <Tmodal isOpen={Boolean(historyAgent)} onClose={() => setHistoryAgent(null)} size="3xl" title="Payment History">
                {historyAgent && (
                    <div className="space-y-4 pb-2">
                        <div className="flex items-center gap-3 rounded-xl bg-gray-50 p-3">
                            <AgentAvatar agent={historyAgent} className="h-12 w-12 text-sm" />
                            <div className="min-w-0 flex-1">
                                <p className="mb-0 flex items-center gap-1.5 font-semibold text-[#1A1F36]">
                                    <span className="truncate">{historyAgent.name}</span>
                                    {historyAgent.type && <span className="rounded bg-orange-50 px-1.5 py-0.5 text-[10px] font-semibold text-[#E87722]">{historyAgent.type}</span>}
                                </p>
                                <p className="mb-0 text-xs text-[#62748E]">{[historyAgent.phone, historyAgent.email].filter(Boolean).join(" · ") || "-"}</p>
                            </div>
                            {canEdit && historyRenewable && (
                                <button
                                    type="button"
                                    onClick={() => { setHistoryAgent(null); openRenew(historyRenewable); }}
                                    className="flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-[#E87722] px-3 text-xs font-semibold text-white hover:bg-[#d96818]"
                                >
                                    <FiRefreshCw size={13} /> Renew
                                </button>
                            )}
                        </div>

                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                            {[
                                ["Payments", `${historyPayments.length}${historyTotals.renewals ? ` (${historyTotals.renewals} renewal${historyTotals.renewals === 1 ? "" : "s"})` : ""}`, "border-gray-100 bg-gray-50 text-[#1A1F36]"],
                                ["Total paid", inr(historyTotals.paid), "border-green-100 bg-green-50 text-green-700"],
                                ["Pending", inr(historyTotals.pending), "border-amber-100 bg-amber-50 text-amber-700"],
                                ["Days featured", historyTotals.days, "border-blue-100 bg-blue-50 text-blue-700"],
                            ].map(([label, value, tone]) => (
                                <div key={label} className={`rounded-xl border px-3 py-2.5 ${tone}`}>
                                    <p className="mb-0 text-[11px] font-semibold uppercase tracking-wide text-[#62748E]">{label}</p>
                                    <p className="mb-0 mt-0.5 text-lg font-bold tabular-nums">{value}</p>
                                </div>
                            ))}
                        </div>

                        {historyOpenItems.length === 0 && historyPayments.length === 0 ? (
                            <p className="mb-0 rounded-xl border border-dashed border-gray-300 py-8 text-center text-sm text-[#62748E]">No payment yet.</p>
                        ) : (
                            <ul className="mb-0 space-y-2">
                                {/* Not paid yet / cancelled bookings */}
                                {historyOpenItems.map((item) => (
                                    <li key={`open-${item.id}`} className={`rounded-xl border p-3 ${item.payment_status === "pending" ? "border-amber-200 bg-amber-50/50" : "border-gray-200 bg-gray-50"}`}>
                                        <div className="flex flex-wrap items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="mb-0 flex items-center gap-2">
                                                    <span className="font-mono text-[13px] font-semibold text-[#1A1F36]">{item.order_no}</span>
                                                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${item.payment_status === "pending" ? "bg-amber-100 text-amber-800" : "bg-red-100 text-red-700"}`}>
                                                        {item.payment_status === "pending" ? "Payment pending" : "Cancelled · not charged"}
                                                    </span>
                                                </p>
                                                <p className="mb-0 mt-1 text-xs text-[#62748E]">
                                                    <span className="text-[#94A3B8]">Period: </span>
                                                    <span className="font-medium text-[#1A1F36]">{formatDate(item.starts_at)} – {formatDate(item.ends_at)}</span>
                                                    {item.days ? ` (${item.days} days)` : ""}
                                                </p>
                                            </div>
                                            <p className={`mb-0 text-base font-bold tabular-nums ${item.payment_status === "pending" ? "text-amber-700" : "text-[#94A3B8] line-through"}`}>{inr(item.amount)}</p>
                                        </div>
                                    </li>
                                ))}

                                {/* Paid: first payment + every renewal, newest first */}
                                {historyPayments.map((pay, index) => {
                                    const ended = pay.ends_at && pay.ends_at < today();

                                    return (
                                        <li key={pay.id} className="rounded-xl border border-gray-200 p-3">
                                            <div className="flex flex-wrap items-start justify-between gap-2">
                                                <div className="min-w-0">
                                                    <p className="mb-0 flex flex-wrap items-center gap-2">
                                                        <span className="font-mono text-[13px] font-semibold text-[#1A1F36]">{pay.order_no}</span>
                                                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${pay.kind === "renewal" ? "bg-purple-100 text-purple-700" : "bg-blue-100 text-blue-700"}`}>
                                                            {pay.kind === "renewal" ? "Renewal" : "New"}
                                                        </span>
                                                        {ended ? (
                                                            <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-semibold text-red-700">Expired</span>
                                                        ) : index === 0 || !historyPayments.slice(0, index).some((p) => p.order_no === pay.order_no) ? (
                                                            <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${(STATUS[pay.bookingStatus] || {}).className || "bg-gray-100 text-gray-700"}`}>
                                                                {(STATUS[pay.bookingStatus] || {}).label || pay.bookingStatus}
                                                            </span>
                                                        ) : null}
                                                    </p>
                                                    <p className="mb-0 mt-1 text-xs text-[#62748E]">
                                                        <span className="text-[#94A3B8]">Period: </span>
                                                        <span className="font-medium text-[#1A1F36]">{formatDate(pay.starts_at)} – {formatDate(pay.ends_at)}</span>
                                                        {pay.days ? ` (${pay.days} days)` : ""}
                                                    </p>
                                                </div>
                                                <p className="mb-0 text-base font-bold tabular-nums text-green-700">{inr(pay.amount)}</p>
                                            </div>
                                            <p className="mb-0 mt-1.5 text-xs text-[#62748E]">
                                                <span className="font-semibold text-green-700">Paid</span>
                                                {` · ${formatDateTime(pay.paid_at)}`}
                                                {` · ${methodLabel(pay.payment_method)}`}
                                                {pay.payment_reference ? ` · Ref: ${pay.payment_reference}` : ""}
                                                {pay.recorded_by ? ` · by ${pay.recorded_by}` : ""}
                                            </p>
                                            {pay.note && <p className="mb-0 mt-1 text-xs italic text-[#62748E]">“{pay.note}”</p>}
                                        </li>
                                    );
                                })}
                            </ul>
                        )}
                    </div>
                )}
            </Tmodal>

            {/* Renew: next paid period of the same booking (old payment stays in history) */}
            <Tmodal
                isOpen={Boolean(renewFor)}
                onClose={() => !saving && setRenewFor(null)}
                size="lg"
                title="Renew Featured"
                footer={modalFooter(() => setRenewFor(null), handleRenew, "Renew & Save Payment")}
            >
                {renewFor && (
                    <div className="space-y-4">
                        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
                            <p className="mb-0"><b>{renewFor.order_no}</b> · {renewFor.agent?.name}</p>
                            <p className="mb-0 mt-1 text-xs text-[#62748E]">
                                Current period: {formatDate(renewFor.starts_at)} – {formatDate(renewFor.ends_at)} ({inr(renewFor.amount)}
                                {renewFor.status === "expired" ? ", expired" : ""}). It stays in Payment History.
                            </p>
                        </div>
                        {dateFields(renewFor.form, setRenewDates, "renew")}
                        <div>
                            <label htmlFor="renew_amount" className={labelClass}>Charge (₹)</label>
                            <input
                                id="renew_amount"
                                type="number"
                                min="0"
                                step="1"
                                value={renewFor.form.payment_method === "free" ? 0 : renewFor.form.amount}
                                disabled={renewFor.form.payment_method === "free"}
                                onChange={(e) => setRenewForm({ amount: e.target.value, amountTouched: true })}
                                className={inputClass}
                            />
                        </div>
                        {paymentFields(renewFor.form, setRenewForm, "renew")}
                        <div>
                            <label htmlFor="renew_note" className={labelClass}>Note</label>
                            <textarea
                                id="renew_note"
                                rows={2}
                                value={renewFor.form.admin_note}
                                onChange={(e) => setRenewForm({ admin_note: e.target.value })}
                                maxLength={1000}
                                className={`${inputClass} resize-none`}
                            />
                        </div>
                        {errorBox}
                    </div>
                )}
            </Tmodal>

            {/* Add Featured */}
            <Tmodal
                isOpen={addOpen}
                onClose={() => !saving && setAddOpen(false)}
                size="2xl"
                title="Add Featured Seller / Broker"
                footer={form && modalFooter(() => setAddOpen(false), handleAdd, form.payment_received ? "Save & Feature" : "Save (Payment Pending)")}
            >
                {form && (
                    <div className="space-y-4">
                        <div>
                            <label htmlFor="agent_search" className={labelClass}>
                                Seller / Broker<span className="ml-1 text-red-500">*</span>
                            </label>
                            <div className="relative mt-1.5">
                                <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" size={15} />
                                <input name="search_query" type="search"
                                    id="agent_search"
                                    value={agentSearch}
                                    onChange={(e) => setAgentSearch(e.target.value)}
                                    placeholder="Search name, phone or city..."
                                    autoComplete="off"
                                    className="w-full rounded-lg border border-gray-300 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                                />
                            </div>
                            <div role="listbox" aria-label="Select seller or broker" className="mt-2 max-h-56 overflow-y-auto rounded-lg border border-gray-200 p-1">
                                {agentsLoading ? (
                                    <div className="flex justify-center py-6"><Spinner size="sm" /></div>
                                ) : filteredAgents.length === 0 ? (
                                    <p className="mb-0 px-3 py-5 text-center text-sm text-[#62748E]">No seller / broker with an active property found.</p>
                                ) : (
                                    filteredAgents.map((agent) => {
                                        const selected = agent.key === form.agent_key;
                                        const already = runningBooking[agent.key];

                                        return (
                                            <button
                                                key={agent.key}
                                                type="button"
                                                role="option"
                                                aria-selected={selected}
                                                aria-disabled={Boolean(already)}
                                                disabled={Boolean(already)}
                                                title={already ? `Already added (${already.order_no}, ${(STATUS[already.status] || {}).label || already.status})` : undefined}
                                                onClick={() => {
                                                    if (already) return;
                                                    // Already featured -> new slot starts the day after the current one
                                                    const start = agent.featured_until && agent.featured_until >= today() ? addDays(agent.featured_until, 1) : form.starts_at;
                                                    const days = Math.max(daysBetween(form.starts_at, form.ends_at), 1);
                                                    setFormDates({ agent_key: agent.key, starts_at: start, ends_at: addDays(start, days - 1) });
                                                }}
                                                className={`flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left transition ${
                                                    already ? "cursor-not-allowed bg-gray-50 opacity-60" : selected ? "bg-orange-50 ring-1 ring-[#E87722]" : "hover:bg-gray-50"
                                                }`}
                                            >
                                                <AgentAvatar agent={agent} className="h-9 w-9 text-xs" />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block truncate text-sm font-semibold text-[#1A1F36]">
                                                        {agent.name} <span className="ml-1 text-[10px] font-semibold text-[#E87722]">{agent.type}</span>
                                                    </span>
                                                    <span className="block truncate text-xs text-[#62748E]">
                                                        {[agent.phone, (agent.cities || []).join(", "), `${agent.properties_count} ${agent.properties_count === 1 ? "property" : "properties"}`]
                                                            .filter(Boolean)
                                                            .join(" · ")}
                                                    </span>
                                                </span>
                                                {already ? (
                                                    <span className="shrink-0 text-right">
                                                        <span className="block rounded-full bg-gray-200 px-2 py-0.5 text-[10px] font-semibold text-[#475569]">Already added</span>
                                                        <span className="mt-0.5 block text-[10px] text-[#94A3B8]">
                                                            {already.status === "expired"
                                                                ? "Expired · Renew from its card"
                                                                : `${(STATUS[already.status] || {}).label || already.status}${already.ends_at ? ` · till ${formatDate(already.ends_at)}` : ""}`}
                                                        </span>
                                                    </span>
                                                ) : agent.featured_until && (
                                                    <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700">
                                                        Featured till {formatDate(agent.featured_until)}
                                                    </span>
                                                )}
                                                {selected && <FiCheck className="shrink-0 text-[#E87722]" />}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                            {selectedAgent?.featured_until && (
                                <p className="mb-0 mt-1.5 text-xs text-[#62748E]">
                                    Already featured till {formatDate(selectedAgent.featured_until)}, so this slot starts the next day (renewal).
                                </p>
                            )}
                        </div>

                        {dateFields(form, setFormDates, "add")}

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor="add_amount" className={labelClass}>Charge (₹)</label>
                                <input
                                    id="add_amount"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={form.payment_received && form.payment_method === "free" ? "0" : form.amount}
                                    disabled={form.payment_received && form.payment_method === "free"}
                                    onChange={(e) => setForm((prev) => ({ ...prev, amount: e.target.value, amountTouched: true }))}
                                    className={inputClass}
                                />
                                {settings.price_per_month > 0 && (
                                    <p className="mb-0 mt-1 text-xs text-[#62748E]">Default {inr(settings.price_per_month)} per 30 days.</p>
                                )}
                            </div>
                            <div>
                                <label htmlFor="add_order" className={labelClass}>Display Order</label>
                                <input
                                    id="add_order"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={form.sort_order}
                                    onChange={(e) => setForm((prev) => ({ ...prev, sort_order: e.target.value }))}
                                    placeholder="0"
                                    className={inputClass}
                                />
                                <p className="mb-0 mt-1 text-xs text-[#62748E]">Lower number shows first among featured.</p>
                            </div>
                        </div>

                        <div className="rounded-lg border border-gray-200 p-3">
                            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-[#1A1F36]">
                                <input
                                    type="checkbox"
                                    checked={form.payment_received}
                                    onChange={(e) => setForm((prev) => ({ ...prev, payment_received: e.target.checked }))}
                                    className="h-4 w-4 accent-[#E87722]"
                                />
                                Payment received
                            </label>
                            <p className="mb-0 ml-6 text-xs text-[#62748E]">
                                {form.payment_received
                                    ? "Slot goes live on the start date."
                                    : "Slot is saved as Payment Pending and is NOT shown until you mark it as paid."}
                            </p>
                            {form.payment_received && (
                                <div className="mt-3 space-y-4">
                                    {paymentFields(form, (patch) => setForm((prev) => ({ ...prev, ...patch })), "add")}
                                </div>
                            )}
                        </div>

                        <div>
                            <label htmlFor="add_note" className={labelClass}>Admin Note</label>
                            <textarea
                                id="add_note"
                                rows={2}
                                value={form.admin_note}
                                onChange={(e) => setForm((prev) => ({ ...prev, admin_note: e.target.value }))}
                                maxLength={1000}
                                className={`${inputClass} resize-none`}
                            />
                        </div>
                        {errorBox}
                    </div>
                )}
            </Tmodal>

            {/* Edit */}
            <Tmodal
                isOpen={Boolean(editSlot)}
                onClose={() => !saving && setEditSlot(null)}
                size="lg"
                title="Edit Featured Slot"
                footer={modalFooter(() => setEditSlot(null), handleEdit, "Save Changes")}
            >
                {editSlot && (
                    <div className="space-y-4">
                        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
                            <b>{editSlot.order_no}</b> · {editSlot.agent?.name}
                        </div>
                        {dateFields(editSlot.form, setEditForm, "edit")}
                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div>
                                <label htmlFor="edit_amount" className={labelClass}>Charge (₹)</label>
                                <input
                                    id="edit_amount"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={editSlot.form.amount}
                                    disabled={editSlot.payment_status !== "pending"}
                                    onChange={(e) => setEditForm({ amount: e.target.value })}
                                    className={inputClass}
                                />
                                {editSlot.payment_status !== "pending" && (
                                    <p className="mb-0 mt-1 text-xs text-[#62748E]">Paid amount cannot be changed.</p>
                                )}
                            </div>
                            <div>
                                <label htmlFor="edit_order" className={labelClass}>Display Order</label>
                                <input
                                    id="edit_order"
                                    type="number"
                                    min="0"
                                    step="1"
                                    value={editSlot.form.sort_order}
                                    onChange={(e) => setEditForm({ sort_order: e.target.value })}
                                    className={inputClass}
                                />
                            </div>
                        </div>
                        <div>
                            <label htmlFor="edit_note" className={labelClass}>Admin Note</label>
                            <textarea
                                id="edit_note"
                                rows={2}
                                value={editSlot.form.admin_note}
                                onChange={(e) => setEditForm({ admin_note: e.target.value })}
                                maxLength={1000}
                                className={`${inputClass} resize-none`}
                            />
                        </div>
                        {errorBox}
                    </div>
                )}
            </Tmodal>

            {/* Mark paid */}
            <Tmodal
                isOpen={Boolean(payFor)}
                onClose={() => !saving && setPayFor(null)}
                size="lg"
                title="Confirm Payment"
                footer={modalFooter(() => setPayFor(null), handlePay, "Mark as Paid")}
            >
                {payFor && (
                    <div className="space-y-4">
                        <div className="rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm">
                            <p className="mb-0"><b>{payFor.order_no}</b> · {payFor.agent?.name} · <b>{inr(payFor.amount)}</b></p>
                            <p className="mb-0 mt-1 text-xs text-[#62748E]">
                                Shown on the home section from {formatDate(payFor.starts_at)} to {formatDate(payFor.ends_at)} once you confirm.
                            </p>
                        </div>
                        {paymentFields(payment, (patch) => setPayment((prev) => ({ ...prev, ...patch })), "pay")}
                        {errorBox}
                    </div>
                )}
            </Tmodal>

            {/* Cancel */}
            <Tmodal
                isOpen={Boolean(cancelFor)}
                onClose={() => !saving && setCancelFor(null)}
                title="Cancel Slot"
                footer={modalFooter(() => setCancelFor(null), handleCancel, "Cancel Slot", true)}
            >
                {cancelFor && (
                    <div className="space-y-4">
                        <p className="mb-0 text-gray-600">
                            Cancel <b className="text-gray-900">{cancelFor.order_no}</b> of <b className="text-gray-900">{cancelFor.agent?.name}</b> ({inr(cancelFor.amount)})?
                            It will not be shown on the website.
                        </p>
                        <div>
                            <label htmlFor="cancel_note" className={labelClass}>Reason (optional)</label>
                            <textarea id="cancel_note" rows={2} value={cancelNote} onChange={(e) => setCancelNote(e.target.value)} maxLength={1000} className={`${inputClass} resize-none`} />
                        </div>
                        {errorBox}
                    </div>
                )}
            </Tmodal>

            {/* Delete */}
            <Tmodal
                isOpen={Boolean(deleteFor)}
                onClose={() => !saving && setDeleteFor(null)}
                title="Delete Slot"
                footer={modalFooter(() => setDeleteFor(null), handleDelete, "Delete", true)}
            >
                {deleteFor && (
                    <div className="space-y-4">
                        <p className="mb-0 text-gray-600">
                            Delete <b className="text-gray-900">{deleteFor.order_no}</b> of <b className="text-gray-900">{deleteFor.agent?.name}</b>? This cannot be undone.
                        </p>
                        {deleteFor.payment_status === "paid" && (
                            <p className="mb-0 mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
                                <FaExclamationTriangle className="mt-0.5 shrink-0" />
                                <span>
                                    This booking is <b>paid ({inr(deleteFor.amount)})</b>. Its payment will be removed from Payment History and the totals
                                    {["live", "scheduled", "paused"].includes(deleteFor.status) ? ", and it stops showing on the website right away" : ""}.
                                    To only hide it for now, use <b>Pause</b> instead.
                                </span>
                            </p>
                        )}
                        {errorBox}
                    </div>
                )}
            </Tmodal>
        </div>
    );
}
