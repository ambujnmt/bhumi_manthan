"use client";

import React, { useEffect, useState } from "react";
import { FaRegImage } from "react-icons/fa";
import { FiExternalLink } from "react-icons/fi";
import { LuMapPin } from "react-icons/lu";
import Tmodal from "../../Tmodal/Tmodal";
import AddedBy from "../AddedBy";
import ApprovalBadge from "../PropertyManagement/ApprovalBadge";
import { getAdminProjectDetail } from "../../../utils/adminFetchApi";

const LEAD_STATUSES = [
    { key: "new", label: "New", className: "bg-blue-50 text-blue-700" },
    { key: "contacted", label: "Contacted", className: "bg-yellow-50 text-yellow-800" },
    { key: "interested", label: "Interested", className: "bg-green-50 text-green-700" },
    { key: "closed", label: "Closed", className: "bg-gray-200 text-gray-700" },
    { key: "not_interested", label: "Not Interested", className: "bg-red-50 text-red-700" },
];

const formatDate = (date) =>
    date
        ? new Date(date).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" })
        : null;

const number = (value) => Number(value || 0).toLocaleString("en-IN");

const Heading = ({ children }) => (
    <h3 className="mb-[10px] mt-[24px] flex items-center gap-2 text-base font-bold text-[#001737]">
        <span className="h-[18px] w-1 rounded-full bg-[#E87722]" />
        {children}
    </h3>
);

const Tile = ({ label, value, note }) => (
    <div className="min-w-0 rounded-xl bg-[#F6F8FC] p-[10px] sm:p-[14px]">
        <p className="mb-0 text-[13px] text-[#62748E]">{label}</p>
        <p className="mb-0 mt-1 text-2xl font-bold leading-tight text-[#001737]">{number(value)}</p>
        {note && <p className="mb-0 mt-1 text-xs text-[#62748E]">{note}</p>}
    </div>
);

const Performance = ({ data }) => {
    const statuses = LEAD_STATUSES.filter(({ key }) => data.lead_statuses?.[key] > 0);

    return (
        <>
            <div className="grid grid-cols-3 gap-2 sm:gap-[10px]">
                <Tile label="Enquiries" value={data.enquiries?.total} note="All time" />
                <Tile label="Recent" value={data.enquiries?.recent} note={`Last ${data.recent_days} days`} />
                <Tile label="Unique Buyers" value={data.unique_buyers} note="By phone number" />
            </div>

            {statuses.length > 0 && (
                <div className="mt-[12px] flex flex-wrap items-center gap-2">
                    <span className="text-[13px] text-[#62748E]">Lead status:</span>
                    {statuses.map(({ key, label, className }) => (
                        <span key={key} className={`rounded-full px-[10px] py-1 text-xs font-semibold ${className}`}>
                            {label}: {number(data.lead_statuses[key])}
                        </span>
                    ))}
                </div>
            )}

            <p className="mb-0 mt-[12px] text-[13px] text-[#62748E]">
                {data.last_enquiry_at ? `Last enquiry: ${formatDate(data.last_enquiry_at)}` : "No enquiry on this project yet."}
            </p>
        </>
    );
};

/**
 * Project detail + performance (Project List "View")
 * project: row of the list, shows right away; the API adds the performance. null = closed
 */
export default function DetailModal({ project: listProject, onClose, onEdit, priceText }) {
    // Keeps the content while the modal closes
    const [project, setProject] = useState(null);
    const [performance, setPerformance] = useState(null);
    const [status, setStatus] = useState("loading"); // loading | ready | error

    const id = listProject?.id;

    useEffect(() => {
        if (!id) return;

        let cancelled = false;

        setProject(listProject);
        setPerformance(null);
        setStatus("loading");

        getAdminProjectDetail(id)
            .then((res) => {
                if (cancelled) return;
                if (res?.data?.project) setProject(res.data.project);
                setPerformance(res?.data?.performance || null);
                setStatus(res?.data?.performance ? "ready" : "error");
            })
            .catch(() => {
                if (!cancelled) setStatus("error");
            });

        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    const data = project || listProject || {};
    const place = [data.location, data.city, data.state].filter(Boolean).join(", ");
    const hasLink = /^https?:\/\//i.test(data.link || "");

    const details = [
        ["Builder", data.builder_name],
        ["Configuration", data.configuration],
        ["Launch Status", data.launch_status],
        ["Display Order", data.sort_order],
        ["Added On", formatDate(data.created_at)],
        ["Last Updated", formatDate(data.updated_at)],
    ].filter(([, value]) => value !== null && value !== undefined && value !== "");

    return (
        <Tmodal
            isOpen={Boolean(listProject)}
            onClose={onClose}
            size="3xl"
            title="Project Detail"
            footer={
                <div className="flex flex-wrap justify-end gap-[10px]">
                    {onEdit && (
                        <button
                            type="button"
                            onClick={() => onEdit(data)}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-[#001737] hover:bg-gray-50"
                        >
                            Edit
                        </button>
                    )}
                    {data.is_active ? (
                        <a
                            href={`/web/project/projectDetail/${encodeURIComponent(data.slug || data.id)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 rounded-lg bg-[#E87722] px-4 py-2 text-sm font-semibold text-white no-underline hover:bg-[#d96818] hover:text-white"
                        >
                            View on Website <FiExternalLink size={14} />
                        </a>
                    ) : (
                        <span className="rounded-lg bg-gray-100 px-4 py-2 text-sm text-[#62748E]">Not shown on the website</span>
                    )}
                </div>
            }
        >
            <div className="pb-2">
                <div className="grid gap-[20px] sm:grid-cols-[260px_1fr]">
                    <div className="relative h-[190px] overflow-hidden rounded-xl bg-gray-100">
                        {data.image ? (
                            <img src={data.image} alt={data.name || "Project"} className="h-full w-full object-cover" />
                        ) : (
                            <div className="flex h-full items-center justify-center text-gray-300">
                                <FaRegImage size={36} />
                            </div>
                        )}
                    </div>

                    <div className="min-w-0">
                        <h2 className="mb-0 break-words text-[22px] font-bold leading-snug text-[#001737]">{data.name || "-"}</h2>
                        {place && (
                            <p className="mb-0 mt-[6px] flex items-start gap-1.5 text-sm text-[#62748E]">
                                <LuMapPin size={15} className="mt-[3px] shrink-0 text-[#E87722]" />
                                {place}
                            </p>
                        )}
                        <p className="mb-0 mt-[12px] text-xl font-bold text-[#001737]">{priceText(data) || "Price on request"}</p>

                        <div className="mt-[12px] flex flex-wrap items-center gap-2">
                            <span className={`rounded-full px-[10px] py-1 text-xs font-semibold ${data.is_active ? "bg-green-50 text-green-700" : "bg-red-50 text-red-700"}`}>
                                {data.is_active ? "Active" : "Inactive"}
                            </span>
                            {data.approval_status && data.approval_status !== "approved" && <ApprovalBadge status={data.approval_status} />}
                        </div>
                        {data.approval_note && data.approval_status !== "approved" && (
                            <p className="mb-0 mt-2 rounded-lg bg-gray-50 px-[10px] py-2 text-[13px] text-[#1A1F36]">
                                <span className="font-semibold">Admin note: </span>
                                {data.approval_note}
                            </p>
                        )}
                    </div>
                </div>

                <Heading>Performance</Heading>
                {status === "loading" && (
                    <div className="grid animate-pulse grid-cols-3 gap-2 sm:gap-[10px]" aria-label="Loading performance">
                        {[1, 2, 3].map((item) => <div key={item} className="h-[92px] rounded-xl bg-gray-100" />)}
                    </div>
                )}
                {status === "error" && <p className="mb-0 text-sm text-[#62748E]">Performance could not be loaded.</p>}
                {status === "ready" && performance && <Performance data={performance} />}

                <Heading>Details</Heading>
                <div className="grid grid-cols-2 gap-x-[20px] gap-y-[14px] sm:grid-cols-3">
                    {details.map(([label, value]) => (
                        <div key={label} className="min-w-0">
                            <p className="mb-0 text-[13px] text-[#62748E]">{label}</p>
                            <p className="mb-0 mt-[2px] break-words text-sm font-semibold text-[#1A1F36]">{value}</p>
                        </div>
                    ))}
                    <div className="min-w-0">
                        <p className="mb-0 text-[13px] text-[#62748E]">Added By</p>
                        <AddedBy creator={data.creator} />
                    </div>
                </div>

                {hasLink && (
                    <p className="mb-0 mt-[14px] break-all text-sm">
                        <span className="text-[#62748E]">Link: </span>
                        <a href={data.link} target="_blank" rel="noopener noreferrer" className="text-[#C2570C]">{data.link}</a>
                    </p>
                )}

                {data.description && (
                    <>
                        <Heading>Description</Heading>
                        <p className="mb-0 whitespace-pre-line break-words text-sm leading-6 text-[#4B5A73]">{data.description}</p>
                    </>
                )}

                {data.gallery_images?.length > 0 && (
                    <>
                        <Heading>Photos</Heading>
                        <div className="grid grid-cols-2 gap-[10px] sm:grid-cols-4">
                            {data.gallery_images.map((image, index) => (
                                <img key={image} src={image} alt={`${data.name} ${index + 1}`} loading="lazy" className="h-[100px] w-full rounded-lg object-cover" />
                            ))}
                        </div>
                    </>
                )}
            </div>
        </Tmodal>
    );
}
