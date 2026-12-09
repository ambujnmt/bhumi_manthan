import React from 'react'
import { Link } from "@heroui/react";
import { LuBuilding2 } from "react-icons/lu";
import { FiMapPin } from "react-icons/fi";
import { formatPropertyPrice, imageFallback } from "../../../utils/formatPrice";
import { cardSpecs, priceInfo, propertyTypeLabel } from "./PropertySpecs";
import WishlistButton from "../../Common/WishlistButton";
import PropertyCardBadge from "../../Common/PropertyCardBadge";

// Same card as home "Featured Properties"
export default function SimilarProperties({ properties = [] }) {
    if (!properties.length) return null;

    return (
        <>
            <div className="mt-10">
                {/* Heading */}
                <div className="mb-3 flex items-center gap-2">
                    <LuBuilding2 className="text-[var(--primary-color)]" size={20} />
                    <h2 className="text-lg font-bold text-gray-900 mb-0">
                        Similar Properties
                    </h2>
                </div>

                <div className="grid grid-cols-12 gap-4">
                    {properties.map((property) => {
                        const place = [property.location, property.city].filter(Boolean).join(", ");
                        const specs = cardSpecs(property);

                        return (
                            <div key={property.id} className="col-span-12 flex xl:col-span-3 lg:col-span-3 md:col-span-6">
                                <Link
                                    href={`/web/propertyDetail/${property.slug || property.id}`}
                                    className="relative mb-4 flex w-full flex-col items-stretch overflow-hidden rounded-lg bg-white shadow-md transition-shadow hover:shadow-lg"
                                >
                                    <div className="relative w-full">
                                        <img
                                            src={property.main_image || "/assets/img/prop-1.png"}
                                            onError={imageFallback("/assets/img/prop-1.png")}
                                            alt={property.title}
                                            loading="lazy"
                                            decoding="async"
                                            className="w-full h-48 object-cover bg-gray-100"
                                        />
                                        {/* Admin "Card Badge": None = no badge */}
                                        <PropertyCardBadge property={property} className="absolute left-[10px] top-[10px] max-w-[60%]" />
                                        <WishlistButton propertyId={property.id} className="absolute top-[10px] right-[10px]" />
                                    </div>
                                    <div className="flex flex-1 flex-col px-3 pb-3 pt-2.5">
                                        {/* Type: "Shop" / "PG" / "3 BHK Apartment" (+ For Rent / Lease) */}
                                        <div className="mb-0.5 flex items-center justify-between gap-2">
                                            <span className="line-clamp-1 text-[12px] font-semibold text-[var(--primary-color)]">
                                                {propertyTypeLabel(property)}
                                            </span>
                                            {property.listing_type && property.listing_type !== "Sale" && (
                                                <span className="shrink-0 rounded bg-[#EEF4FB] px-1.5 py-[1px] text-[10px] font-semibold text-[var(--secondary-color)]">
                                                    For {property.listing_type}
                                                </span>
                                            )}
                                        </div>
                                        <h3 className="mb-0 text-[16px] font-semibold leading-snug text-[var(--text-color1)] line-clamp-1">{property.title}</h3>
                                        <p className="mb-0 mt-1 flex items-center text-[12px] text-[var(--text-color2)]">
                                            <FiMapPin className="shrink-0" />&nbsp; <span className="line-clamp-1">{place || "-"}</span>
                                        </p>
                                        <h5 className="mb-0 mt-1 text-[18px] font-bold leading-tight text-[var(--primary-color)]">
                                            {formatPropertyPrice(property.price)}
                                            {property.price && priceInfo(property).perMonth && (
                                                <span className="text-[12px] font-medium text-[var(--text-color2)]"> / month</span>
                                            )}
                                        </h5>
                                        {/* pushes divider + facts to the bottom, so every card in a row is the same height */}
                                        <div className="mt-auto" />
                                        <div className="my-2 w-full border-t border-slate-200"></div>
                                        {/* Facts by type: beds / baths / area, plot area, washrooms, PG sharing ... */}
                                        <div className="flex min-h-[16px] flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-[var(--text-color2)]">
                                            {specs.length > 0 ? (
                                                specs.map(({ icon: Icon, text }) => (
                                                    <span key={text} className="flex items-center gap-1">
                                                        <Icon className="shrink-0" size={11} aria-hidden="true" /> {text}
                                                    </span>
                                                ))
                                            ) : (
                                                <span>{property.status || "-"}</span>
                                            )}
                                        </div>
                                    </div>
                                </Link>
                            </div>
                        );
                    })}
                </div>
            </div>
        </>
    )
}
