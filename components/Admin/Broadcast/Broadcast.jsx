"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "@heroui/react";
import { FaRegTrashCan } from "react-icons/fa6";
import { FiBell, FiBriefcase, FiCheck, FiHome, FiMail, FiSearch, FiSend, FiShoppingBag, FiUsers, FiX } from "react-icons/fi";
import PageTitle from "../../Breadcrumb/PageTitle";
import Tmodal from "../../Tmodal/Tmodal";
import { useAdminPermission } from "../../../utils/adminPermissions";
import {
    deleteBroadcast,
    getBroadcasts,
    searchBroadcastProperties,
    sendBroadcast,
    sendBroadcastTest,
} from "../../../utils/adminFetchApi";
import { showToast } from "../../../store/toast";

const AUDIENCES = [
    { key: "sellers", label: "Sellers", icon: FiHome },
    { key: "brokers", label: "Brokers", icon: FiBriefcase },
    { key: "buyers", label: "Buyers", icon: FiShoppingBag },
    { key: "subscribers", label: "Newsletter Subscribers", icon: FiMail },
];

const AUDIENCE_LABEL = Object.fromEntries(AUDIENCES.map((a) => [a.key, a.label]));

const STATUS_STYLE = {
    sending: "bg-amber-50 text-amber-700 border-amber-200",
    sent: "bg-green-50 text-green-700 border-green-200",
    failed: "bg-red-50 text-red-700 border-red-200",
};

const MAX_PROPERTIES = 6;
const SUBJECT_MAX = 150;
const MESSAGE_MAX = 5000;

const inr = (value) => {
    const price = Number(value);
    if (!price) return "Price on request";
    if (price >= 10000000) return `₹${(price / 10000000).toFixed(2).replace(/\.?0+$/, "")} Cr`;
    if (price >= 100000) return `₹${(price / 100000).toFixed(2).replace(/\.?0+$/, "")} Lac`;
    return `₹${price.toLocaleString("en-IN")}`;
};

const formatDate = (value) =>
    value
        ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
        : "-";

// Broadcasts go by email only
const emptyForm = { subject: "", message: "", audiences: [], channels: ["email"] };

const inputClass = "w-full rounded-lg border border-gray-300 bg-white px-[12px] text-sm outline-none transition focus:border-[#E87722]";

export default function Broadcast() {
    const can = useAdminPermission();
    const canSend = can("broadcasts.create");

    const [loading, setLoading] = useState(true);
    const [history, setHistory] = useState([]);
    const [counts, setCounts] = useState({});

    const [form, setForm] = useState(emptyForm);
    const [properties, setProperties] = useState([]);
    const [error, setError] = useState("");
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [sending, setSending] = useState(false);
    const [testing, setTesting] = useState(false);
    const [deleteItem, setDeleteItem] = useState(null);

    // Property picker
    const [search, setSearch] = useState("");
    const [results, setResults] = useState([]);
    const [searching, setSearching] = useState(false);
    const [pickerOpen, setPickerOpen] = useState(false);
    const pickerRef = useRef(null);

    const load = useCallback(async (quiet = false) => {
        if (!quiet) setLoading(true);
        try {
            const res = await getBroadcasts();
            setHistory(res?.data?.broadcasts || []);
            setCounts(res?.data?.audiences || {});
        } catch (err) {
            if (!quiet) showToast(err.message || "Could not load broadcasts.", "error");
        } finally {
            if (!quiet) setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    // While a broadcast is going out, refresh its progress every 4 s
    const anySending = history.some((b) => b.status === "sending");
    useEffect(() => {
        if (!anySending) return undefined;
        const timer = setInterval(() => load(true), 4000);
        return () => clearInterval(timer);
    }, [anySending, load]);

    // Property search (debounced)
    useEffect(() => {
        if (!pickerOpen || !canSend) return undefined;
        const timer = setTimeout(async () => {
            setSearching(true);
            try {
                const res = await searchBroadcastProperties(search.trim());
                setResults(res?.data?.properties || []);
            } catch {
                setResults([]);
            } finally {
                setSearching(false);
            }
        }, 300);
        return () => clearTimeout(timer);
    }, [search, pickerOpen, canSend]);

    // Close picker on outside click
    useEffect(() => {
        if (!pickerOpen) return undefined;
        const handle = (event) => {
            if (pickerRef.current && !pickerRef.current.contains(event.target)) setPickerOpen(false);
        };
        document.addEventListener("mousedown", handle);
        return () => document.removeEventListener("mousedown", handle);
    }, [pickerOpen]);

    const toggle = (field, key) => {
        setError("");
        setForm((f) => ({
            ...f,
            [field]: f[field].includes(key) ? f[field].filter((k) => k !== key) : [...f[field], key],
        }));
    };

    const addProperty = (property) => {
        if (properties.some((p) => p.id === property.id)) return;
        if (properties.length >= MAX_PROPERTIES) {
            showToast(`You can add up to ${MAX_PROPERTIES} properties.`, "error");
            return;
        }
        setProperties((list) => [...list, property]);
    };

    const removeProperty = (id) => setProperties((list) => list.filter((p) => p.id !== id));

    // Rough reach shown before sending (server removes duplicate emails, so it can be a little less)
    const reach = useMemo(() => {
        const emailOn = form.channels.includes("email");
        const notifyOn = form.channels.includes("notification");
        return form.audiences.reduce((sum, key) => {
            const c = counts[key] || {};
            if (key === "subscribers") return sum + (emailOn ? c.email || 0 : 0);
            return sum + (notifyOn ? c.total || 0 : emailOn ? c.email || 0 : 0);
        }, 0);
    }, [form.audiences, form.channels, counts]);

    const payload = () => ({
        subject: form.subject.trim(),
        message: form.message.trim(),
        audiences: form.audiences,
        channels: form.channels,
        property_ids: properties.map((p) => p.id),
    });

    const check = (forTest = false) => {
        if (!form.subject.trim()) return "Write a subject.";
        if (!form.message.trim()) return "Write a message.";
        if (forTest) return "";
        if (!form.audiences.length) return "Choose who gets this message.";
        if (!form.channels.length) return "Choose Email and / or Notification.";
        if (form.audiences.length === 1 && form.audiences[0] === "subscribers" && !form.channels.includes("email")) {
            return "Newsletter subscribers have no account. Turn on Email to reach them.";
        }
        if (!reach) return "No one to send to in the chosen groups.";
        return "";
    };

    const openConfirm = () => {
        const message = check();
        setError(message);
        if (!message) setConfirmOpen(true);
    };

    const handleTest = async () => {
        const message = check(true);
        setError(message);
        if (message) return;

        setTesting(true);
        try {
            const res = await sendBroadcastTest(payload());
            showToast(res.message || "Test email sent.");
        } catch (err) {
            showToast(err.message || "Test email could not be sent.", "error");
        } finally {
            setTesting(false);
        }
    };

    const handleSend = async () => {
        setSending(true);
        try {
            const res = await sendBroadcast(payload());
            showToast(res.message || "Broadcast is being sent.");
            setConfirmOpen(false);
            setForm(emptyForm);
            setProperties([]);
            setSearch("");
            await load(true);
        } catch (err) {
            setConfirmOpen(false);
            setError(err.message || "Broadcast could not be sent.");
        } finally {
            setSending(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteItem) return;
        try {
            await deleteBroadcast(deleteItem.id);
            setHistory((list) => list.filter((b) => b.id !== deleteItem.id));
            showToast("Removed from history.");
        } catch (err) {
            showToast(err.message || "Could not delete.", "error");
        } finally {
            setDeleteItem(null);
        }
    };

    const totalPeople = AUDIENCES.reduce((sum, a) => sum + (counts[a.key]?.total || 0), 0);

    return (
        <div>
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "Broadcast", active: true },
                ]}
                title="Broadcast Notifications"
            />

            {canSend && (
                <div className="mt-6 rounded-xl border border-gray-100 bg-white p-[16px] shadow-[0_2px_8px_rgba(0,0,0,0.03)] sm:p-6">
                    <div className="mb-[20px] flex flex-wrap items-start justify-between gap-2">
                        <div>
                            <h2 className="mb-0 text-lg font-semibold text-[#1A1F36]">New Broadcast</h2>
                            <div className="mt-1 text-sm text-[#62748E]">
                                Send a message, offer or property news to everyone at once.
                            </div>
                        </div>
                        <span className="rounded-full bg-orange-50 px-[12px] py-1 text-xs font-semibold text-[#E87722]">
                            {loading ? "-" : totalPeople} people in total
                        </span>
                    </div>

                    {/* 1. Who */}
                    <div className="mb-2 text-sm font-semibold text-[#1A1F36]">
                        Send to <span className="text-red-500">*</span>
                    </div>
                    <div className="grid grid-cols-1 gap-[12px] sm:grid-cols-2 xl:grid-cols-4">
                        {AUDIENCES.map(({ key, label, icon: Icon }) => {
                            const on = form.audiences.includes(key);
                            const c = counts[key] || {};
                            return (
                                <button
                                    key={key}
                                    type="button"
                                    onClick={() => toggle("audiences", key)}
                                    aria-pressed={on}
                                    className={`flex items-center gap-[12px] rounded-xl border-2 p-[12px] text-left transition ${on ? "border-[#E87722] bg-orange-50/60" : "border-gray-200 bg-white hover:border-orange-200"}`}
                                >
                                    <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${on ? "bg-[#E87722] text-white" : "bg-gray-100 text-[#62748E]"}`}>
                                        <Icon size={18} />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-sm font-semibold text-[#1A1F36]">{label}</span>
                                        <span className="block text-xs text-[#62748E]">
                                            {loading ? "…" : `${c.total || 0} people`}
                                            {!loading && key !== "subscribers" && c.total !== c.email && ` · ${c.email || 0} get email`}
                                        </span>
                                    </span>
                                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${on ? "border-[#E87722] bg-[#E87722] text-white" : "border-gray-300 bg-white"}`}>
                                        {on && <FiCheck size={13} />}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* 3. What */}
                    <div className="mt-[20px] grid grid-cols-1 gap-[16px]">
                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <label htmlFor="broadcast_subject" className="text-sm font-semibold text-[#1A1F36]">
                                    Subject <span className="text-red-500">*</span>
                                </label>
                                <span className="text-xs text-[#94A3B8]">{form.subject.length}/{SUBJECT_MAX}</span>
                            </div>
                            <input
                                id="broadcast_subject"
                                type="text"
                                autoComplete="off"
                                maxLength={SUBJECT_MAX}
                                value={form.subject}
                                onChange={(e) => { setError(""); setForm((f) => ({ ...f, subject: e.target.value })); }}
                                placeholder="e.g. New launches in Noida this week"
                                className={`${inputClass} h-11`}
                            />
                        </div>

                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <label htmlFor="broadcast_message" className="text-sm font-semibold text-[#1A1F36]">
                                    Message <span className="text-red-500">*</span>
                                </label>
                                <span className="text-xs text-[#94A3B8]">{form.message.length}/{MESSAGE_MAX}</span>
                            </div>
                            <textarea
                                id="broadcast_message"
                                rows={6}
                                maxLength={MESSAGE_MAX}
                                value={form.message}
                                onChange={(e) => { setError(""); setForm((f) => ({ ...f, message: e.target.value })); }}
                                placeholder="Write your news, offer or update…"
                                className={`${inputClass} resize-y py-2.5 leading-relaxed`}
                            />
                        </div>

                        {/* 4. Properties (optional) */}
                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <span className="text-sm font-semibold text-[#1A1F36]">
                                    Properties <span className="font-normal text-[#94A3B8]">(optional, up to {MAX_PROPERTIES})</span>
                                </span>
                                <span className="text-xs text-[#94A3B8]">{properties.length}/{MAX_PROPERTIES}</span>
                            </div>

                            <div ref={pickerRef} className="relative">
                                <FiSearch className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#94A3B8]" size={16} />
                                <input
                                    type="search"
                                    autoComplete="off"
                                    value={search}
                                    disabled={properties.length >= MAX_PROPERTIES}
                                    onFocus={() => setPickerOpen(true)}
                                    onChange={(e) => { setSearch(e.target.value); setPickerOpen(true); }}
                                    placeholder={properties.length >= MAX_PROPERTIES ? "Maximum properties added" : "Search property by title, ID, city or locality…"}
                                    className={`${inputClass} h-11 !pl-[36px] disabled:bg-gray-50`}
                                />

                                {pickerOpen && (
                                    <div className="absolute left-0 right-0 top-12 z-30 max-h-[320px] overflow-y-auto rounded-xl border border-gray-100 bg-white shadow-lg">
                                        {searching && !results.length ? (
                                            <div className="flex justify-center py-6"><Spinner size="sm" color="warning" /></div>
                                        ) : results.length === 0 ? (
                                            <p className="mb-0 px-[16px] py-6 text-center text-sm text-[#62748E]">No properties found</p>
                                        ) : (
                                            results.map((p) => {
                                                const added = properties.some((x) => x.id === p.id);
                                                return (
                                                    <button
                                                        key={p.id}
                                                        type="button"
                                                        disabled={added}
                                                        onClick={() => addProperty(p)}
                                                        className="flex w-full items-center gap-[12px] border-b border-gray-50 px-[12px] py-2 text-left transition hover:bg-orange-50 disabled:cursor-default disabled:opacity-60"
                                                    >
                                                        <PropertyThumb src={p.image} />
                                                        <span className="min-w-0 flex-1">
                                                            <span className="block truncate text-sm font-semibold text-[#1A1F36]">{p.title}</span>
                                                            <span className="block truncate text-xs text-[#62748E]">
                                                                {p.property_id} · {p.place || "-"} · {inr(p.price)}
                                                            </span>
                                                        </span>
                                                        {added ? (
                                                            <span className="text-xs font-semibold text-green-600">Added</span>
                                                        ) : (
                                                            <span className="text-xs font-semibold text-[#E87722]">+ Add</span>
                                                        )}
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                )}
                            </div>

                            {properties.length > 0 && (
                                <div className="mt-[12px] grid grid-cols-1 gap-[12px] sm:grid-cols-2 xl:grid-cols-3">
                                    {properties.map((p) => (
                                        <div key={p.id} className="flex items-center gap-[12px] rounded-lg border border-gray-200 bg-white p-2">
                                            <PropertyThumb src={p.image} />
                                            <div className="min-w-0 flex-1">
                                                <p className="mb-0 truncate text-sm font-semibold text-[#1A1F36]">{p.title}</p>
                                                <p className="mb-0 truncate text-xs text-[#62748E]">{p.place || "-"}</p>
                                                <p className="mb-0 text-xs font-semibold text-[#E87722]">{inr(p.price)}</p>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={() => removeProperty(p.id)}
                                                aria-label={`Remove ${p.title}`}
                                                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#62748E] transition hover:bg-red-50 hover:text-red-500"
                                            >
                                                <FiX size={15} />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {error && (
                        <p className="mb-0 mt-[16px] rounded-lg border border-red-200 bg-red-50 px-[12px] py-2 text-sm text-red-600">{error}</p>
                    )}

                    {/* Footer */}
                    <div className="mt-[20px] flex flex-col gap-[12px] border-t border-gray-100 pt-[16px] sm:flex-row sm:items-center sm:justify-between">
                        <p className="mb-0 flex items-center gap-2 text-sm text-[#62748E]">
                            <FiUsers className="text-[#E87722]" />
                            {form.audiences.length
                                ? <>Reaches about <strong className="text-[#1A1F36]">{reach}</strong> {reach === 1 ? "person" : "people"}</>
                                : "Choose who gets this message"}
                        </p>
                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={handleTest}
                                disabled={testing || sending}
                                className="flex h-10 items-center justify-center gap-2 rounded-lg border border-[#E87722] px-[16px] text-sm font-semibold text-[#E87722] transition hover:bg-orange-50 disabled:opacity-50"
                            >
                                {testing ? <Spinner size="sm" color="warning" /> : <FiMail size={15} />}
                                Send test to me
                            </button>
                            <button
                                type="button"
                                onClick={openConfirm}
                                disabled={sending}
                                className="flex h-10 items-center justify-center gap-2 rounded-lg bg-[#E87722] px-[20px] text-sm font-semibold text-white transition hover:bg-[#d4691b] disabled:opacity-50"
                            >
                                <FiSend size={15} />
                                Send Broadcast
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* History */}
            <div className="mt-6">
                <h2 className="mb-[12px] text-base font-semibold text-[#1A1F36]">Sent Broadcasts</h2>

                {loading ? (
                    <div className="flex justify-center rounded-xl bg-white py-10 shadow"><Spinner color="warning" /></div>
                ) : history.length === 0 ? (
                    <div className="rounded-xl bg-white px-[16px] py-10 text-center text-sm text-[#62748E] shadow">
                        No broadcasts sent yet.
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-[16px] xl:grid-cols-2">
                        {history.map((b) => (
                            <div key={b.id} className="flex flex-col rounded-xl border border-gray-100 bg-white p-[16px] shadow-[0_2px_8px_rgba(0,0,0,0.03)]">
                                <div className="flex items-start justify-between gap-[12px]">
                                    <div className="min-w-0">
                                        <p className="mb-0 font-semibold text-[#1A1F36]">{b.subject}</p>
                                        <p className="mb-0 mt-0.5 text-xs text-[#94A3B8]">
                                            {formatDate(b.sent_at || b.created_at)}{b.creator?.name ? ` · by ${b.creator.name}` : ""}
                                        </p>
                                    </div>
                                    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${STATUS_STYLE[b.status] || STATUS_STYLE.sent}`}>
                                        {b.status === "sending" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-500" />}
                                        {b.status}
                                    </span>
                                </div>

                                <p className="mb-0 mt-[12px] whitespace-pre-line rounded-lg bg-gray-50 px-[12px] py-2 text-sm text-[#475569] line-clamp-4">
                                    {b.message}
                                </p>

                                <div className="mt-[12px] flex flex-wrap gap-1.5">
                                    {(b.audiences || []).map((a) => (
                                        <span key={a} className="rounded-full bg-orange-50 px-2.5 py-0.5 text-xs font-medium text-[#E87722]">{AUDIENCE_LABEL[a] || a}</span>
                                    ))}
                                    {(b.channels || []).map((c) => (
                                        <span key={c} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-medium text-blue-700">
                                            {c === "email" ? <FiMail size={11} /> : <FiBell size={11} />}
                                            {c === "email" ? "Email" : "Notification"}
                                        </span>
                                    ))}
                                </div>

                                {b.properties?.length > 0 && (
                                    <div className="mt-[12px] flex flex-wrap gap-2">
                                        {b.properties.map((p) => (
                                            <a
                                                key={p.id}
                                                href={p.path}
                                                target="_blank"
                                                rel="noreferrer"
                                                title={p.title}
                                                className="flex max-w-[220px] items-center gap-2 rounded-lg border border-gray-200 py-1 pl-1 pr-2 text-xs text-[#1A1F36] no-underline hover:border-[#E87722]"
                                            >
                                                <PropertyThumb src={p.image} small />
                                                <span className="truncate">{p.title}</span>
                                            </a>
                                        ))}
                                    </div>
                                )}

                                <div className="flex-1" />
                                <div className="mt-[12px] flex flex-wrap items-center justify-between gap-2 border-t border-gray-100 pt-[12px] text-xs text-[#62748E]">
                                    <div className="flex flex-wrap gap-x-[16px] gap-y-1">
                                        <span><strong className="text-[#1A1F36]">{b.total_recipients}</strong> people</span>
                                        {b.channels?.includes("email") && (
                                            <span>
                                                <FiMail className="mr-1 inline" />
                                                <strong className="text-[#1A1F36]">{b.emails_sent}</strong> emails sent
                                                {b.emails_failed > 0 && <span className="text-red-500"> · {b.emails_failed} failed</span>}
                                            </span>
                                        )}
                                        {b.channels?.includes("notification") && (
                                            <span><FiBell className="mr-1 inline" /><strong className="text-[#1A1F36]">{b.notifications_sent}</strong> notifications</span>
                                        )}
                                    </div>
                                    {can("broadcasts.delete") && b.status !== "sending" && (
                                        <button
                                            type="button"
                                            onClick={() => setDeleteItem(b)}
                                            aria-label="Delete from history"
                                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-gray-200 text-red-500 transition hover:bg-red-50"
                                        >
                                            <FaRegTrashCan size={13} />
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Confirm send */}
            <Tmodal
                isOpen={confirmOpen}
                onClose={() => !sending && setConfirmOpen(false)}
                title="Send this broadcast?"
                footer={
                    <div className="flex gap-2">
                        <button type="button" disabled={sending} onClick={() => setConfirmOpen(false)} className="h-10 rounded-lg border border-gray-300 px-[16px] text-sm font-semibold text-[#1A1F36]">
                            Cancel
                        </button>
                        <button type="button" disabled={sending} onClick={handleSend} className="flex h-10 items-center gap-2 rounded-lg bg-[#E87722] px-[20px] text-sm font-semibold text-white disabled:opacity-60">
                            {sending ? <Spinner size="sm" color="white" /> : <FiSend size={15} />}
                            Yes, send now
                        </button>
                    </div>
                }
            >
                <div className="space-y-2 text-sm text-[#475569]">
                    <p className="mb-0"><strong className="text-[#1A1F36]">{form.subject}</strong></p>
                    <p className="mb-0">
                        To: {form.audiences.map((a) => AUDIENCE_LABEL[a]).join(", ")}
                        {properties.length > 0 && <br />}
                        {properties.length > 0 && <>Properties: {properties.length}</>}
                    </p>
                    <p className="mb-0 rounded-lg bg-orange-50 px-[12px] py-2 text-[#9a4a0c]">
                        About <strong>{reach}</strong> {reach === 1 ? "person" : "people"} will get this. Sent messages cannot be taken back.
                    </p>
                </div>
            </Tmodal>

            {/* Confirm delete */}
            <Tmodal
                isOpen={!!deleteItem}
                onClose={() => setDeleteItem(null)}
                title="Delete from history?"
                footer={
                    <div className="flex gap-2">
                        <button type="button" onClick={() => setDeleteItem(null)} className="h-10 rounded-lg border border-gray-300 px-[16px] text-sm font-semibold text-[#1A1F36]">Cancel</button>
                        <button type="button" onClick={handleDelete} className="h-10 rounded-lg bg-red-500 px-[20px] text-sm font-semibold text-white">Delete</button>
                    </div>
                }
            >
                <p className="mb-0 text-sm text-[#475569]">
                    &quot;{deleteItem?.subject}&quot; will be removed from this list. Emails and notifications already sent stay with the people.
                </p>
            </Tmodal>
        </div>
    );
}

function PropertyThumb({ src, small = false }) {
    const size = small ? "h-7 w-9" : "h-12 w-16";
    return src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" loading="lazy" className={`${size} shrink-0 rounded-md object-cover`} />
    ) : (
        <span className={`${size} flex shrink-0 items-center justify-center rounded-md bg-gray-100 text-gray-400`}>
            <FiHome size={small ? 12 : 16} />
        </span>
    );
}
