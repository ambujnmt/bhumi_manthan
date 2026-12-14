"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import NextLink from "next/link";
import { Spinner } from "@heroui/react";
import { FiCheck, FiEdit3, FiSearch, FiX } from "react-icons/fi";
import { LuCalendarClock, LuEye, LuMapPin, LuMegaphone } from "react-icons/lu";
import { FaRegCalendarAlt } from "react-icons/fa";
import PageTitle from "../../Breadcrumb/PageTitle";
import Pagination from "../../Pagination/Pagination";
import Tmodal from "../../Tmodal/Tmodal";
import AddedBy from "../AddedBy";
import ApprovalBadge from "../PropertyManagement/ApprovalBadge";
import { showToast } from "../../../store/toast";
import { useAdminPermission } from "../../../utils/adminPermissions";
import {
    approveEventRequest,
    getEventRequests,
    rejectEventRequest,
    requestEventChanges,
} from "../../../utils/adminFetchApi";
import useApprovalCounts, { refreshApprovalCounts } from "../../../utils/approvalCounts";
import { formatEventDateRange, formatEventTime } from "../../Innerpages/Events/eventUtils";

const EVENT_FALLBACK_IMAGE = "/assets/img/blog-img1.png";

const TABS = [
    { key: "pending", label: "Pending" },
    { key: "changes_requested", label: "Changes Requested" },
    { key: "rejected", label: "Rejected" },
    { key: "approved", label: "Approved" },
];

// Modal text per action
const ACTIONS = {
    approve: {
        title: "Approve Event",
        button: "Approve",
        busy: "Approving...",
        noteLabel: "Note for seller / broker (optional)",
        noteRequired: false,
        buttonClass: "bg-green-600 hover:bg-green-700",
        call: approveEventRequest,
    },
    changes: {
        title: "Request Changes",
        button: "Send Request",
        busy: "Sending...",
        noteLabel: "What should be changed?",
        noteRequired: true,
        buttonClass: "bg-blue-600 hover:bg-blue-700",
        call: requestEventChanges,
    },
    reject: {
        title: "Reject Event",
        button: "Reject",
        busy: "Rejecting...",
        noteLabel: "Reason for rejection",
        noteRequired: true,
        buttonClass: "bg-red-600 hover:bg-red-700",
        call: rejectEventRequest,
    },
};

const formatDate = (value) =>
    value
        ? new Date(value).toLocaleString("en-IN", {
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        })
        : "-";

const eventTime = (event) =>
    [formatEventTime(event?.start_time), formatEventTime(event?.end_time)].filter(Boolean).join(" - ");

export default function Listing() {
    const can = useAdminPermission();
    const canReview = can("event_requests.edit");
    // "Edit" = admin opens the event edit page (owner stays the same), back here after save
    const canEditEvent = can("events.edit");

    const [status, setStatus] = useState("pending");
    const [events, setEvents] = useState([]);
    const [counts, setCounts] = useState({});
    const [loading, setLoading] = useState(true);
    const [reloadKey, setReloadKey] = useState(0);

    // New request / review elsewhere (sidebar count changed): reload the list quietly, no loader
    const pendingCount = useApprovalCounts()?.event_requests;
    const lastPendingRef = useRef(pendingCount);
    const quietReloadRef = useRef(false);

    useEffect(() => {
        if (pendingCount == null) return;

        if (lastPendingRef.current != null && pendingCount !== lastPendingRef.current) {
            quietReloadRef.current = true;
            setReloadKey((key) => key + 1);
        }

        lastPendingRef.current = pendingCount;
    }, [pendingCount]);

    const [search, setSearch] = useState("");
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(12);

    // { type: "approve" | "changes" | "reject", event }
    const [action, setAction] = useState(null);
    const [note, setNote] = useState("");
    const [noteError, setNoteError] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            // Quiet reload keeps the cards on screen
            if (!quietReloadRef.current) setLoading(true);
            quietReloadRef.current = false;

            try {
                const res = await getEventRequests(status);

                if (cancelled) return;

                setEvents(Array.isArray(res?.data?.events) ? res.data.events : []);
                setCounts(res?.data?.counts || {});
            } catch (error) {
                if (cancelled) return;

                setEvents([]);
                showToast(error?.message || "Unable to load event requests.", "error");
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();

        return () => {
            cancelled = true;
        };
    }, [status, reloadKey]);

    const filteredEvents = useMemo(() => {
        const term = search.trim().toLowerCase();

        if (!term) return events;

        return events.filter((event) =>
            [
                event?.title,
                event?.organizer_name,
                event?.event_type_label,
                event?.location,
                event?.city,
                event?.creator?.name,
                event?.creator?.email,
            ]
                .join(" ")
                .toLowerCase()
                .includes(term)
        );
    }, [events, search]);

    const pageCount = Math.ceil(filteredEvents.length / pageSize);

    const currentPageEvents = useMemo(() => {
        const start = pageIndex * pageSize;

        return filteredEvents.slice(start, start + pageSize);
    }, [filteredEvents, pageIndex, pageSize]);

    const tableProps = {
        pageCount,
        pageOptions: Array.from({ length: pageCount }),
        state: { pageIndex, pageSize },
        gotoPage: (page) => setPageIndex(page),
        setPageSize: (size) => {
            setPageSize(size);
            setPageIndex(0);
        },
    };

    const openAction = (type, event) => {
        setAction({ type, event });
        setNote("");
        setNoteError("");
    };

    const closeAction = () => {
        if (saving) return;

        setAction(null);
    };

    const handleConfirm = async () => {
        if (!action) return;

        const config = ACTIONS[action.type];
        const text = note.trim();

        if (config.noteRequired && !text) {
            setNoteError("Please write a note so the seller / broker knows what to fix.");
            return;
        }

        setSaving(true);

        try {
            const res = await config.call(action.event.id, text);

            showToast(res?.message || "Event updated.");
            setAction(null);
            // Moves to another tab: reload list + counts (and sidebar badge)
            setReloadKey((key) => key + 1);
            refreshApprovalCounts();
        } catch (error) {
            showToast(error?.message || "Something went wrong.", "error");
        } finally {
            setSaving(false);
        }
    };

    const actionConfig = action ? ACTIONS[action.type] : null;

    return (
        <div>
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "Event Requests", active: true },
                ]}
                title="Event Requests"
            />

            <p className="mt-1 mb-0 text-sm text-[#62748E]">
                Events posted by sellers and brokers show on the website only after approval.
            </p>

            {/* Status tabs */}
            <div className="mt-4 flex flex-wrap gap-2">
                {TABS.map((tab) => {
                    const active = status === tab.key;

                    return (
                        <button
                            key={tab.key}
                            type="button"
                            onClick={() => {
                                setStatus(tab.key);
                                setSearch("");
                                setPageIndex(0);
                            }}
                            className={`flex h-9 items-center gap-2 rounded-lg px-4 text-sm font-semibold transition
                                ${active
                                    ? "bg-[#E87722] text-white shadow-sm"
                                    : "border border-gray-200 bg-white text-[#1A1F36] hover:border-[#E87722] hover:text-[#E87722]"
                                }`}
                        >
                            {tab.label}
                            <span
                                className={`min-w-[22px] rounded-full px-1.5 text-center text-xs ${active ? "bg-white/25 text-white" : "bg-gray-100 text-[#62748E]"}`}
                            >
                                {counts?.[tab.key] ?? 0}
                            </span>
                        </button>
                    );
                })}
            </div>

            {/* Search */}
            <div className="mt-3 mb-3 relative w-full sm:max-w-sm">
                <FiSearch
                    size={16}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input autoComplete="off" name="search_query"
                    type="search"
                    placeholder="Search by title, organizer, city, seller..."
                    value={search}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        setPageIndex(0);
                    }}
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                />
            </div>

            {loading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {[1, 2, 3, 4].map((key) => (
                        <div key={key} className="animate-pulse overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
                            <div className="h-40 bg-gray-200" />
                            <div className="space-y-3 p-4">
                                <div className="h-4 w-4/5 rounded bg-gray-200" />
                                <div className="h-3 w-2/3 rounded bg-gray-100" />
                                <div className="h-9 rounded bg-gray-100" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : currentPageEvents.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {currentPageEvents.map((event) => {
                        const venue = [event.location, event.city, event.state].filter(Boolean).join(", ");
                        const isPending = event.approval_status === "pending";
                        const time = eventTime(event);

                        return (
                            <div
                                key={event.id}
                                className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
                            >
                                <div className="relative h-40 w-full shrink-0 bg-gray-100">
                                    <img src={event.image || EVENT_FALLBACK_IMAGE} alt={event.title || "Event"} className="h-full w-full object-cover" />

                                    <ApprovalBadge status={event.approval_status} className="absolute left-2.5 top-2.5 shadow" />

                                    {event.event_type_label && (
                                        <span className="absolute right-2.5 top-2.5 max-w-[45%] truncate rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#1A1F36] shadow">
                                            {event.event_type_label}
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-1 flex-col px-4 pt-3 pb-3">
                                    <p className="mb-0 line-clamp-2 text-base font-bold leading-snug text-[#1A1F36]" title={event.title || ""}>
                                        {event.title || "-"}
                                    </p>

                                    {event.organizer_name && (
                                        <p className="mb-0 mt-1 flex items-center gap-1.5 truncate text-[12px] text-[#62748E]" title={event.organizer_name}>
                                            <LuMegaphone size={13} className="shrink-0 text-[#E87722]" />
                                            <span className="truncate">By {event.organizer_name}</span>
                                        </p>
                                    )}

                                    <p className="mb-0 mt-1.5 flex items-center gap-1.5 text-[13px] text-[#62748E]">
                                        <FaRegCalendarAlt size={13} className="shrink-0 text-[#E87722]" />
                                        <span className="truncate">
                                            {formatEventDateRange(event) || "-"}
                                            {time && ` · ${time}`}
                                        </span>
                                    </p>

                                    <p className="mb-0 mt-1.5 flex items-center gap-1.5 text-[13px] text-[#62748E]" title={venue}>
                                        <LuMapPin size={14} className="shrink-0 text-[#E87722]" />
                                        <span className="truncate">{venue || "-"}</span>
                                    </p>

                                    {(event.property || event.agent) && (
                                        <p className="mb-0 mt-1.5 truncate text-[11px] font-medium text-[#E87722]">
                                            {event.property
                                                ? `On property: ${event.property.property_id || event.property.title}`
                                                : `On all properties of ${event.agent.name || event.agent.email}`}
                                        </p>
                                    )}

                                    <p className="mb-0 mt-1.5 flex items-center gap-1.5 text-[12px] text-[#62748E]">
                                        <LuCalendarClock size={14} className="shrink-0 text-[#E87722]" />
                                        {isPending
                                            ? `Submitted ${formatDate(event.submitted_at || event.created_at)}`
                                            : `Reviewed ${formatDate(event.reviewed_at)}${event.reviewer?.name ? ` by ${event.reviewer.name}` : ""}`}
                                    </p>

                                    {event.approval_note && (
                                        <p className="mb-0 mt-2 line-clamp-3 rounded-lg bg-gray-50 px-2.5 py-1.5 text-[12px] text-[#1A1F36]" title={event.approval_note}>
                                            <span className="font-semibold">Note: </span>
                                            {event.approval_note}
                                        </p>
                                    )}

                                    <div className="mt-3 border-t border-gray-100 pt-2">
                                        <p className="mb-0 text-[11px] text-[#62748E]">Added by</p>
                                        <AddedBy creator={event.creator} />
                                    </div>

                                    <div className="mt-auto pt-3">
                                        {canReview && (
                                            <div className="mb-2 grid grid-cols-3 gap-2">
                                                <button
                                                    type="button"
                                                    disabled={event.approval_status === "approved"}
                                                    onClick={() => openAction("approve", event)}
                                                    className="flex h-8 items-center justify-center gap-1 rounded-lg bg-green-600 text-xs font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    <FiCheck size={14} /> Approve
                                                </button>
                                                {canEditEvent ? (
                                                    <NextLink
                                                        href={`/admin/event/update/${event.id}?from=request`}
                                                        className="flex h-8 items-center justify-center gap-1 rounded-lg border border-blue-600 text-xs font-semibold text-blue-700 no-underline transition hover:bg-blue-50"
                                                    >
                                                        <FiEdit3 size={13} /> Edit
                                                    </NextLink>
                                                ) : (
                                                    <button
                                                        type="button"
                                                        disabled={event.approval_status === "changes_requested"}
                                                        onClick={() => openAction("changes", event)}
                                                        className="flex h-8 items-center justify-center gap-1 rounded-lg border border-blue-600 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
                                                    >
                                                        <FiEdit3 size={13} /> Edit
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    disabled={event.approval_status === "rejected"}
                                                    onClick={() => openAction("reject", event)}
                                                    className="flex h-8 items-center justify-center gap-1 rounded-lg border border-red-600 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                                                >
                                                    <FiX size={14} /> Reject
                                                </button>
                                            </div>
                                        )}

                                        {canReview && canEditEvent && event.approval_status !== "changes_requested" && (
                                            <button
                                                type="button"
                                                onClick={() => openAction("changes", event)}
                                                className="mb-2 w-full text-center text-[11px] font-semibold text-blue-700 hover:underline"
                                            >
                                                Ask owner to make changes
                                            </button>
                                        )}

                                        {/* Admin event detail page (images, brochure, all fields) */}
                                        <NextLink
                                            href={`/admin/event/detail/${event.id}`}
                                            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#E87722] text-sm font-semibold text-white no-underline transition hover:bg-[#d96818] hover:text-white"
                                        >
                                            <LuEye size={15} />
                                            View Full Details
                                        </NextLink>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="rounded-xl border border-dashed border-gray-300 bg-white py-14 text-center text-[#62748E]">
                    No {TABS.find((tab) => tab.key === status)?.label.toLowerCase()} event requests
                </div>
            )}

            {!loading && filteredEvents.length > 0 && (
                <div className="mt-4 rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
                    <Pagination
                        tableProps={tableProps}
                        sizePerPageList={[
                            { text: "12", value: 12 },
                            { text: "24", value: 24 },
                            { text: "48", value: 48 },
                        ]}
                    />
                </div>
            )}

            {/* Approve / Request changes / Reject */}
            <Tmodal
                isOpen={Boolean(action)}
                onClose={closeAction}
                title={actionConfig?.title}
                footer={
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={closeAction}
                            disabled={saving}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleConfirm}
                            disabled={saving}
                            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-white ${actionConfig?.buttonClass || ""}`}
                        >
                            {saving ? (
                                <>
                                    <Spinner size="sm" color="white" />
                                    {actionConfig?.busy}
                                </>
                            ) : (
                                actionConfig?.button
                            )}
                        </button>
                    </div>
                }
            >
                <p className="mb-3 text-gray-600">
                    <span className="font-semibold text-gray-900">{action?.event?.title}</span>
                    {action?.event?.creator?.name ? ` by ${action.event.creator.name}` : ""}
                </p>

                {action?.type === "approve" && (
                    <p className="mb-3 text-sm text-[#62748E]">The event will go live on the website right away.</p>
                )}

                <label className="mb-1 block text-sm font-medium text-[#1A1F36]">
                    {actionConfig?.noteLabel}
                    {actionConfig?.noteRequired && <span className="text-red-500"> *</span>}
                </label>
                <textarea
                    rows={4}
                    value={note}
                    maxLength={2000}
                    onChange={(e) => {
                        setNote(e.target.value);
                        setNoteError("");
                    }}
                    className="w-full rounded-lg border border-gray-300 p-2.5 text-sm outline-none focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                    placeholder={actionConfig?.noteRequired ? "e.g. Please add the full venue address and a clear banner image." : ""}
                />
                {noteError && <p className="mb-0 mt-1 text-xs text-red-600">{noteError}</p>}
                <p className="mb-0 mt-1 text-xs text-[#62748E]">The seller / broker gets this in a notification and by email.</p>
            </Tmodal>

        </div>
    );
}
