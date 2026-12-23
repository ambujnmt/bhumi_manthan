"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Link, Spinner, Tooltip } from "@heroui/react";
import { FaRegTrashCan, FaWhatsapp } from "react-icons/fa6";
import { FiClock, FiDownload, FiMail, FiMapPin, FiPhone, FiSearch } from "react-icons/fi";
import PageTitle from "../../Breadcrumb/PageTitle";
import Pagination from "../../Pagination/Pagination";
import Tmodal from "../../Tmodal/Tmodal";
import { actionButtonClass } from "../actionButtonClass";
import { AiOutlineEye } from "react-icons/ai";
import { showToast } from "../../../store/toast";
import { useAdminPermission } from "../../../utils/adminPermissions";
import { deleteLead, downloadLeads, getAdminLeads, getLeadSaleOptions, updateAllLeadStatus, updateLeadStatus } from "../../../utils/adminFetchApi";
import useAdminPagedList from "../../../utils/useAdminPagedList";
import { useUser } from "../../../context/UserContext";
import SellLeadModal from "./SellLeadModal";
import StatusMenu, { STATUS_KEYS, StatusPill, statusLabel } from "./StatusMenu";
import SearchableSelect from "../PropertyManagement/SearchableSelect";
import { getStates } from "../../../utils/fetchApi";
import { refreshApprovalCounts } from "../../../utils/approvalCounts";
import DownloadSellModal, { DownloadHistoryModal } from "./DownloadSellModal";

// Lead type tabs
// span = share of the 12 column tab row (mobile, md and up); 2 + 2 + 2 + 4 + 2 = 12
const TYPE_TABS = [
    { key: "all", label: "All", span: "col-span-4 md:col-span-2" },
    { key: "profile", label: "Get Number", span: "col-span-4 md:col-span-2" },
    { key: "property", label: "Property", span: "col-span-4 md:col-span-2" },
    { key: "property_get_number", label: "Property Get Number", span: "col-span-8 md:col-span-4" },
    { key: "project", label: "Project", span: "col-span-4 md:col-span-2" },
];

const TYPE_BADGES = {
    profile: { label: "Get Number", className: "bg-orange-50 text-[#C2410C]" },
    property: { label: "Property", className: "bg-blue-50 text-blue-700" },
    project: { label: "Project", className: "bg-purple-50 text-purple-700" },
    property_get_number: { label: "Property Get Number", className: "bg-teal-50 text-teal-700" },
};

// Property detail "Get Number" leads show the property like property enquiries
const isPropertyLead = (type) => type === "property" || type === "property_get_number";

// Location + kind of what the lead is for (property, else project; Get Number leads have none)
const leadInfo = (lead) => {
    const place = lead.property || lead.project || null;

    return {
        state: place?.state || "",
        city: place?.city || "",
        // Residential / Commercial / Rental, or "Project"
        category: lead.property?.category || (lead.project ? "Project" : ""),
        // Apartment / Shop / Office ...
        propertyType: lead.property?.property_type || "",
        // Sale / Rent / Lease
        listingType: lead.property?.listing_type || "",
    };
};

// "Noida, Uttar Pradesh"
const placeLabel = (lead) => {
    const info = leadInfo(lead);
    return [info.city, info.state].filter(Boolean).join(", ");
};

// "Commercial · Shop · For Rent"
const kindLabel = (lead) => {
    const info = leadInfo(lead);
    return [info.category, info.propertyType, info.listingType && `For ${info.listingType}`].filter(Boolean).join(" · ");
};

// Sorted unique non-empty values
const uniqueSorted = (values) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b));

// Same place name? ("noida" = "Noida ")
const samePlace = (a, b) => String(a || "").trim().toLowerCase() === String(b || "").trim().toLowerCase();

// Names from several lists, each once (case ignored), A-Z
const mergeNames = (values) => {
    const map = new Map();
    values.filter(Boolean).forEach((value) => {
        const key = String(value).trim().toLowerCase();
        if (key && !map.has(key)) map.set(key, String(value).trim());
    });
    return [...map.values()].sort((a, b) => a.localeCompare(b));
};

const formatDay = (value) =>
    value ? new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";

const formatTime = (value) =>
    value ? new Date(value).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "";

const formatINR = (value) => `₹${(Number(value) || 0).toLocaleString("en-IN")}`;

// wa.me needs country code: 10-digit Indian numbers get 91
const whatsappLink = (phone) => {
    const digits = String(phone || "").replace(/\D/g, "");
    return `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}`;
};

function TypeBadge({ type }) {
    const badge = TYPE_BADGES[type];

    if (!badge) return null;

    return <span className={`inline-block shrink-0 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-semibold ${badge.className}`}>{badge.label}</span>;
}

// What the lead is about: seller / broker, property or project
function LeadTarget({ lead, full = false }) {
    const titleClass = full ? "text-sm font-medium text-[#1A1F36]" : "block truncate text-sm font-medium text-[#1A1F36]";

    let title;
    let sub = null;

    if (lead.lead_type === "profile") {
        title = <p className={`mb-0 ${titleClass}`} title={lead.agent?.name}>{lead.agent?.name || "-"}</p>;
        // Only a seller / broker account is worth showing (admin-listed agents show no role)
        if (["seller", "broker"].includes(lead.agent?.role)) sub = lead.agent.role.charAt(0).toUpperCase() + lead.agent.role.slice(1);
    } else if (isPropertyLead(lead.lead_type)) {
        // List shows only the Property ID (opens the property); the name is in the detail popup
        const label = full ? lead.property?.title : lead.property?.property_id || `Property #${lead.property?.id}`;

        title = lead.property ? (
            <Link
                href={`/admin/propertyManagement/propertyDetail/${lead.property.id}`}
                className={`${titleClass} hover:text-[#E87722] ${full ? "" : "font-mono"}`}
                title={full ? lead.property.title : "Open property"}
            >
                {label}
            </Link>
        ) : (
            <p className="mb-0 text-sm text-[#94A3B8]">Property removed</p>
        );
        sub = full
            ? [lead.property?.property_id, placeLabel(lead)].filter(Boolean).join(" · ")
            : placeLabel(lead);
    } else {
        title = <p className={`mb-0 ${titleClass}`} title={lead.project?.name}>{lead.project?.name || "Project removed"}</p>;
        sub = placeLabel(lead);
    }

    return (
        <div className="min-w-0 leading-tight">
            <TypeBadge type={lead.lead_type} />
            <div className="mt-1">{title}</div>
            {sub && <p className="mb-0 mt-0.5 truncate text-xs text-[#62748E]">{sub}</p>}
            {kindLabel(lead) && <p className="mb-0 mt-0.5 truncate text-[11px] font-semibold text-[#E87722]">{kindLabel(lead)}</p>}
        </div>
    );
}

// List cell: badge + target on one line, ID / city + sale info below (no property name)
function LeadForCell({ lead, badge }) {
    let target;
    let sub = null;

    if (lead.lead_type === "profile") {
        target = <span className="truncate font-medium text-[#1A1F36]">{lead.agent?.name || "-"}</span>;
        if (["seller", "broker"].includes(lead.agent?.role)) sub = lead.agent.role.charAt(0).toUpperCase() + lead.agent.role.slice(1);
    } else if (isPropertyLead(lead.lead_type)) {
        target = lead.property ? (
            <Link
                href={`/admin/propertyManagement/propertyDetail/${lead.property.id}`}
                className="font-mono text-[13px] font-medium text-[#1A1F36] hover:text-[#E87722]"
                title="Open property"
            >
                {lead.property.property_id || `#${lead.property.id}`}
            </Link>
        ) : (
            <span className="text-[#94A3B8]">Property removed</span>
        );
        sub = placeLabel(lead);
    } else {
        target = <span className="truncate font-medium text-[#1A1F36]">{lead.project?.name || "Project removed"}</span>;
        sub = placeLabel(lead);
    }

    return (
        <div className="min-w-0 leading-tight">
            <div className="flex min-w-0 items-center gap-2">
                <TypeBadge type={lead.lead_type} />
                {target}
            </div>
            {(sub || badge || kindLabel(lead) || lead.data_sold?.length > 0) && (
                <div className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[#62748E]">
                    {/* City (property / project) or seller / broker role, as a badge */}
                    {sub && (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-[#283A86]">
                            {lead.lead_type !== "profile" && <FiMapPin size={10} className="shrink-0 text-[#E87722]" />}
                            {sub}
                        </span>
                    )}
                    {/* Data sold in downloads: "Sold to Rahul Estates +1" */}
                    {lead.data_sold?.length > 0 && (
                        <span
                            className="whitespace-nowrap rounded bg-purple-50 px-1.5 py-0.5 text-[11px] font-semibold text-purple-700"
                            title={lead.data_sold.map((item) => `${item.buyer_name} (${item.export_no})`).join("\n")}
                        >
                            Sold to {lead.data_sold[0].buyer_name}
                            {lead.data_sold.length > 1 ? ` +${lead.data_sold.length - 1}` : ""}
                        </span>
                    )}
                    {/* Residential / Commercial / Rental · Apartment / Shop ... · For Sale / Rent */}
                    {kindLabel(lead) && (
                        <span className="whitespace-nowrap rounded bg-orange-50 px-1.5 py-0.5 text-[11px] font-semibold text-[#E87722]">
                            {kindLabel(lead)}
                        </span>
                    )}
                    {badge}
                </div>
            )}
        </div>
    );
}

function StatTile({ label, value, sub }) {
    return (
        <div className="rounded-xl border border-gray-100 bg-white px-4 py-3 shadow-sm">
            <p className="mb-0.5 text-xs font-medium text-[#62748E]">{label}</p>
            <p className="mb-0 text-xl font-bold tabular-nums text-[#1A1F36]">{value}</p>
            {sub && <p className="mb-0 text-[11px] text-[#94A3B8]">{sub}</p>}
        </div>
    );
}

// Same empty list on every render (useMemo)
const NO_ROWS = [];

export default function Listing() {
    const can = useAdminPermission();
    const canEdit = can("leads.edit");
    const canDelete = can("leads.delete");

    const [savingId, setSavingId] = useState(null);

    const [type, setType] = useState("all");
    const [statusFilter, setStatusFilter] = useState("");
    // Received date: all | today | month | year | custom (fromDate / toDate)
    const [period, setPeriod] = useState("all");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [downloading, setDownloading] = useState("");
    // One row per mobile number (list + download)
    const [uniqueOnly, setUniqueOnly] = useState(false);

    // Location / property filters: state, city, category (Residential / Commercial / Rental / Project),
    // type (Apartment / Shop / Office ...), Sale / Rent / Lease
    const [stateFilter, setStateFilter] = useState("");
    const [cityFilter, setCityFilter] = useState("");
    const [categoryFilter, setCategoryFilter] = useState("");
    const [propertyTypeFilter, setPropertyTypeFilter] = useState("");
    const [listingFilter, setListingFilter] = useState("");

    // Leads data sold as downloads: "" | sold | unsold
    const [soldFilter, setSoldFilter] = useState("");
    // Download modal ("csv" | "xlsx") + Download History
    const [dlFormat, setDlFormat] = useState("");
    const [historyOpen, setHistoryOpen] = useState(false);

    // Filters of the list and of the download (search is added separately)
    const filters = {
        type,
        status: statusFilter,
        period,
        from: period === "custom" ? fromDate : "",
        to: period === "custom" ? toDate : "",
        unique: uniqueOnly ? 1 : "",
        state: stateFilter,
        city: cityFilter,
        category: categoryFilter,
        property_type: propertyTypeFilter,
        listing_type: listingFilter,
        data_sold: soldFilter,
    };

    // Leads of the current page. Filters, search, counts and "unique" are done by the API.
    const {
        items: leads,
        setItems: setLeads,
        result,
        loading,
        total,
        search,
        setSearch,
        appliedSearch,
        reload,
        paginationProps,
    } = useAdminPagedList(
        async ({ search: q, ...page }) => {
            const { leads: items, ...data } = (await getAdminLeads({ ...page, ...filters, q }))?.data || {};
            return { ...data, items };
        },
        {
            filterKey: JSON.stringify(filters),
            onError: (error) => showToast(error?.message || "Unable to load leads.", "error"),
        }
    );

    const statuses = result?.statuses || STATUS_KEYS;
    const categories = result?.categories || NO_ROWS;
    const listingTypes = result?.listing_types || NO_ROWS;
    // States / cities / types found in all leads (filter options)
    const places = result?.places || NO_ROWS;
    // Type tab counts follow the date filter
    const typeCounts = result?.type_counts || {};
    // Headline counts: total / today / this month / this year
    const stats = result?.counts || {};

    const placeFiltersOn = Boolean(stateFilter || cityFilter || categoryFilter || propertyTypeFilter || listingFilter || soldFilter);

    const clearPlaceFilters = () => {
        setStateFilter("");
        setCityFilter("");
        setCategoryFilter("");
        setPropertyTypeFilter("");
        setListingFilter("");
        setSoldFilter("");
    };

    // Export filters = exactly what the page shows
    const exportParams = () => ({
        ...filters,
        q: appliedSearch,
        // Leads received after this list was loaded stay out of the file
        max_id: result?.max_id,
    });

    // CSV / Excel of exactly what the filters show. Admin / staff who sell leads get the
    // "Selling this data to ..." form first; others download at once.
    const handleDownload = async (format) => {
        if (canSell) {
            setDlFormat(format);
            return;
        }

        setDownloading(format);

        try {
            const fileName = await downloadLeads({ ...exportParams(), format });
            showToast(`Downloaded ${fileName}`);
        } catch (error) {
            showToast(error?.message || "Download failed. Please try again.", "error");
        } finally {
            setDownloading("");
        }
    };

    const [viewLead, setViewLead] = useState(null);
    // Lead Details: first 3 "Data Sold To" entries, the rest behind "Show all" (no scrollbar)
    const [showAllSold, setShowAllSold] = useState(false);
    useEffect(() => setShowAllSold(false), [viewLead?.id]);
    const [deleteTarget, setDeleteTarget] = useState(null);
    const [deleting, setDeleting] = useState(false);

    // Selling leads: super admin / staff with lead_sales.create (never seller / broker)
    const { user } = useUser();
    const isOwnerPanel = ["seller", "broker"].includes(user?.role);
    const canSell = !isOwnerPanel && can("lead_sales.create");
    const [saleOptions, setSaleOptions] = useState(null);
    const [sellTarget, setSellTarget] = useState(null);

    useEffect(() => {
        if (!canSell) return;

        getLeadSaleOptions()
            .then((res) => setSaleOptions(res?.data || null))
            .catch(() => setSaleOptions(null));
    }, [canSell]);

    // All states & cities of India (States & Cities master list) + any extra names found in the leads
    const [stateList, setStateList] = useState([]);

    useEffect(() => {
        let cancelled = false;
        getStates(true, true)
            .then((res) => {
                const list = res?.data?.states || res?.data || [];
                if (!cancelled && Array.isArray(list)) setStateList(list);
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

    // Filter options (searchable): states / cities; categories + types from Property Categories
    const stateOptions = useMemo(
        () => mergeNames([...stateList.map((item) => item.name), ...places.map((place) => place.state)]),
        [stateList, places]
    );
    // Cities follow the chosen state (all cities when no state is chosen)
    const cityOptions = useMemo(
        () => mergeNames([
            ...stateList
                .filter((item) => !stateFilter || samePlace(item.name, stateFilter))
                .flatMap((item) => (item.cities || []).map((cityItem) => cityItem.name)),
            ...places.filter((place) => !stateFilter || samePlace(place.state, stateFilter)).map((place) => place.city),
        ]),
        [stateList, places, stateFilter]
    );
    // Types of the chosen category, else every type (same name in two categories shown once)
    const typeOptions = useMemo(() => {
        if (categoryFilter === "Project") return [];
        const source = categoryFilter ? categories.filter((category) => category.name === categoryFilter) : categories;
        return uniqueSorted([
            ...source.flatMap((category) => category.types || []),
            // types saved on old leads that are not in the categories any more
            ...places.filter((place) => !categoryFilter || place.category === categoryFilter).map((place) => place.property_type),
        ]);
    }, [categories, categoryFilter, places]);

    const changeStatus = async (lead, status) => {
        if (status === lead.status) return;

        setSavingId(lead.id);

        try {
            const res = await updateLeadStatus(lead.id, status);
            const saved = res?.data?.lead;

            setLeads((prev) => prev.map((item) => (item.id === lead.id ? { ...item, ...(saved || { status }) } : item)));
            setViewLead((current) => (current?.id === lead.id ? { ...current, status } : current));
            refreshApprovalCounts(); // sidebar badge: new leads
            // It may not match the status filter any more
            if (statusFilter) reload({ silent: true });
            showToast(res?.message || "Lead status updated.");
        } catch (error) {
            showToast(error?.message || "Unable to update status.", "error");
        } finally {
            setSavingId(null);
        }
    };

    // One status for every lead the filters show (all pages)
    const [bulkStatus, setBulkStatus] = useState("");
    const [bulkSaving, setBulkSaving] = useState(false);

    const confirmBulkStatus = async () => {
        setBulkSaving(true);

        try {
            const res = await updateAllLeadStatus(bulkStatus, exportParams());
            refreshApprovalCounts();
            reload({ silent: true });
            showToast(res?.message || "Lead status updated.");
            setBulkStatus("");
        } catch (error) {
            showToast(error?.message || "Unable to update status.", "error");
        } finally {
            setBulkSaving(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteTarget) return;

        setDeleting(true);

        try {
            const res = await deleteLead(deleteTarget.id);
            refreshApprovalCounts();
            reload({ silent: true });
            showToast(res?.message || "Lead deleted.");
            setDeleteTarget(null);
        } catch (error) {
            showToast(error?.message || "Unable to delete lead.", "error");
        } finally {
            setDeleting(false);
        }
    };

    // Sale done -> update the lead's sales info (sold count / buyers)
    const handleSold = (sale) => {
        setSellTarget(null);

        if (!sale) return;

        setLeads((prev) =>
            prev.map((item) => {
                if (item.id !== sale.lead_id) return item;

                const sales = item.sales || { sold_count: 0, pending_count: 0, revenue: 0, buyers: [] };
                const paid = sale.payment_status === "paid";

                return {
                    ...item,
                    sales: {
                        ...sales,
                        sold_count: sales.sold_count + (paid ? 1 : 0),
                        pending_count: sales.pending_count + (paid ? 0 : 1),
                        revenue: sales.revenue + (paid ? sale.amount : 0),
                        buyers: [
                            ...sales.buyers,
                            { sale_id: sale.id, buyer_id: sale.buyer?.id, name: sale.buyer?.name, status: sale.payment_status, amount: sale.amount },
                        ],
                    },
                };
            })
        );
    };

    // Bought leads are read only for the seller / broker who bought them
    const statusSelect = (lead) =>
        canEdit && !lead.purchased ? (
            <StatusMenu
                value={lead.status || "new"}
                statuses={statuses}
                saving={savingId === lead.id}
                onChange={(status) => changeStatus(lead, status)}
                label={`Status of lead from ${lead.name}`}
            />
        ) : (
            <StatusPill status={lead.status} />
        );

    // Admin: who bought it / seller: bought from admin
    const saleBadge = (lead) => {
        if (lead.purchased) {
            return (
                <span className="inline-block rounded bg-green-50 px-1.5 py-0.5 text-[11px] font-semibold text-green-700">
                    Purchased{lead.purchased_at ? ` · ${formatDay(lead.purchased_at)}` : ""}
                </span>
            );
        }

        if (!lead.sales || (lead.sales.sold_count === 0 && lead.sales.pending_count === 0)) return null;

        return (
            <Tooltip
                content={
                    <div className="p-1 text-xs">
                        {lead.sales.buyers.map((item) => (
                            <p key={item.sale_id} className="mb-0.5">
                                {item.name} · {formatINR(item.amount)} ({item.status})
                            </p>
                        ))}
                    </div>
                }
            >
                <span className="inline-block cursor-help rounded bg-green-50 px-1.5 py-0.5 text-[11px] font-semibold text-green-700">
                    Sold {lead.sales.sold_count}×{lead.sales.revenue > 0 && ` · ${formatINR(lead.sales.revenue)}`}
                    {lead.sales.pending_count > 0 && ` · ${lead.sales.pending_count} pending`}
                </span>
            </Tooltip>
        );
    };

    const colCount = 5;

    return (
        <div>
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "Leads", active: true },
                ]}
                title="Leads"
            />

            <p className="mt-1 mb-0 text-sm text-[#62748E]">
                Buyers who asked for a seller / broker number (Get Number) or enquired on a property or project.
            </p>

            {/* Headline counts: click one to show only those leads */}
            <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[
                    { key: "all", label: "Total Leads", value: stats.total, sub: "All time" },
                    { key: "today", label: "Today", value: stats.today, sub: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short" }) },
                    { key: "month", label: "This Month", value: stats.this_month, sub: new Date().toLocaleDateString("en-IN", { month: "long", year: "numeric" }) },
                    { key: "year", label: "This Year", value: stats.this_year, sub: String(new Date().getFullYear()) },
                ].map((tile) => (
                    <button
                        key={tile.key}
                        type="button"
                        onClick={() => {
                            setPeriod(tile.key);
                        }}
                        aria-pressed={period === tile.key}
                        className={`rounded-xl text-left transition ${period === tile.key ? "ring-2 ring-[#E87722]" : "hover:ring-1 hover:ring-orange-200"}`}
                    >
                        <StatTile label={tile.label} value={tile.value ?? "–"} sub={tile.sub} />
                    </button>
                ))}
            </div>

            {/* Toolbar: lead type tabs (search + status are in the filter grid below) */}
            <div className="mt-4 mb-3">
                <div className="grid grid-cols-12 gap-1 rounded-lg border border-gray-200 bg-white p-1" role="tablist" aria-label="Lead type">
                    {TYPE_TABS.map((tab) => {
                        const active = type === tab.key;

                        return (
                            <button
                                key={tab.key}
                                type="button"
                                role="tab"
                                aria-selected={active}
                                onClick={() => {
                                    setType(tab.key);
                                }}
                                className={`${tab.span} flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-semibold transition ${
                                    active ? "bg-[#E87722] text-white" : "text-[#62748E] hover:bg-gray-50 hover:text-[#1A1F36]"
                                }`}
                            >
                                {tab.label}
                                {result && (
                                    <span className={`min-w-[20px] rounded-full px-1.5 text-center text-[11px] font-bold ${active ? "bg-white/25 text-white" : "bg-gray-100 text-[#62748E]"}`}>
                                        {typeCounts[tab.key] || 0}
                                    </span>
                                )}
                            </button>
                        );
                    })}
                </div>

            </div>

            {/* Search + filters on one 12 column grid: Search (4), Status, State, City, Category, Type,
                Sale / Rent, Sold (2 each) */}
            <div className="mb-3 rounded-xl border border-gray-100 bg-white p-2.5 shadow-sm">
                <div className="grid grid-cols-12 gap-2">
                    <div className="relative col-span-12 md:col-span-6 lg:col-span-4">
                        <FiSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input autoComplete="off" name="search_query"
                            type="search"
                            placeholder="Search name, phone, email, property..."
                            aria-label="Search leads"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                            }}
                            className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                        />
                    </div>

                    <StatusMenu
                        value={statusFilter}
                        statuses={statuses}
                        onChange={setStatusFilter}
                        label="Filter by status"
                        allLabel="All statuses"
                        className={`col-span-6 h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm focus-visible:border-[#E87722] md:col-span-3 lg:col-span-2 ${
                            statusFilter ? "border-[#E87722] font-semibold text-[#E87722]" : "border-gray-300 text-[#1A1F36] hover:border-gray-400"
                        }`}
                    />

                    {/* State / City: every state & city, with search */}
                    {[
                        {
                            id: "lead-state",
                            value: stateFilter,
                            all: "All states",
                            search: "Search state...",
                            empty: "No state found",
                            options: stateOptions,
                            onChange: (value) => {
                                setStateFilter(value);
                                setCityFilter("");
                            },
                        },
                        {
                            id: "lead-city",
                            value: cityFilter,
                            all: "All cities",
                            search: "Search city...",
                            empty: "No city found",
                            options: cityOptions,
                            onChange: setCityFilter,
                        },
                    ].map((filter) => (
                        <SearchableSelect
                            key={filter.id}
                            id={filter.id}
                            name={filter.id}
                            value={filter.value}
                            options={[{ value: "", label: filter.all }, ...filter.options.map((name) => ({ value: name, label: name }))]}
                            onChange={(value) => {
                                filter.onChange(value);
                            }}
                            placeholder={filter.all}
                            searchPlaceholder={filter.search}
                            emptyText={filter.empty}
                            className="col-span-6 min-w-0 md:col-span-3 lg:col-span-2"
                            buttonClassName={`h-10 ${filter.value ? "!border-[#E87722] font-semibold [&>span:first-child]:!text-[#E87722]" : ""}`}
                        />
                    ))}

                    {[
                        {
                            label: "Category",
                            value: categoryFilter,
                            all: "All categories",
                            // Residential / Commercial / Rental (+ Project leads)
                            options: [...categories.map((category) => category.name), "Project"],
                            onChange: (value) => {
                                setCategoryFilter(value);
                                setPropertyTypeFilter("");
                            },
                        },
                        {
                            label: "Property type",
                            value: propertyTypeFilter,
                            all: "All types",
                            // Apartment / Villa / Shop / Office / PG ...
                            options: typeOptions,
                            onChange: setPropertyTypeFilter,
                            disabled: categoryFilter === "Project",
                        },
                        {
                            label: "Sale / Rent",
                            value: listingFilter,
                            all: "Sale / Rent / Lease",
                            options: listingTypes,
                            onChange: setListingFilter,
                            disabled: categoryFilter === "Project",
                            optionLabel: (value) => `For ${value}`,
                        },
                    ].map((filter) => (
                        <select
                            key={filter.label}
                            value={filter.value}
                            disabled={filter.disabled}
                            onChange={(e) => {
                                filter.onChange(e.target.value);
                            }}
                            aria-label={`Filter by ${filter.label.toLowerCase()}`}
                            className={`col-span-6 h-10 w-full min-w-0 rounded-lg border bg-white px-3 text-sm outline-none focus:border-[#E87722] md:col-span-3 lg:col-span-2 disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400 ${
                                filter.value ? "border-[#E87722] font-semibold text-[#E87722]" : "border-gray-300 text-[#1A1F36]"
                            }`}
                        >
                            <option value="">{filter.all}</option>
                            {filter.options.map((option) => (
                                <option key={option} value={option}>{filter.optionLabel ? filter.optionLabel(option) : option}</option>
                            ))}
                        </select>
                    ))}
                    {canSell && (
                        <select
                            value={soldFilter}
                            onChange={(e) => {
                                setSoldFilter(e.target.value);
                            }}
                            aria-label="Filter by sold data"
                            className={`col-span-6 h-10 w-full min-w-0 md:col-span-3 lg:col-span-2 rounded-lg border bg-white px-3 text-sm outline-none focus:border-[#E87722] ${
                                soldFilter ? "border-[#E87722] font-semibold text-[#E87722]" : "border-gray-300 text-[#1A1F36]"
                            }`}
                        >
                            <option value="">Sold + not sold</option>
                            <option value="unsold">Not sold yet</option>
                            <option value="sold">Already sold</option>
                        </select>
                    )}
                    {(placeFiltersOn || search || statusFilter) && (
                        <button
                            type="button"
                            onClick={() => {
                                clearPlaceFilters();
                                setSearch("");
                                setStatusFilter("");
                            }}
                            className="col-span-6 h-10 rounded-lg border border-dashed border-[#E87722] px-3 text-xs font-semibold text-[#E87722] hover:bg-orange-50 md:col-span-3 lg:col-span-2"
                        >
                            Clear filters
                        </button>
                    )}
                </div>
            </div>

            {/* Date filter + download (exactly the filtered leads) */}
            <div className="mb-3 flex flex-col gap-2 rounded-xl border border-gray-100 bg-white p-2.5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-[#62748E]">Received</span>
                    <div className="flex flex-wrap gap-1 rounded-lg bg-gray-50 p-1" role="tablist" aria-label="Received date">
                        {[
                            ["all", "All time"],
                            ["today", "Today"],
                            ["month", "This Month"],
                            ["year", "This Year"],
                            ["custom", "Custom"],
                        ].map(([key, label]) => (
                            <button
                                key={key}
                                type="button"
                                role="tab"
                                aria-selected={period === key}
                                onClick={() => {
                                    setPeriod(key);
                                }}
                                className={`rounded-md px-3 py-1 text-xs font-semibold transition ${
                                    period === key ? "bg-[#001737] text-white" : "text-[#62748E] hover:bg-white hover:text-[#1A1F36]"
                                }`}
                            >
                                {label}
                            </button>
                        ))}
                    </div>

                    {period === "custom" && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#62748E]">
                            <input
                                type="date"
                                value={fromDate}
                                max={toDate || undefined}
                                onChange={(e) => {
                                    setFromDate(e.target.value);
                                }}
                                aria-label="From date"
                                className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs text-[#1A1F36] outline-none focus:border-[#E87722]"
                            />
                            to
                            <input
                                type="date"
                                value={toDate}
                                min={fromDate || undefined}
                                onChange={(e) => {
                                    setToDate(e.target.value);
                                }}
                                aria-label="To date"
                                className="h-8 rounded-md border border-gray-300 bg-white px-2 text-xs text-[#1A1F36] outline-none focus:border-[#E87722]"
                            />
                        </div>
                    )}

                    {/* Unique: one row per mobile number (list + CSV / Excel) */}
                    <label
                        className={`flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                            uniqueOnly ? "bg-orange-50 text-[#E87722] ring-1 ring-[#E87722]" : "bg-gray-50 text-[#62748E] hover:text-[#1A1F36]"
                        }`}
                        title="Show each mobile number once (its latest lead) with how many enquiries it sent"
                    >
                        <input
                            type="checkbox"
                            checked={uniqueOnly}
                            onChange={(e) => {
                                setUniqueOnly(e.target.checked);
                            }}
                            className="h-3.5 w-3.5 accent-[#E87722]"
                        />
                        Unique buyers only
                    </label>

                    {!loading && (
                        <span className="text-xs text-[#62748E]">
                            <span className="font-semibold text-[#1A1F36]">{total}</span>{" "}
                            {uniqueOnly ? `unique buyer${total === 1 ? "" : "s"}` : `lead${total === 1 ? "" : "s"} match`}
                        </span>
                    )}
                </div>

                <div className="flex flex-wrap gap-2">
                    {canEdit && (
                        <StatusMenu
                            value=""
                            statuses={statuses}
                            onChange={setBulkStatus}
                            // Search still being typed: the list does not show it yet
                            disabled={loading || total === 0 || search.trim() !== appliedSearch}
                            label="Change status of all leads in this list"
                            placeholder="Change all status"
                            className="h-9 whitespace-nowrap rounded-lg border border-[#E87722] bg-white px-3 text-xs font-semibold text-[#E87722] hover:bg-orange-50"
                        />
                    )}
                    {canSell && (
                        <button
                            type="button"
                            onClick={() => setHistoryOpen(true)}
                            className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-gray-300 bg-white px-3 text-xs font-semibold text-[#62748E] transition hover:border-[#E87722] hover:text-[#E87722]"
                        >
                            <FiClock size={14} /> Download History
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => handleDownload("csv")}
                        disabled={loading || total === 0 || Boolean(downloading)}
                        className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#001737] bg-white px-3 text-xs font-semibold text-[#001737] transition hover:bg-gray-50 disabled:opacity-50"
                    >
                        {downloading === "csv" ? <Spinner size="sm" /> : <FiDownload size={14} />} Download CSV
                    </button>
                    <button
                        type="button"
                        onClick={() => handleDownload("xlsx")}
                        disabled={loading || total === 0 || Boolean(downloading)}
                        className="flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#001737] px-3 text-xs font-semibold text-white transition hover:bg-[#283A86] disabled:opacity-50"
                    >
                        {downloading === "xlsx" ? <Spinner size="sm" color="white" /> : <FiDownload size={14} />} Download Excel
                    </button>
                </div>
            </div>

            <div className="w-full bg-white rounded-xl shadow overflow-auto">
                <table className="w-full text-sm">
                    <thead className="bg-gray-100">
                        <tr>
                            <th className="px-3 py-3 text-left whitespace-nowrap">Name / Contact</th>
                            <th className="px-3 py-3 text-left whitespace-nowrap w-full">Lead For</th>
                            <th className="hidden px-3 py-3 text-left whitespace-nowrap xl:table-cell">Received</th>
                            <th className="px-3 py-3 text-left whitespace-nowrap">Status</th>
                            <th className="px-3 py-3 text-left whitespace-nowrap">Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={colCount}>
                                    <div className="flex justify-center items-center py-16">
                                        <Spinner size="md" />
                                    </div>
                                </td>
                            </tr>
                        ) : leads.length > 0 ? (
                            leads.map((lead) => (
                                <tr key={lead.id} className="border-t align-middle hover:bg-gray-50">
                                    {/* Name / Email */}
                                    <td className="px-3 py-2.5">
                                        <div className="flex items-center gap-2.5">
                                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-orange-100 text-sm font-bold uppercase text-[#E87722]">
                                                {(lead.name || "?").trim().charAt(0)}
                                            </span>
                                            <div className="min-w-0 leading-tight">
                                                <p className="mb-0 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-medium text-[#1A1F36]">
                                                    <span className="whitespace-nowrap">{lead.name || "-"}</span>
                                                    {lead.is_guest && (
                                                        <span className="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-semibold text-[#62748E]">Guest</span>
                                                    )}
                                                    {/* Unique view: how many enquiries this number sent */}
                                                    {uniqueOnly && lead.enquiry_count > 1 && (
                                                        <span className="whitespace-nowrap rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-[#C2410C]" title="Enquiries from this mobile number">
                                                            ×{lead.enquiry_count} enquiries
                                                        </span>
                                                    )}
                                                </p>
                                                {lead.email && (
                                                    <p className="mb-0 mt-0.5 max-w-[170px] truncate text-xs text-[#62748E] xl:max-w-[220px]" title={lead.email}>
                                                        {lead.email}
                                                    </p>
                                                )}
                                                {/* Phone below the email */}
                                                <a
                                                    href={`tel:${lead.phone}`}
                                                    className="mt-0.5 block text-xs text-[#62748E] no-underline hover:text-[#E87722]"
                                                >
                                                    {lead.phone || "-"}
                                                </a>
                                            </div>
                                        </div>
                                    </td>

                                    {/* Lead for: type + target on one line, details below */}
                                    <td className="px-3 py-2.5">
                                        <LeadForCell lead={lead} badge={saleBadge(lead)} />
                                        {/* Smaller screens: Received column is hidden, date shows here */}
                                        <p className="mb-0 mt-1 text-xs text-[#94A3B8] xl:hidden">
                                            {formatDay(lead.created_at)}, {formatTime(lead.created_at)}
                                        </p>
                                    </td>

                                    {/* Received */}
                                    <td className="hidden px-3 py-2.5 whitespace-nowrap text-[#62748E] xl:table-cell">
                                        <p className="mb-0">{formatDay(lead.created_at)}</p>
                                        <p className="mb-0 mt-0.5 text-xs text-[#94A3B8]">{formatTime(lead.created_at)}</p>
                                    </td>

                                    {/* Status */}
                                    <td className="px-3 py-2.5 whitespace-nowrap">{statusSelect(lead)}</td>

                                    {/* Action */}
                                    <td className="px-3 py-2.5 whitespace-nowrap">
                                        <div className="flex items-center gap-2">
                                            <Tooltip content="View Lead">
                                                <button
                                                    type="button"
                                                    onClick={() => setViewLead(lead)}
                                                    aria-label={`View lead from ${lead.name}`}
                                                    className={actionButtonClass}
                                                >
                                                    <AiOutlineEye size={18} />
                                                </button>
                                            </Tooltip>

                                            {/* {canSell && saleOptions && (
                                                <Tooltip content="Sell Lead">
                                                    <button
                                                        type="button"
                                                        onClick={() => setSellTarget(lead)}
                                                        aria-label={`Sell lead from ${lead.name}`}
                                                        className={actionButtonClass}
                                                    >
                                                        <FiDollarSign size={15} />
                                                    </button>
                                                </Tooltip>
                                            )} */}

                                            {canDelete && !lead.purchased && (
                                                <Tooltip content="Delete Lead">
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(lead)}
                                                        aria-label={`Delete lead from ${lead.name}`}
                                                        className={actionButtonClass}
                                                    >
                                                        <FaRegTrashCan size={14} />
                                                    </button>
                                                </Tooltip>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={colCount} className="text-center py-6 text-gray-500">
                                    {stats.total ? "No leads match your filters" : "No leads found"}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>

                {/* PAGINATION */}
                {!loading && total > 0 && (
                    <div className="p-3 border-t">
                        <Pagination {...paginationProps} />
                    </div>
                )}
            </div>

            {/* Sell lead */}
            <SellLeadModal lead={sellTarget} options={saleOptions} onClose={() => setSellTarget(null)} onSold={handleSold} />

            {/* Download filtered leads + "sold to" record */}
            <DownloadSellModal
                format={dlFormat}
                onClose={() => setDlFormat("")}
                params={exportParams()}
                count={total}
                alreadySold={result?.already_sold}
                onDone={(sold) => sold && reload({ silent: true })}
            />
            <DownloadHistoryModal
                isOpen={historyOpen}
                onClose={() => setHistoryOpen(false)}
                canDelete={canDelete}
                onChanged={() => reload({ silent: true })}
            />

            {/* Lead detail */}
            <Tmodal isOpen={Boolean(viewLead)} onClose={() => setViewLead(null)} size="4xl" title="Lead Details">
                {viewLead && (() => {
                    const info = leadInfo(viewLead);
                    const details = [
                        ["State", info.state],
                        ["City", info.city],
                        ["Category", info.category],
                        ["Property Type", info.propertyType],
                        ["Sale / Rent", info.listingType && `For ${info.listingType}`],
                    ];
                    const sectionTitle = "mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#94A3B8]";

                    return (
                        <div className="grid grid-cols-1 gap-4 pb-2 lg:grid-cols-5">
                            {/* Left: who sent it + what it is about */}
                            <div className="space-y-3 lg:col-span-3">
                                <div className="flex items-start gap-4 rounded-xl border border-orange-100 bg-gradient-to-br from-orange-50 to-white p-3">
                                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#E87722] text-lg font-bold uppercase text-white">
                                        {(viewLead.name || "?").trim().charAt(0)}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                        <p className="mb-0 flex flex-wrap items-center gap-2 text-lg font-semibold text-[#1A1F36]">
                                            <span className="break-words">{viewLead.name}</span>
                                            {viewLead.is_guest && <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#62748E] ring-1 ring-gray-200">Guest</span>}
                                        </p>
                                        <div className="mt-1 space-y-0.5 text-sm text-[#62748E]">
                                            {viewLead.phone && <p className="mb-0 flex items-center gap-2"><FiPhone size={13} className="shrink-0" /> {viewLead.phone}</p>}
                                            {viewLead.email && <p className="mb-0 flex items-center gap-2 break-all"><FiMail size={13} className="shrink-0" /> {viewLead.email}</p>}
                                        </div>
                                        <div className="mt-2 flex flex-wrap gap-2">
                                            <a href={`tel:${viewLead.phone}`} className="flex items-center gap-1.5 rounded-lg bg-[#E87722] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d96818]">
                                                <FiPhone size={12} /> Call
                                            </a>
                                            <a href={whatsappLink(viewLead.phone)} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 rounded-lg border border-green-600 bg-white px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-50">
                                                <FaWhatsapp size={13} /> WhatsApp
                                            </a>
                                            {viewLead.email && (
                                                <a href={`mailto:${viewLead.email}`} className="flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#1A1F36] hover:bg-gray-50">
                                                    <FiMail size={12} /> Email
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                </div>

                                <div className="rounded-xl border border-gray-100 p-3">
                                    <p className={sectionTitle}>Lead For</p>
                                    <LeadTarget lead={viewLead} full />
                                    <dl className="mb-0 mt-3 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-gray-100 pt-3 sm:grid-cols-3">
                                        {details.map(([label, value]) => (
                                            <div key={label} className="min-w-0">
                                                <dt className="text-[11px] font-medium uppercase tracking-wide text-[#94A3B8]">{label}</dt>
                                                <dd className="mb-0 mt-0.5 truncate text-sm font-medium text-[#1A1F36]" title={value || ""}>{value || <span className="text-[#CBD5E1]">—</span>}</dd>
                                            </div>
                                        ))}
                                    </dl>
                                </div>

                                <div>
                                    <p className={sectionTitle}>Message</p>
                                    <p className="mb-0 line-clamp-6 whitespace-pre-line break-words rounded-xl border border-gray-100 bg-gray-50 p-3 text-sm leading-relaxed text-[#1A1F36]" title={viewLead.message || ""}>
                                        {viewLead.message || <span className="text-[#94A3B8]">No message</span>}
                                    </p>
                                </div>
                            </div>

                            {/* Right: status + who it was sold to */}
                            <div className="space-y-3 lg:col-span-2">
                                <div className="grid grid-cols-2 gap-4 rounded-xl border border-gray-100 p-3">
                                    <div>
                                        <p className={sectionTitle}>Received</p>
                                        <p className="mb-0 text-sm font-medium text-[#1A1F36]">{formatDay(viewLead.created_at)}</p>
                                        <p className="mb-0 text-xs text-[#62748E]">{formatTime(viewLead.created_at)}</p>
                                    </div>
                                    <div>
                                        <p className={sectionTitle}>Status</p>
                                        {statusSelect(viewLead)}
                                    </div>
                                </div>

                                {/* Sales (admin) */}
                                {viewLead.sales?.buyers?.length > 0 && (
                                    <div>
                                        <p className={sectionTitle}>Sold To</p>
                                        <ul className="mb-0 divide-y divide-gray-100 rounded-xl border border-gray-100">
                                            {viewLead.sales.buyers.map((item) => (
                                                <li key={item.sale_id} className="flex items-center justify-between gap-2 px-4 py-2.5 text-sm">
                                                    <span className="min-w-0 truncate text-[#1A1F36]">{item.name}</span>
                                                    <span className="flex shrink-0 items-center gap-2">
                                                        <span className="font-semibold tabular-nums text-[#1A1F36]">{formatINR(item.amount)}</span>
                                                        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${item.status === "paid" ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}>
                                                            {item.status}
                                                        </span>
                                                    </span>
                                                </li>
                                            ))}
                                        </ul>
                                    </div>
                                )}

                                {/* Data sold: every download where this lead was sold (newest first) */}
                                {canSell && (
                                    <div>
                                        <p className={`${sectionTitle} flex items-center gap-2`}>
                                            Data Sold To
                                            {viewLead.data_sold?.length > 0 && (
                                                <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[11px] font-bold text-purple-700">{viewLead.data_sold.length}</span>
                                            )}
                                        </p>
                                        {viewLead.data_sold?.length > 0 ? (
                                            <ul className="mb-0 space-y-2">
                                                {(showAllSold ? viewLead.data_sold : viewLead.data_sold.slice(0, 3)).map((item, index) => (
                                                    <li key={`${item.export_no}-${index}`} className="rounded-xl border border-purple-100 bg-purple-50/40 px-3 py-2">
                                                        <div className="flex items-start justify-between gap-3">
                                                            <span className="min-w-0">
                                                                <span className="block truncate text-sm font-semibold text-[#1A1F36]">{item.buyer_name}</span>
                                                                {item.buyer_phone && <span className="block text-xs text-[#62748E]">{item.buyer_phone}</span>}
                                                            </span>
                                                            {item.amount !== null && item.amount !== undefined && item.amount !== "" && (
                                                                <span className="shrink-0 text-right">
                                                                    <span className="block text-sm font-semibold tabular-nums text-[#1A1F36]">{formatINR(item.amount)}</span>
                                                                    <span className="block text-[10px] text-[#94A3B8]">whole file</span>
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className="mb-0 mt-1 flex flex-wrap gap-x-2 gap-y-1 text-[11px] text-[#62748E]">
                                                            {item.date && <span>{formatDay(item.date)}</span>}
                                                            <span className="font-mono">{item.export_no}</span>
                                                            {item.lead_count ? <span>{item.lead_count} leads in file</span> : null}
                                                        </p>
                                                    </li>
                                                ))}
                                                {viewLead.data_sold.length > 3 && (
                                                    <li>
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowAllSold((value) => !value)}
                                                            className="w-full rounded-lg py-1.5 text-xs font-semibold text-purple-700 hover:bg-purple-50"
                                                        >
                                                            {showAllSold ? "Show less" : `Show all ${viewLead.data_sold.length}`}
                                                        </button>
                                                    </li>
                                                )}
                                            </ul>
                                        ) : (
                                            <p className="mb-0 rounded-xl border border-dashed border-gray-200 px-4 py-3 text-sm text-[#94A3B8]">Not sold to anyone yet</p>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    );
                })()}
            </Tmodal>

            {/* Status of all leads in the list */}
            <Tmodal
                isOpen={Boolean(bulkStatus)}
                onClose={() => !bulkSaving && setBulkStatus("")}
                title="Change Status of All Leads"
                footer={
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => setBulkStatus("")}
                            disabled={bulkSaving}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={confirmBulkStatus}
                            disabled={bulkSaving}
                            className="flex items-center gap-2 rounded-lg bg-[#E87722] px-4 py-2 text-white hover:bg-[#d0661a] disabled:opacity-60"
                        >
                            {bulkSaving && <Spinner size="sm" color="white" />}
                            Change All
                        </button>
                    </div>
                }
            >
                <p className="text-gray-600">
                    Change{" "}
                    <span className="font-semibold text-gray-900">
                        {uniqueOnly ? `all enquiries of ${total} buyer${total === 1 ? "" : "s"}` : `${total} lead${total === 1 ? "" : "s"}`}
                    </span>{" "}
                    in this list (all pages) to <span className="font-semibold text-gray-900">{statusLabel(bulkStatus)}</span>? Their current statuses
                    will be replaced and cannot be restored.
                    {isOwnerPanel && " Leads you bought are not changed."}
                </p>
            </Tmodal>

            {/* Delete */}
            <Tmodal
                isOpen={Boolean(deleteTarget)}
                onClose={() => !deleting && setDeleteTarget(null)}
                title="Delete Lead"
                footer={
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => setDeleteTarget(null)}
                            disabled={deleting}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={confirmDelete}
                            disabled={deleting}
                            className="flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-white hover:bg-red-700"
                        >
                            {deleting && <Spinner size="sm" color="white" />}
                            Delete
                        </button>
                    </div>
                }
            >
                <p className="text-gray-600">
                    Delete the lead from <span className="font-semibold text-gray-900">{deleteTarget?.name}</span>? This cannot be undone.
                </p>
            </Tmodal>
        </div>
    );
}
