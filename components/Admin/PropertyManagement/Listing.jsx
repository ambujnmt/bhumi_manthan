"use client";

import React, { useEffect, useState } from "react";
import { actionButtonClass, dangerActionButtonClass } from "../actionButtonClass";
import { useAdminPermission } from "../../../utils/adminPermissions";
import AddedBy from "../AddedBy";
import ApprovalBadge from "./ApprovalBadge";
import PageTitle from "../../Breadcrumb/PageTitle";
import { Link, Spinner, Tooltip } from "@heroui/react";
import { deleteProperty, getAdminProperties, permanentDeleteProperty, restoreProperty } from "../../../utils/adminFetchApi";
import { showToast } from "../../../store/toast";
import { saveCachedProperties } from "../../../utils/adminPropertyCache";
import Pagination from "../../Pagination/Pagination";
import { FaPen, FaRegImage, FaTrashRestore } from "react-icons/fa";
import { LuCopy, LuEye, LuHouse, LuMapPin } from "react-icons/lu";

// Property ID chip click -> copy plain ID
const copyPropertyId = async (id) => {
    try {
        await navigator.clipboard.writeText(String(id));
        showToast("Property ID copied.");
    } catch (error) {
        showToast("Unable to copy Property ID.", "error");
    }
};
import { FaRegTrashCan } from "react-icons/fa6";
import Tmodal from "../../Tmodal/Tmodal";
import { FiPlus, FiSearch } from "react-icons/fi";
import { LuBath, LuBedDouble, LuCar, LuRuler } from "react-icons/lu";

export default function Listing() {
    const can = useAdminPermission();
    const [properties, setProperties] = useState([]);
    const [loading, setLoading] = useState(true);

    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [selectedProperty, setSelectedProperty] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    // Deleted Properties Toggle
    const [showDeleted, setShowDeleted] = useState(false);

    // Search (sent to the API shortly after typing stops)
    const [search, setSearch] = useState("");
    const [searchTerm, setSearchTerm] = useState("");

    // Pagination (server side)
    const [pageIndex, setPageIndex] = useState(0);
    const [pageSize, setPageSize] = useState(30);
    const [total, setTotal] = useState(0);
    const [pageCount, setPageCount] = useState(0);
    const [reloadKey, setReloadKey] = useState(0);

    useEffect(() => {
        const term = search.trim();
        if (term === searchTerm) return;

        const timer = setTimeout(() => {
            setSearchTerm(term);
            setPageIndex(0);
        }, 400);

        return () => clearTimeout(timer);
    }, [search, searchTerm]);

    // Fetch Properties (current page)
    useEffect(() => {
        let ignore = false;

        const fetchProperties = async () => {
            setLoading(true);

            try {
                const res = await getAdminProperties({
                    deleted: showDeleted,
                    page: pageIndex + 1,
                    perPage: pageSize,
                    search: searchTerm,
                });

                // A newer page / search was requested meanwhile
                if (ignore) return;

                const list = Array.isArray(res?.data?.properties) ? res.data.properties : [];
                const lastPage = res?.data?.pagination?.last_page ?? 1;

                // Last item of the last page was deleted / restored -> go to the new last page
                if (pageIndex + 1 > lastPage) {
                    setPageIndex(lastPage - 1);
                    return;
                }

                setProperties(list);
                setTotal(res?.data?.pagination?.total ?? list.length);
                setPageCount(lastPage);
                saveCachedProperties(list);
            } catch (error) {
                if (ignore) return;
                console.error("Failed to fetch properties:", error);
                setProperties([]);
                setTotal(0);
                setPageCount(0);
            } finally {
                if (!ignore) setLoading(false);
            }
        };

        fetchProperties();

        return () => {
            ignore = true;
        };
    }, [showDeleted, pageIndex, pageSize, searchTerm, reloadKey]);

    // Pagination Adapter
    const tableProps = {
        pageCount,
        pageOptions: Array.from({ length: pageCount }),
        state: {
            pageIndex,
            pageSize,
        },

        gotoPage: (page) => setPageIndex(Math.min(Math.max(page, 0), Math.max(pageCount - 1, 0))),

        setPageSize: (size) => {
            setPageSize(size);
            setPageIndex(0);
        },
    };

    const sizePerPageList = [
        { text: "30", value: 30 },
        { text: "60", value: 60 },
        { text: "90", value: 90 },
    ];

    // Delete Click
    // Trash actions: { type: "restore" | "permanent", property }
    const [trashAction, setTrashAction] = useState(null);
    const [trashLoading, setTrashLoading] = useState(false);

    const handleTrashConfirm = async () => {
        if (!trashAction?.property?.id) return;

        const { type, property } = trashAction;
        setTrashLoading(true);

        try {
            const res = type === "restore"
                ? await restoreProperty(property.id)
                : await permanentDeleteProperty(property.id);

            // Either way it leaves the trash list
            setReloadKey((prev) => prev + 1);
            setTrashAction(null);
            showToast(res?.message || (type === "restore" ? "Property restored." : "Property permanently deleted."));
        } catch (error) {
            showToast(error?.message || "Something went wrong.", "error");
        } finally {
            setTrashLoading(false);
        }
    };

    const handleDeleteClick = (property) => {
        setSelectedProperty(property);
        setDeleteModalOpen(true);
    };

    // Delete Confirm
    const handleDeleteConfirm = async () => {
        if (!selectedProperty?.id) return;

        setDeleteLoading(true);

        try {
            const res = await deleteProperty(selectedProperty.id);

            // Reload the page: the next property moves up into the free place
            setReloadKey((prev) => prev + 1);

            setDeleteModalOpen(false);
            setSelectedProperty(null);
            showToast(res?.message || "Property deleted successfully.");

        } catch (error) {
            console.error(
                "Failed to delete property:",
                error
            );

            showToast(
                error?.message ||
                "Something went wrong while deleting the property.",
                "error"
            );
        } finally {
            setDeleteLoading(false);
        }
    };

    return (
        <div>
            <PageTitle
                breadCrumbItems={[
                    {
                        label: "Dashboard",
                        path: "/admin/dashboard",
                    },
                    {
                        label: "Property",
                        active: true,
                    },
                ]}
                title="Property Management"
            />

            {/* Search + Actions */}
            <div className="mt-4 mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative w-full sm:max-w-sm">
                    <FiSearch
                        size={16}
                        className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />

                    <input autoComplete="off" name="search_query"
                        type="search"
                        placeholder="Search by title, property ID, location..."
                        value={search}
                        onChange={(e) => {
                            setSearch(e.target.value);
                        }}
                        className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                    />
                </div>

                <div className="flex items-center gap-3">

                    {/* Deleted Properties Toggle */}
                    <button
                        type="button"
                        onClick={() => {
                            setShowDeleted((prev) => !prev);
                            setSearch("");
                            setSearchTerm("");
                            setPageIndex(0);
                        }}
                        className={`flex h-10 items-center gap-2 rounded-lg px-4 text-sm font-semibold shadow-sm transition
                        ${showDeleted
                                ? "bg-[#E87722] text-white hover:bg-[#d96818]"
                                : "border border-[#E87722] bg-white text-[#E87722] hover:bg-orange-50"
                            }`}
                    >
                        <FaRegTrashCan size={14} />
                        <span className="hidden sm:inline">
                            {showDeleted ? "Show Active Properties" : "Show Deleted Properties"}
                        </span>
                    </button>

                    {can('properties.create') && (
                    <Link
                        href="/admin/propertyManagement/createProperty"
                        className="flex h-10 items-center gap-2 rounded-lg bg-[#E87722] px-4 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d96818]">
                        <FiPlus size={16} />
                        <span className="hidden sm:inline">
                            Add Property
                        </span>
                    </Link>
                    )}

                </div>
            </div>

            {/* Count */}
            {!loading && (
                <p className="mb-2 text-sm text-[#62748E]">
                    {total > 0
                        ? `Showing ${pageIndex * pageSize + 1}–${Math.min((pageIndex + 1) * pageSize, total)} of ${total} properties`
                        : ""}
                </p>
            )}

            {/* Property cards (3 per row) */}
            {loading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {[1, 2, 3, 4, 5, 6].map((key) => (
                        <div key={key} className="animate-pulse overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
                            <div className="h-44 bg-gray-200" />
                            <div className="space-y-3 p-4">
                                <div className="h-5 w-1/3 rounded bg-gray-200" />
                                <div className="h-4 w-4/5 rounded bg-gray-200" />
                                <div className="h-3 w-2/3 rounded bg-gray-100" />
                                <div className="h-3 w-1/2 rounded bg-gray-100" />
                                <div className="h-9 rounded bg-gray-100" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : properties.length > 0 ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {properties.map((property) => {
                        const address = [property.location, property.city, property.state]
                            .filter(Boolean)
                            .join(", ");
                        // Top-left badge: listing type (For Sale / For Rent / For Lease)
                        const listingType = String(property.listing_type || "").trim();
                        const listingClass = {
                            sale: "bg-[#E87722]",
                            rent: "bg-blue-600",
                            lease: "bg-purple-600",
                        }[listingType.toLowerCase()] || "bg-gray-700";

                        return (
                            <div
                                key={property.id}
                                className="flex flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm transition hover:shadow-md"
                            >
                                {/* Image + badges */}
                                <div className="relative h-44 w-full shrink-0 bg-gray-100">
                                    {property.main_image ? (
                                        <img
                                            src={property.main_image}
                                            alt={property.title || "Property"}
                                            className="h-full w-full object-cover"
                                        />
                                    ) : (
                                        <div className="flex h-full w-full items-center justify-center text-gray-300">
                                            <FaRegImage size={36} />
                                        </div>
                                    )}

                                    {listingType && (
                                        <span
                                            className={`absolute left-2.5 top-2.5 max-w-[60%] truncate rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize text-white shadow ${listingClass}`}
                                        >
                                            For {listingType}
                                        </span>
                                    )}

                                    {property.property_type && (
                                        <span className="absolute right-2.5 top-2.5 max-w-[40%] truncate rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold capitalize text-[#1A1F36] shadow">
                                            {property.property_type}
                                        </span>
                                    )}

                                </div>

                                <div className="flex flex-1 flex-col px-4 pt-3 pb-3">
                                    {/* Price */}
                                    <div className="flex items-center justify-between gap-2">
                                        <p className="mb-0 truncate text-base font-bold leading-tight text-[#1A1F36]">
                                            {property.price ? (
                                                <>
                                                    <span className="mr-0.5 text-[#E87722]">₹</span>
                                                    {Number(property.price).toLocaleString("en-IN")}
                                                </>
                                            ) : (
                                                "Price on request"
                                            )}
                                        </p>

                                        {/* Property ID */}
                                        {property.property_id && (
                                            <button
                                                type="button"
                                                onClick={() => copyPropertyId(property.property_id)}
                                                className="flex shrink-0 items-center gap-1 rounded-md bg-orange-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#E87722] transition hover:bg-orange-100"
                                                title="Click to copy Property ID"
                                            >
                                                {property.property_id}
                                                <LuCopy size={11} />
                                            </button>
                                        )}
                                    </div>

                                    {/* Title */}
                                    <p
                                        className="mb-0 mt-0.5 flex items-center gap-1.5 text-sm font-medium text-[#001737]"
                                        title={property.title || ""}
                                    >
                                        <LuHouse size={14} className="shrink-0 text-[#E87722]" />
                                        <span className="truncate">{property.title || "-"}</span>
                                    </p>

                                    {/* Address */}
                                    <p className="mb-0 mt-1.5 flex items-center gap-1.5 text-[13px] text-[#62748E]" title={address}>
                                        <LuMapPin size={14} className="shrink-0 text-[#E87722]" />
                                        <span className="truncate">{address || "-"}</span>
                                    </p>

                                    {/* Beds / baths / parking / area */}
                                    <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-[#62748E]">
                                        <span className="flex items-center gap-1.5" title="Bedrooms">
                                            <LuBedDouble size={16} className="text-[#62748E]" />
                                            {property.bedrooms ?? 0}
                                        </span>
                                        <span className="flex items-center gap-1.5" title="Bathrooms">
                                            <LuBath size={16} className="text-[#62748E]" />
                                            {property.bathrooms ?? 0}
                                        </span>
                                        <span className="flex items-center gap-1.5" title="Parking">
                                            <LuCar size={16} className="text-[#62748E]" />
                                            {property.parking ?? 0}
                                        </span>
                                        {property.super_area && (
                                            <span className="flex items-center gap-1.5" title="Super area">
                                                <LuRuler size={15} className="text-[#62748E]" />
                                                {property.super_area}
                                            </span>
                                        )}
                                    </div>

                                    {/* Admin approval (seller / broker properties) */}
                                    {property.approval_status && property.approval_status !== "approved" && (
                                        <div className="mt-2.5">
                                            <ApprovalBadge status={property.approval_status} />
                                            {property.approval_note && (
                                                <p className="mb-0 mt-1.5 line-clamp-3 rounded-lg bg-gray-50 px-2.5 py-1.5 text-[12px] text-[#1A1F36]" title={property.approval_note}>
                                                    <span className="font-semibold">Admin note: </span>
                                                    {property.approval_note}
                                                </p>
                                            )}
                                            {["rejected", "changes_requested"].includes(property.approval_status) && (
                                                <p className="mb-0 mt-1 text-[11px] text-[#62748E]">
                                                    Update the property to resubmit it for approval.
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    {/* Added by */}
                                    <div className="mt-3 border-t border-gray-100 pt-2">
                                        <p className="mb-0 text-[11px] text-[#62748E]">Added by</p>
                                        <AddedBy creator={property.creator} />
                                    </div>

                                    {/* Actions */}
                                    <div className="mt-2 flex items-center justify-between gap-2">
                                        <div className="flex items-center gap-2">
                                            {!showDeleted && can('properties.edit') && (
                                                <Tooltip content="Update Property">
                                                    <Link
                                                        href={`/admin/propertyManagement/propertyUpdate/${property.id}`}
                                                        className={actionButtonClass}
                                                        aria-label="Update property"
                                                    >
                                                        <FaPen size={13} />
                                                    </Link>
                                                </Tooltip>
                                            )}

                                            {!showDeleted && can('properties.delete') && (
                                                <Tooltip content="Move to Trash">
                                                    <button
                                                        type="button"
                                                        onClick={() => handleDeleteClick(property)}
                                                        className={actionButtonClass}
                                                        aria-label="Delete property"
                                                    >
                                                        <FaRegTrashCan size={14} />
                                                    </button>
                                                </Tooltip>
                                            )}

                                            {/* Trash: restore / delete for good */}
                                            {showDeleted && can('properties.delete') && (
                                                <>
                                                    <Tooltip content="Restore Property">
                                                        <button
                                                            type="button"
                                                            onClick={() => setTrashAction({ type: "restore", property })}
                                                            className={actionButtonClass}
                                                            aria-label={`Restore ${property.title}`}
                                                        >
                                                            <FaTrashRestore size={13} />
                                                        </button>
                                                    </Tooltip>
                                                    <Tooltip content="Delete Permanently">
                                                        <button
                                                            type="button"
                                                            onClick={() => setTrashAction({ type: "permanent", property })}
                                                            className={dangerActionButtonClass}
                                                            aria-label={`Permanently delete ${property.title}`}
                                                        >
                                                            <FaRegTrashCan size={14} />
                                                        </button>
                                                    </Tooltip>
                                                </>
                                            )}
                                        </div>

                                        <Link
                                            href={`/admin/propertyManagement/propertyDetail/${property.id}`}
                                            className="flex h-8 items-center gap-1.5 rounded-lg bg-[#E87722] px-4 text-sm font-semibold text-white transition hover:bg-[#d96818]"
                                        >
                                            <LuEye size={15} />
                                            View
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="rounded-xl border border-dashed border-gray-300 bg-white py-14 text-center text-[#62748E]">
                    {showDeleted ? "No deleted properties found" : "No properties found"}
                </div>
            )}

            {/* Pagination */}
            {!loading && total > 0 && (
                <div className="mt-4 rounded-xl border border-gray-100 bg-white p-3 shadow-sm">
                    <Pagination
                        tableProps={tableProps}
                        sizePerPageList={sizePerPageList}
                    />
                </div>
            )}

            {/* Delete Modal */}
            <Tmodal
                isOpen={deleteModalOpen}

                onClose={() => {
                    if (!deleteLoading) {
                        setDeleteModalOpen(false);
                        setSelectedProperty(null);
                    }
                }}

                title="Delete Property"

                footer={
                    <div className="flex gap-3">

                        <button
                            type="button"
                            onClick={() => {
                                setDeleteModalOpen(false);
                                setSelectedProperty(null);
                            }}
                            disabled={deleteLoading}
                            className="px-4 py-2 rounded-lg border border-gray-300 text-gray-700"
                        >
                            Cancel
                        </button>

                        <button
                            type="button"
                            onClick={handleDeleteConfirm}
                            disabled={deleteLoading}
                            className="px-4 py-2 rounded-lg bg-[rgb(232,119,34)] text-white flex items-center gap-2"
                        >

                            {deleteLoading ? (
                                <>
                                    <Spinner
                                        size="sm"
                                        color="white"
                                    />
                                    Deleting...
                                </>
                            ) : (
                                "Confirm"
                            )}

                        </button>

                    </div>
                }
            >

                <p className="text-gray-600">

                    Are you sure you want to delete{" "}

                    <span className="font-semibold text-gray-900">
                        {selectedProperty?.title}
                    </span>

                    ?

                </p>

                <p className="mb-0 text-sm text-[#62748E]">
                    It moves to Trash (Show Deleted Properties) and is hidden from the website.
                    You can restore it from there.
                </p>

            </Tmodal>

            {/* Trash: Restore / Permanent delete */}
            <Tmodal
                isOpen={Boolean(trashAction)}
                onClose={() => !trashLoading && setTrashAction(null)}
                title={trashAction?.type === "restore" ? "Restore Property" : "Delete Permanently"}
                footer={
                    <div className="flex gap-3">
                        <button
                            type="button"
                            onClick={() => setTrashAction(null)}
                            disabled={trashLoading}
                            className="rounded-lg border border-gray-300 px-4 py-2 text-gray-700"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleTrashConfirm}
                            disabled={trashLoading}
                            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-white ${
                                trashAction?.type === "restore" ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"
                            }`}
                        >
                            {trashLoading && <Spinner size="sm" color="white" />}
                            {trashAction?.type === "restore"
                                ? (trashLoading ? "Restoring..." : "Restore")
                                : (trashLoading ? "Deleting..." : "Delete Permanently")}
                        </button>
                    </div>
                }
            >
                <p className="text-gray-600">
                    {trashAction?.type === "restore" ? "Restore " : "Permanently delete "}
                    <span className="font-semibold text-gray-900">{trashAction?.property?.title}</span>?
                </p>

                {trashAction?.type === "restore" ? (
                    <p className="mb-0 text-sm text-[#62748E]">
                        It goes back to the property list with the same status it had
                        (shown on the website again if it was active and approved).
                    </p>
                ) : (
                    <p className="mb-0 text-sm text-red-600">
                        This cannot be undone. The property, its photos and video are removed for good,
                        and it is taken out of buyers&apos; wishlists and compare lists.
                        Enquiries and leads for it are kept.
                    </p>
                )}
            </Tmodal>

        </div>
    );
}
