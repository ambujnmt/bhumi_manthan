"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Spinner } from "@heroui/react";
import { useRouter } from "next/router";
import { FiCheck, FiEdit3, FiSearch, FiX } from "react-icons/fi";
import { FaRegImage } from "react-icons/fa";
import { LuBuilding2, LuCalendarClock, LuEye, LuLayoutGrid, LuMapPin } from "react-icons/lu";
import PageTitle from "../../Breadcrumb/PageTitle";
import Pagination from "../../Pagination/Pagination";
import Tmodal from "../../Tmodal/Tmodal";
import AddedBy from "../AddedBy";
import ApprovalBadge from "../PropertyManagement/ApprovalBadge";
import { showToast } from "../../../store/toast";
import { useAdminPermission } from "../../../utils/adminPermissions";
import {
    approveProjectRequest,
    getProjectRequests,
    rejectProjectRequest,
    requestProjectChanges,
} from "../../../utils/adminFetchApi";
import useApprovalCounts, { refreshApprovalCounts } from "../../../utils/approvalCounts";

const TABS = [
    { key: "pending", label: "Pending" },
    { key: "changes_requested", label: "Changes Requested" },
    { key: "rejected", label: "Rejected" },
    { key: "approved", label: "Approved" },
];

// Modal text per action
const ACTIONS = {
    approve: {
        title: "Approve Project",
        button: "Approve",
        busy: "Approving...",
        noteLabel: "Note for seller / broker (optional)",
        noteRequired: false,
        buttonClass: "bg-green-600 hover:bg-green-700",
        call: approveProjectRequest,
    },
    changes: {
        title: "Request Changes",
        button: "Send Request",
        busy: "Sending...",
        noteLabel: "What should be changed?",
        noteRequired: true,
        buttonClass: "bg-blue-600 hover:bg-blue-700",
        call: requestProjectChanges,
    },
    reject: {
        title: "Reject Project",
        button: "Reject",
        busy: "Rejecting...",
        noteLabel: "Reason for rejection",
        noteRequired: true,
        buttonClass: "bg-red-600 hover:bg-red-700",
        call: rejectProjectRequest,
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

const formatPrice = (value) => {
    const amount = Number(value);

    if (!amount) return "";
    if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2).replace(/\.00$/, "")} Cr`;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(2).replace(/\.00$/, "")} L`;

    return `₹${amount.toLocaleString("en-IN")}`;
};

const projectPrice = (project) =>
    project?.price_label || (project?.starting_price ? `${formatPrice(project.starting_price)} onwards` : "");

export default function Listing() {
    const can = useAdminPermission();
    const canReview = can("project_requests.edit");
    const canEditProject = can("projects.edit");
    const router = useRouter();

    const [status, setStatus] = useState("pending");
    const [projects, setProjects] = useState([]);
    const [counts, setCounts] = useState({});
    const [loading, setLoading] = useState(true);
    const [reloadKey, setReloadKey] = useState(0);

    // New request / review elsewhere (sidebar count changed): reload the list quietly, no loader
    const pendingCount = useApprovalCounts()?.project_requests;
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

    // { type: "approve" | "changes" | "reject", project }
    const [action, setAction] = useState(null);
    const [note, setNote] = useState("");
    const [noteError, setNoteError] = useState("");
    const [saving, setSaving] = useState(false);

    // Full details modal
    const [viewProject, setViewProject] = useState(null);

    useEffect(() => {
        let cancelled = false;

        const load = async () => {
            // Quiet reload keeps the cards on screen
            if (!quietReloadRef.current) setLoading(true);
            quietReloadRef.current = false;

            try {
                const res = await getProjectRequests(status);

                if (cancelled) return;

                setProjects(Array.isArray(res?.data?.projects) ? res.data.projects : []);
                setCounts(res?.data?.counts || {});
            } catch (error) {
                if (cancelled) return;

                setProjects([]);
                showToast(error?.message || "Unable to load project requests.", "error");
            } finally {
                if (!cancelled) setLoading(false);
            }
        };

        load();

        return () => {
            cancelled = true;
        };
    }, [status, reloadKey]);

    const filteredProjects = useMemo(() => {
        const term = search.trim().toLowerCase();

        if (!term) return projects;

        return projects.filter((project) =>
            [
                project?.name,
                project?.builder_name,
                project?.location,
                project?.city,
                project?.configuration,
                project?.creator?.name,
                project?.creator?.email,
            ]
                .join(" ")
                .toLowerCase()
                .includes(term)
        );
    }, [projects, search]);

    const pageCount = Math.ceil(filteredProjects.length / pageSize);

    const currentPageProjects = useMemo(() => {
        const start = pageIndex * pageSize;

        return filteredProjects.slice(start, start + pageSize);
    }, [filteredProjects, pageIndex, pageSize]);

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

    const openAction = (type, project) => {
        setViewProject(null);
        setAction({ type, project });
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
            const res = await config.call(action.project.id, text);

            showToast(res?.message || "Project updated.");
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

    const reviewButtons = (project) => (
        <div className="grid grid-cols-3 gap-2">
            <button
                type="button"
                disabled={project.approval_status === "approved"}
                onClick={() => openAction("approve", project)}
                className="flex h-8 items-center justify-center gap-1 rounded-lg bg-green-600 text-xs font-semibold text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-40"
            >
                <FiCheck size={14} /> Approve
            </button>
            {/* Opens the project edit form (owner / created_by stays the same), back here after save */}
            <button
                type="button"
                disabled={!canEditProject}
                title={canEditProject ? "Edit this project" : "No permission to edit projects"}
                onClick={() => router.push(`/admin/project/projectList?edit=${project.id}&from=request`)}
                className="flex h-8 items-center justify-center gap-1 rounded-lg border border-blue-600 text-xs font-semibold text-blue-700 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
                <FiEdit3 size={13} /> Edit
            </button>
            <button
                type="button"
                disabled={project.approval_status === "rejected"}
                onClick={() => openAction("reject", project)}
                className="flex h-8 items-center justify-center gap-1 rounded-lg border border-red-600 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
                <FiX size={14} /> Reject
            </button>
        </div>
    );

    return (
        <div>
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "Project Requests", active: true },
                ]}
                title="Project Requests"
            />

            <p className="mt-1 mb-0 text-sm text-[#62748E]">
                Projects added by sellers and brokers show on the website only after approval.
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
                    placeholder="Search by name, builder, city, seller..."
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
            ) : currentPageProjects.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {currentPageProjects.map((project) => {
                        const address = [project.location, project.city, project.state].filter(Boolean).join(", ");
                        const isPending = project.approval_status === "pending";
                        const price = projectPrice(project);

                        return (
                            <div
                                key={project.id}
                                className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
                            >
                                <div className="relative h-40 w-full shrink-0 bg-gray-100">
                                    {project.image ? (
                                        <img src={project.image} alt={project.name || "Project"} className="h-full w-full object-cover" />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center text-gray-300">
                                            <FaRegImage size={36} />
                                        </div>
                                    )}

                                    <ApprovalBadge status={project.approval_status} className="absolute left-2.5 top-2.5 shadow" />

                                    {project.launch_status && (
                                        <span className="absolute right-2.5 top-2.5 max-w-[40%] truncate rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#1A1F36] shadow">
                                            {project.launch_status}
                                        </span>
                                    )}
                                </div>

                                <div className="flex flex-1 flex-col px-4 pt-3 pb-3">
                                    <p className="mb-0 truncate text-base font-bold text-[#1A1F36]" title={price}>
                                        {price || "Price on request"}
                                    </p>

                                    {project.builder_name && (
                                        <p className="mb-0 mt-1 truncate text-[10px] font-semibold uppercase tracking-wide text-[#62748E]">
                                            {project.builder_name}
                                        </p>
                                    )}

                                    <p className="mb-0 mt-0.5 flex items-center gap-1.5 text-sm font-medium text-[#001737]" title={project.name || ""}>
                                        <LuBuilding2 size={14} className="shrink-0 text-[#E87722]" />
                                        <span className="truncate">{project.name || "-"}</span>
                                    </p>

                                    <p className="mb-0 mt-1.5 flex items-center gap-1.5 text-[13px] text-[#62748E]" title={address}>
                                        <LuMapPin size={14} className="shrink-0 text-[#E87722]" />
                                        <span className="truncate">{address || "-"}</span>
                                    </p>

                                    {project.configuration && (
                                        <p className="mb-0 mt-1.5 flex items-center gap-1.5 text-[13px] text-[#62748E]" title={project.configuration}>
                                            <LuLayoutGrid size={14} className="shrink-0 text-[#62748E]" />
                                            <span className="truncate">{project.configuration}</span>
                                        </p>
                                    )}

                                    <p className="mb-0 mt-1.5 flex items-center gap-1.5 text-[12px] text-[#62748E]">
                                        <LuCalendarClock size={14} className="shrink-0 text-[#E87722]" />
                                        {isPending
                                            ? `Submitted ${formatDate(project.submitted_at || project.created_at)}`
                                            : `Reviewed ${formatDate(project.reviewed_at)}${project.reviewer?.name ? ` by ${project.reviewer.name}` : ""}`}
                                    </p>

                                    {project.approval_note && (
                                        <p className="mb-0 mt-2 line-clamp-3 rounded-lg bg-gray-50 px-2.5 py-1.5 text-[12px] text-[#1A1F36]" title={project.approval_note}>
                                            <span className="font-semibold">Note: </span>
                                            {project.approval_note}
                                        </p>
                                    )}

                                    <div className="mt-3 border-t border-gray-100 pt-2">
                                        <p className="mb-0 text-[11px] text-[#62748E]">Added by</p>
                                        <AddedBy creator={project.creator} />
                                    </div>

                                    <div className="mt-auto pt-3">
                                        {canReview && <div className="mb-2">{reviewButtons(project)}</div>}

                                        {/* Old flow: send a note to the owner asking them to change it */}
                                        {canReview && project.approval_status !== "changes_requested" && (
                                            <button
                                                type="button"
                                                onClick={() => openAction("changes", project)}
                                                className="mb-2 w-full text-center text-[11px] font-semibold text-blue-700 hover:underline"
                                            >
                                                Ask owner to make changes
                                            </button>
                                        )}

                                        <button
                                            type="button"
                                            onClick={() => setViewProject(project)}
                                            className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#E87722] text-sm font-semibold text-white transition hover:bg-[#d96818]"
                                        >
                                            <LuEye size={15} />
                                            View Full Details
                                        </button>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="rounded-xl border border-dashed border-gray-300 bg-white py-14 text-center text-[#62748E]">
                    No {TABS.find((tab) => tab.key === status)?.label.toLowerCase()} project requests
                </div>
            )}

            {!loading && filteredProjects.length > 0 && (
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

            {/* Full details */}
            <Tmodal
                isOpen={Boolean(viewProject)}
                onClose={() => setViewProject(null)}
                size="2xl"
                title={viewProject?.name || "Project"}
                footer={canReview && viewProject ? reviewButtons(viewProject) : null}
            >
                {viewProject && (
                    <div className="space-y-3 text-sm text-[#1A1F36]">
                        {viewProject.image && (
                            <img src={viewProject.image} alt={viewProject.name || "Project"} className="h-56 w-full rounded-lg object-cover" />
                        )}

                        {viewProject.gallery_images?.length > 0 && (
                            <div className="flex gap-2 overflow-x-auto">
                                {viewProject.gallery_images.map((src) => (
                                    <img key={src} src={src} alt="" className="h-16 w-24 shrink-0 rounded-md object-cover" />
                                ))}
                            </div>
                        )}

                        <ApprovalBadge status={viewProject.approval_status} />

                        <dl className="grid grid-cols-1 gap-x-4 gap-y-2 sm:grid-cols-2">
                            {[
                                ["Builder", viewProject.builder_name],
                                ["Price", projectPrice(viewProject)],
                                ["Configuration", viewProject.configuration],
                                ["Launch Status", viewProject.launch_status],
                                ["Location", viewProject.location],
                                ["City / State", [viewProject.city, viewProject.state].filter(Boolean).join(", ")],
                                ["Link", viewProject.link],
                                ["Submitted", formatDate(viewProject.submitted_at || viewProject.created_at)],
                            ].map(([label, value]) => (
                                <div key={label}>
                                    <dt className="text-[11px] font-semibold uppercase tracking-wide text-[#62748E]">{label}</dt>
                                    <dd className="mb-0 break-words">{value || "-"}</dd>
                                </div>
                            ))}
                        </dl>

                        {viewProject.description && (
                            <div>
                                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-[#62748E]">Description</p>
                                <p className="mb-0 whitespace-pre-line">{viewProject.description}</p>
                            </div>
                        )}

                        {viewProject.approval_note && (
                            <p className="mb-0 rounded-lg bg-gray-50 px-2.5 py-1.5 text-[12px]">
                                <span className="font-semibold">Note: </span>
                                {viewProject.approval_note}
                            </p>
                        )}

                        <div className="border-t border-gray-100 pt-2">
                            <p className="mb-0 text-[11px] text-[#62748E]">Added by</p>
                            <AddedBy creator={viewProject.creator} />
                        </div>
                    </div>
                )}
            </Tmodal>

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
                    <span className="font-semibold text-gray-900">{action?.project?.name}</span>
                    {action?.project?.creator?.name ? ` by ${action.project.creator.name}` : ""}
                </p>

                {action?.type === "approve" && (
                    <p className="mb-3 text-sm text-[#62748E]">The project will go live on the website right away.</p>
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
                    placeholder={actionConfig?.noteRequired ? "e.g. Please upload clear photos and add the RERA number." : ""}
                />
                {noteError && <p className="mb-0 mt-1 text-xs text-red-600">{noteError}</p>}
                <p className="mb-0 mt-1 text-xs text-[#62748E]">The seller / broker gets this in a notification and by email.</p>
            </Tmodal>
        </div>
    );
}
