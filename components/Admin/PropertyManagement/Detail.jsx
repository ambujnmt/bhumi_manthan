"use client";

import React, { useEffect, useState } from "react";
import PageTitle from "../../Breadcrumb/PageTitle";
import { Link } from "@heroui/react";
import { useRouter } from "next/router";
import { getPropertyDetail } from "../../../utils/adminFetchApi";
import { getCachedProperty, saveCachedProperty } from "../../../utils/adminPropertyCache";
import { getFieldRules } from "./propertyFieldRules";
import PropertyPerformance from "./PropertyPerformance";
import { RichTextContent } from "../../RichTextEditor/RichTextEditor";
import {
    FaMapMarkerAlt,
    FaBed,
    FaBath,
    FaCar,
    FaBuilding,
    FaRulerCombined,
    FaCompass,
    FaCalendarAlt,
    FaUser,
    FaPhone,
    FaCheckCircle,
    FaHome,
    FaLayerGroup,
    FaArrowLeft,
} from "react-icons/fa";

export default function Detail() {
    const router = useRouter();

    const { id } = router.query;

    // Property from listing page shows right away; fresh data loads in background
    const [property, setProperty] = useState(() => getCachedProperty(id));
    const [loading, setLoading] = useState(() => !getCachedProperty(id));
    const [error, setError] = useState("");
    const [performance, setPerformance] = useState(null);
    const [failedImage, setFailedImage] = useState(null);

    useEffect(() => {
        if (!router.isReady || !id) return;

        setPerformance(null);

        const cached = getCachedProperty(id);

        if (cached) {
            setProperty(cached);
            setLoading(false);
        }

        const fetchPropertyDetail = async () => {
            setError("");

            try {
                const res = await getPropertyDetail(id);

                console.log(
                    "Property Detail API Response:",
                    res
                );

                if (
                    res?.status &&
                    res?.data?.property
                ) {
                    setProperty(res.data.property);
                    setPerformance(res.data.performance || null);
                    saveCachedProperty(res.data.property);
                } else if (!cached) {
                    setError(
                        res?.message ||
                        "Property not found."
                    );
                }
            } catch (error) {
                console.error(
                    "Failed to fetch property detail:",
                    error
                );

                // Keep showing the cached property if the refresh fails
                if (!cached) {
                    setError(
                        error?.message ||
                        "Something went wrong while fetching property."
                    );
                }
            } finally {
                setLoading(false);
            }
        };

        fetchPropertyDetail();
    }, [router.isReady, id]);

    // Loading
    if (loading) {
        return (
            <div>
                <PageTitle
                    breadCrumbItems={[
                        {
                            label: "Dashboard",
                            path: "/admin/dashboard",
                        },
                        {
                            label: "Property Listing",
                            path: "/admin/propertyManagement/propertyList",
                        },
                        {
                            label: "Detail",
                            active: true,
                        },
                    ]}
                    title="Property Detail"
                />

                {/* Placeholder (first open, nothing cached yet) */}
                <div className="mt-6 grid animate-pulse grid-cols-1 gap-6 lg:grid-cols-3">
                    <div className="space-y-4 lg:col-span-2">
                        <div className="h-72 rounded-xl bg-gray-200" />
                        <div className="space-y-3 rounded-xl bg-white p-5 shadow-sm">
                            <div className="h-5 w-1/2 rounded bg-gray-200" />
                            <div className="h-3 w-4/5 rounded bg-gray-100" />
                            <div className="h-3 w-3/5 rounded bg-gray-100" />
                        </div>
                    </div>
                    <div className="space-y-3 rounded-xl bg-white p-5 shadow-sm">
                        <div className="h-6 w-2/5 rounded bg-gray-200" />
                        <div className="h-3 w-full rounded bg-gray-100" />
                        <div className="h-3 w-4/5 rounded bg-gray-100" />
                        <div className="h-3 w-3/5 rounded bg-gray-100" />
                    </div>
                </div>
            </div>
        );
    }

    // Error
    if (error || !property) {
        return (
            <div>
                <PageTitle
                    breadCrumbItems={[
                        {
                            label: "Dashboard",
                            path: "/admin/dashboard",
                        },
                        {
                            label: "Property Listing",
                            path: "/admin/propertyManagement/propertyList",
                        },
                        {
                            label: "Detail",
                            active: true,
                        },
                    ]}
                    title="Property Detail"
                />

                <div className="bg-white rounded-xl shadow-sm p-10 text-center mt-6">
                    <p className="text-red-500 font-medium">
                        {error || "Property not found."}
                    </p>
                </div>
            </div>
        );
    }

    const formatPrice = (price) => {
        if (!price) return "-";

        return `₹${Number(price).toLocaleString(
            "en-IN"
        )}`;
    };

    const formatDate = (date) => {
        if (!date) return "-";

        return new Date(date).toLocaleString(
            "en-IN",
            {
                day: "2-digit",
                month: "short",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit",
            }
        );
    };

    const value = (data) => {
        if (
            data === null ||
            data === undefined ||
            data === ""
        ) {
            return "-";
        }

        return data;
    };

    // "7650.00" -> "7,650 sq.ft"
    const formatArea = (area) =>
        Number(area) > 0
            ? `${Number(area).toLocaleString("en-IN", { maximumFractionDigits: 2 })} sq.ft`
            : null;

    const formatDay = (date) =>
        date
            ? new Date(date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
            : null;

    const [areaLabel, area] = [
        ["Super Area", property.super_area],
        ["Carpet Area", property.carpet_area],
        ["Plot Area", property.plot_area],
    ].find(([, size]) => Number(size) > 0) || ["Area", null];

    // Fields the form asks for this property type (a plot has no bedrooms)
    const rules = getFieldRules({
        categorySlug: property.category?.slug,
        subSlug: property.sub_category?.slug,
        listingType: property.listing_type,
    });

    // Only what this property has (a plot / shop has no bedrooms)
    const quickStats = [
        { icon: <FaBed />, label: "Bedrooms", value: property.bedrooms },
        { icon: <FaBath />, label: "Bathrooms", value: property.bathrooms },
        { icon: <FaRulerCombined />, label: areaLabel, value: formatArea(area) },
        { icon: <FaCar />, label: "Parking", value: property.parking },
    ].filter((stat) => hasValue(stat.value));

    const place = [property.location, property.city, property.state].filter(Boolean).join(", ");

    return (
        <div className="pb-10">

            {/* Page Title */}
            <PageTitle
                breadCrumbItems={[
                    {
                        label: "Dashboard",
                        path: "/admin/dashboard",
                    },
                    {
                        label: "Property Listing",
                        path: "/admin/propertyManagement/propertyList",
                    },
                    {
                        label: "Detail",
                        active: true,
                    },
                ]}
                title="Property Detail"
            />


            {/* ===================================================== */}
            {/* HERO / PROPERTY HEADER */}
            {/* ===================================================== */}

            <div className="mt-[16px] bg-white rounded-2xl shadow-sm overflow-hidden">

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-0">

                    {/* Main Image */}
                    <div className="relative h-[260px] bg-gray-100 sm:h-[340px] lg:h-auto lg:min-h-[400px]">

                        {property.main_image && failedImage !== property.main_image ? (
                            <img
                                src={property.main_image}
                                alt={property.title}
                                onError={() => setFailedImage(property.main_image)}
                                className="absolute inset-0 h-full w-full object-cover"
                            />
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-gray-400">
                                {property.main_image ? "Image could not be loaded" : "No Property Image"}
                            </div>
                        )}

                        {/* Listing Badge */}
                        <div className="absolute left-[16px] top-[16px]">

                            <span className="px-4 py-2 rounded-full bg-[rgb(232,119,34)] text-white text-sm font-semibold">
                                {value(
                                    property.listing_type
                                )}
                            </span>

                        </div>

                        {/* Status Badge */}
                        <div className="absolute right-[16px] top-[16px]">

                            <span className="px-4 py-2 rounded-full bg-green-500 text-white text-sm font-semibold">
                                {value(
                                    property.status
                                )}
                            </span>

                        </div>

                    </div>

                    {/* Header Details */}
                    <div className="flex flex-col justify-center p-6 lg:p-8">

                        <p className="mb-0 text-sm font-semibold text-[#C2570C]">
                            {[property.property_type, property.configuration].filter(Boolean).join(" · ") || "-"}
                        </p>

                        <h1 className="mb-0 mt-[6px] break-words text-2xl font-bold leading-snug text-[#001737] lg:text-[28px]">
                            {value(property.title)}
                        </h1>

                        {place && (
                            <p className="mb-0 mt-[10px] flex items-start gap-2 text-[15px] leading-6 text-[#62748E]">
                                <FaMapMarkerAlt className="mt-[5px] shrink-0 text-[rgb(232,119,34)]" aria-hidden="true" />
                                {place}
                            </p>
                        )}

                        <div className="mt-[20px] flex flex-wrap items-baseline gap-x-[12px] gap-y-1">
                            <p className="mb-0 text-3xl font-bold text-[#001737]">
                                {formatPrice(property.price)}
                            </p>
                            {Number(property.price_per_sqft) > 0 && (
                                <p className="mb-0 text-sm text-[#62748E]">
                                    {formatPrice(property.price_per_sqft)} per sq.ft
                                </p>
                            )}
                        </div>

                        {/* Quick Stats */}
                        {quickStats.length > 0 && (
                            <div className="mt-[24px] grid grid-cols-2 gap-[10px] sm:gap-[12px] [&>*:last-child:nth-child(odd)]:col-span-2">
                                {quickStats.map((stat) => (
                                    <QuickStat key={stat.label} {...stat} />
                                ))}
                            </div>
                        )}

                    </div>

                </div>

            </div>

            {/* ===================================================== */}
            {/* PERFORMANCE */}
            {/* ===================================================== */}

            {performance && (
                <section className="mt-6">
                    <SectionTitle title="Performance" />
                    <PropertyPerformance performance={performance} />
                </section>
            )}

            {/* ===================================================== */}
            {/* IMAGE GALLERY */}
            {/* ===================================================== */}

            {(property.image_2 ||
                property.image_3 ||
                property.gallery_images?.length > 0 ||
                property.floor_plan_image) && (

                <section className="mt-6">

                    <SectionTitle title="Property Images" />

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

                        {property.image_2 && (
                            <ImageCard
                                src={property.image_2}
                                alt="Property Image 2"
                            />
                        )}

                        {property.image_3 && (
                            <ImageCard
                                src={property.image_3}
                                alt="Property Image 3"
                            />
                        )}

                        {property.gallery_images?.map((image, index) => (
                            <ImageCard
                                key={image}
                                src={image}
                                alt={`Property Image ${index + 1}`}
                            />
                        ))}

                        {property.floor_plan_image && (
                            <ImageCard
                                src={
                                    property.floor_plan_image
                                }
                                alt="Floor Plan"
                                label="Floor Plan"
                            />
                        )}

                    </div>

                </section>
            )}

            {/* ===================================================== */}
            {/* PROPERTY INFORMATION */}
            {/* ===================================================== */}

            <section className="mt-6">

                <SectionTitle title="Property Information" />

                <InfoGrid
                    items={[
                        ["Property ID", property.property_id],
                        ["Property Type", property.property_type],
                        ["Listing Type", property.listing_type],
                        ["Configuration", property.configuration, rules.isVisible("configuration")],
                        ["Property Status", property.status],
                        ["Project", property.project],
                        ["RERA Number", property.rera_number],
                        ["Price", formatPrice(property.price)],
                        ["Price Per Sq.Ft", Number(property.price_per_sqft) > 0 ? formatPrice(property.price_per_sqft) : null, rules.isVisible("price_per_sqft")],
                        ["Super Area", formatArea(property.super_area), rules.isVisible("super_area")],
                        ["Bedrooms", property.bedrooms, rules.isVisible("bedrooms")],
                        ["Bathrooms", property.bathrooms, rules.isVisible("bathrooms")],
                        ["Balconies", property.balconies, rules.isVisible("balconies")],
                        ["Parking", property.parking, rules.isVisible("parking")],
                        ["Floor", property.floor, rules.isVisible("floor")],
                        ["Total Floors", property.total_floors, rules.isVisible("total_floors")],
                        ["Facing", property.facing, rules.isVisible("facing")],
                        ["Furnishing", property.furnishing, rules.isVisible("furnishing")],
                        ["Age of Property", property.age_of_property, rules.isVisible("age_of_property")],
                        ["Ownership", property.ownership, rules.isVisible("ownership")],
                        ["Carpet Area", formatArea(property.carpet_area), rules.isVisible("carpet_area")],
                        ["Plot Area", formatArea(property.plot_area), rules.isVisible("plot_area")],
                        ["Security Deposit", Number(property.security_deposit) > 0 ? formatPrice(property.security_deposit) : null, rules.isVisible("security_deposit")],
                        ["Maintenance", Number(property.maintenance_charges) > 0 ? `${formatPrice(property.maintenance_charges)} / month` : null, rules.isVisible("maintenance_charges")],
                        ["Available From", formatDay(property.available_from), rules.isVisible("available_from")],
                        ["Preferred Tenants", property.preferred_tenants, rules.isVisible("preferred_tenants")],
                        ["Sharing Type", property.pg_sharing, rules.isVisible("pg_sharing")],
                        ["PG For", property.pg_gender, rules.isVisible("pg_gender")],
                        ["Meals", property.pg_meals, rules.isVisible("pg_meals")],
                    ]}
                />

            </section>

            {/* ===================================================== */}
            {/* DESCRIPTION */}
            {/* ===================================================== */}

            <section className="mt-6">

                <SectionTitle title="Description" />

                <div className="bg-white rounded-xl shadow-sm p-6">

                    <RichTextContent
                        value={property.description}
                        className="text-[#62748E] leading-7 break-words"
                    />

                </div>

            </section>

            {/* ===================================================== */}
            {/* LOCATION DETAILS */}
            {/* ===================================================== */}

            <section className="mt-6">

                <SectionTitle title="Location Details" />

                <InfoGrid
                    items={[
                        ["Location", property.location],
                        ["City", property.city],
                        ["State", property.state],
                        ["Latitude", hasValue(property.latitude) ? Number(property.latitude) : null],
                        ["Longitude", hasValue(property.longitude) ? Number(property.longitude) : null],
                        ["Rapid Metro Distance", property.rapid_metro_distance],
                        ["School Distance", property.school_distance],
                        ["Hospital Distance", property.hospital_distance],
                    ]}
                />

            </section>

            {/* ===================================================== */}
            {/* LOCATION IMAGE */}
            {/* ===================================================== */}

            {property.location_image && (

                <section className="mt-6">

                    <SectionTitle title="Location Image" />

                    <div className="bg-white rounded-xl shadow-sm p-5">

                        <img
                            src={property.location_image}
                            alt="Property Location"
                            className="w-full max-h-[450px] object-cover rounded-xl"
                        />

                    </div>

                </section>
            )}

            {/* ===================================================== */}
            {/* AGENT INFORMATION */}
            {/* ===================================================== */}

            <section className="mt-6">

                <SectionTitle title="Agent Information" />

                <div className="bg-white rounded-xl shadow-sm p-6">

                    <div className="flex flex-col items-start gap-6 sm:flex-row">

                        {/* Agent Image */}
                        <div className="shrink-0">

                            {property.agent_image ? (
                                <img
                                    src={
                                        property.agent_image
                                    }
                                    alt={
                                        property.agent_name
                                    }
                                    className="w-24 h-24 rounded-xl object-cover"
                                />
                            ) : (
                                <div className="w-24 h-24 rounded-xl bg-[#001737] flex items-center justify-center">
                                    <FaUser
                                        size={32}
                                        className="text-white"
                                    />
                                </div>
                            )}

                        </div>

                        {/* Agent Details */}
                        <div className="flex-1">

                            <div className="flex flex-wrap items-center gap-[10px]">

                                <h3 className="mb-0 text-xl font-bold text-[#001737]">
                                    {value(
                                        property.agent_name
                                    )}
                                </h3>

                                {property.agent_verified && (
                                    <span className="inline-flex items-center gap-1 text-green-600 text-sm font-medium">
                                        <FaCheckCircle />
                                        Verified
                                    </span>
                                )}

                            </div>

                            <p className="mb-0 mt-1 text-[#62748E]">
                                {value(
                                    property.agent_type
                                )}
                            </p>

                            <div className="mt-[16px] flex flex-wrap gap-x-10 gap-y-[14px]">

                                <InfoItem
                                    label="Experience"
                                    value={
                                        property.agent_experience
                                    }
                                />

                                <InfoItem
                                    label="Phone"
                                    value={
                                        property.agent_phone
                                    }
                                    icon={<FaPhone />}
                                />

                            </div>

                        </div>

                    </div>

                </div>

            </section>

            {/* ===================================================== */}
            {/* AMENITIES */}
            {/* ===================================================== */}

            <section className="mt-6">

                <SectionTitle title="Amenities" />

                <div className="bg-white rounded-xl shadow-sm p-6">

                    {Array.isArray(property.amenities) &&
                    property.amenities.length > 0 ? (
                        <div className="flex flex-wrap gap-[10px]">

                            {property.amenities.map(
                                (amenity, index) => (
                                    <span
                                        key={index}
                                        className="px-4 py-2 rounded-lg bg-orange-50 text-[#001737] text-sm font-medium"
                                    >
                                        {typeof amenity ===
                                        "object"
                                            ? amenity.name ||
                                              "-"
                                            : amenity}
                                    </span>
                                )
                            )}

                        </div>
                    ) : (
                        <p className="mb-0 text-[#62748E]">
                            No amenities added.
                        </p>
                    )}

                </div>

            </section>

            {/* ===================================================== */}
            {/* SYSTEM INFORMATION */}
            {/* ===================================================== */}

            <section className="mt-6">

                <SectionTitle title="System Information" />

                <InfoGrid
                    items={[
                        ["Database ID", property.id],
                        ["Created By", property.creator?.name || property.created_by],
                        ["Created At", formatDate(property.created_at)],
                        ["Updated At", formatDate(property.updated_at)],
                        ["Deleted At", property.deleted_at ? formatDate(property.deleted_at) : null, false],
                    ]}
                />

            </section>

        </div>
    );
}


/* ========================================================= */
/* REUSABLE COMPONENTS */
/* ========================================================= */

const hasValue = (value) => value !== null && value !== undefined && value !== "" && value !== "-";

function SectionTitle({ title }) {
    return (
        <h2 className="mb-[12px] flex items-center gap-[10px] text-lg font-bold text-[#001737]">
            <span className="h-6 w-1 rounded-full bg-[rgb(232,119,34)]" />
            {title}
        </h2>
    );
}


/**
 * White card with label / value pairs: [[label, value, expected = true], ...]
 * Empty items are not shown as "-"; the expected ones are named at the bottom.
 */
function InfoGrid({ items }) {
    const filled = items.filter(([, itemValue]) => hasValue(itemValue));
    const missing = items
        .filter(([, itemValue, expected = true]) => expected && !hasValue(itemValue))
        .map(([label]) => label);

    return (
        <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="grid grid-cols-2 gap-x-6 gap-y-[18px] md:grid-cols-3 xl:grid-cols-4">
                {filled.map(([label, itemValue]) => (
                    <InfoItem key={label} label={label} value={itemValue} />
                ))}
            </div>

            {missing.length > 0 && (
                <p className="mb-0 mt-[18px] border-t border-gray-100 pt-[14px] text-sm text-[#62748E]">
                    Not filled: {missing.join(", ")}
                </p>
            )}
        </div>
    );
}


function InfoItem({ label, value, icon }) {
    return (
        <div className="min-w-0">
            <p className="mb-0 flex items-center gap-1 text-[13px] text-[#62748E]">
                {icon && <span className="text-[rgb(232,119,34)]">{icon}</span>}
                {label}
            </p>
            <p className="mb-0 mt-[2px] break-words text-[15px] font-semibold text-[#1A1F36]">
                {hasValue(value) ? value : "-"}
            </p>
        </div>
    );
}


function QuickStat({ icon, label, value }) {
    return (
        <div className="flex min-w-0 items-center gap-[10px] rounded-xl bg-[#F6F8FC] p-[10px] xl:p-[14px]">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white text-base xl:h-10 xl:w-10 xl:text-lg text-[rgb(232,119,34)]" aria-hidden="true">
                {icon}
            </span>
            <div className="min-w-0">
                <p className="mb-0 text-[13px] leading-5 text-[#62748E]">{label}</p>
                <p className="mb-0 break-words text-sm font-bold leading-5 text-[#001737] xl:text-base xl:leading-6">{value}</p>
            </div>
        </div>
    );
}


function ImageCard({ src, alt, label }) {
    return (
        <div className="relative bg-white rounded-xl shadow-sm overflow-hidden group">

            <img
                src={src}
                alt={alt}
                className="w-full h-[240px] object-cover group-hover:scale-105 transition-transform duration-300"
            />

            {label && (
                <div className="absolute bottom-0 left-0 right-0 bg-[#001737]/80 px-4 py-3">

                    <p className="text-white text-sm font-medium">
                        {label}
                    </p>

                </div>
            )}

        </div>
    );
}
