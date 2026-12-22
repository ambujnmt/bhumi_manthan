"use client";

import { Link } from '@heroui/react'
import { FaBed, FaBath, FaCar } from "react-icons/fa";
import FloorLocation from './FloorLocation';
import PropertyImageSlider from './PropertyImageSlider';
import SimilarProperties from './SimilarProperties';
import PropertyEvents from './PropertyEvents';
import PropertySideForm from './PropertySideForm';
import AgentCard from './AgentCard';
import PropertySpecs, { priceInfo, propertyAddress } from './PropertySpecs';
import TopAgents from '../../Home/Main/HomeSections/TopAgents';
import { resolveVideo } from './PropertyVideo';
import WishlistButton from '../../Common/WishlistButton';
import CompareButton from '../../Common/CompareButton';
import { FaCog, FaRulerCombined, FaCity, FaBuilding, } from "react-icons/fa";
import { FaVectorSquare, FaCompass, FaFileSignature, FaCouch } from "react-icons/fa";
import { FaHome, FaChevronRight, FaArrowLeft } from "react-icons/fa";
import { MdRealEstateAgent, MdApartment, MdVerified } from "react-icons/md";
import { BsChatDotsFill } from "react-icons/bs";
import { FiMapPin } from "react-icons/fi";
import { formatPropertyPrice } from "@/utils/formatPrice";
import PropertyDescription from './PropertyDescription';
import PropertyAmenities from './PropertyAmenities';
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { addRecentlyViewed, getPropertyDetails } from "@/utils/fetchApi";
import {
    clearPostLoginRedirect,
    isBookingAfterLogin,
    rememberBookingAfterLogin,
    rememberPostLoginRedirect,
} from "@/utils/postLoginRedirect";
import { showToast } from "@/store/toast";
import { useUser } from "@/context/UserContext";
import { BookAppointmentButton } from "@/modules/appointments";
import MetaTags from "../../Head/MetaTags";
import { buildPropertySeo } from "@/utils/seo";
import SideAds from "../../Common/Ads/SideAds";
import { openLogin } from "../../../utils/loginPopup";

const inr = (value) =>
    Number(value).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const positive = (value) => value !== null && value !== undefined && value !== "" && Number(value) > 0;

// Price box: big short price (₹1.25 Cr), full amount, price per sq. ft., deposit / maintenance, address
function PriceCard({ property }) {
    const { label, perMonth } = priceInfo(property);
    const hasPrice = positive(property.price);
    const shortPrice = formatPropertyPrice(property.price);
    const fullPrice = hasPrice ? inr(property.price) : null;
    const address = propertyAddress(property);

    // Sale only: saved price per sq. ft. is already in the Property Details grid -> show the worked-out one only
    const perSqft = !perMonth && hasPrice && !positive(property.price_per_sqft) && positive(property.super_area)
        ? Math.round(Number(property.price) / Number(property.super_area))
        : null;

    const extras = [
        perSqft && { label: "Price per sq. ft.", value: `${inr(perSqft)}` },
        positive(property.security_deposit) && { label: "Security Deposit", value: inr(property.security_deposit) },
        positive(property.maintenance_charges) && { label: "Maintenance", value: `${inr(property.maintenance_charges)} / month` },
    ].filter(Boolean);

    return (
        <div className="mt-3 overflow-hidden rounded-xl border border-[#f3d9bf] bg-gradient-to-r from-[#fdf3e7] via-[#fffaf5] to-white">
            <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-[#768198]">{label}</span>
                        {property.listing_type && (
                            <span className="rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-[var(--secondary-color)] ring-1 ring-[#f3d9bf]">
                                For {property.listing_type}
                            </span>
                        )}
                    </div>

                    <p className="mb-0 flex flex-wrap items-baseline gap-x-2 text-[30px] font-bold leading-tight text-[var(--primary-color)] sm:text-[34px]">
                        {shortPrice}
                        {hasPrice && perMonth && <span className="text-base font-medium text-[#62748E]">/ month</span>}
                    </p>

                    {/* Full amount when the big one is short (₹1.25 Cr -> ₹1,25,00,000) */}
                    {fullPrice && fullPrice.replace(/\s/g, "") !== shortPrice.replace(/\s/g, "") && (
                        <p className="mb-0 mt-0.5 text-sm text-[#62748E]">{fullPrice}</p>
                    )}
                </div>

                {extras.length > 0 && (
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                        {extras.map((item) => (
                            <div key={item.label} className="rounded-lg bg-white px-3 py-2 shadow-sm ring-1 ring-gray-100">
                                <p className="mb-0 text-[11px] text-[#768198]">{item.label}</p>
                                <p className="mb-0 text-sm font-bold text-[#202D47]">{item.value}</p>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {address && (
                <div className="flex items-center gap-1.5 border-t border-[#f3d9bf] bg-white/60 px-4 py-2.5 text-sm text-[#62748E] sm:px-5">
                    <FiMapPin className="shrink-0 text-[var(--primary-color)]" aria-hidden="true" />
                    <span className="line-clamp-1">{address}</span>
                </div>
            )}
        </div>
    );
}

// Badges + "Posted on", title with Compare / Wishlist, price card.
// Rendered once for phones (under the photos) and once for tablet / desktop (main column); only one is visible.
function TitleBlock({ property, headingLevel: Heading = "h2" }) {
    return (
        <>
            {/* Badges + posted date */}
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                    {property.configuration && (
                        <span className="rounded-md bg-[#FFECD3] px-2.5 py-1 text-xs font-semibold uppercase text-[var(--primary-color)]">
                            {property.configuration}
                        </span>
                    )}
                    {property.status && (
                        <span className="rounded-md bg-[#F3F7FC] px-2.5 py-1 text-xs font-semibold uppercase text-emerald-500">
                            {property.status}
                        </span>
                    )}
                </div>
                {property.created_at && (
                    <p className="mb-0 whitespace-nowrap text-[12px] text-[#768198]">
                        Posted on{" "}
                        <span className="font-semibold text-[#202D47]">
                            {new Date(property.created_at).toLocaleDateString("en-IN", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                            })}
                        </span>
                    </p>
                )}
            </div>

            {/* Title + Compare / Wishlist (phones: buttons under the title, so the title gets the full width) */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <Heading className="mb-0 text-[22px] font-bold leading-snug text-[var(--text-color1)] sm:text-[28px]">
                    {property.title}
                </Heading>
                <div className="flex shrink-0 items-center gap-2">
                    <CompareButton propertyId={property.id} />
                    <WishlistButton propertyId={property.id} className="h-10 w-10 border border-gray-200" />
                </div>
            </div>

            {/* Price */}
            <PriceCard property={property} />
        </>
    );
}

// "Property ID: PROP-XXXX" pill in the breadcrumb (no copy button; the ID text can still be selected).
function PropertyIdBadge({ id }) {
    return (
        <span className="flex items-center gap-1.5 whitespace-nowrap rounded-full border border-[#f3d9bf] bg-[#fdf3e7] px-3 py-1.5 font-semibold text-[var(--secondary-color)] shadow-sm">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[#62748E]">Property ID</span>
            <span className="select-all tracking-wide">{id}</span>
        </span>
    );
}

export default function PropertyDetails({ clientSeo = false, onEvents }) {
    const params = useParams();
    const id = params?.id;
    const router = useRouter();
    const { user } = useUser();

    const [property, setProperty] = useState(null);
    const [similarProperties, setSimilarProperties] = useState([]);
    const [events, setEvents] = useState([]);

    // Page header shows the LIVE bar from these events
    useEffect(() => {
        onEvents?.(events);
    }, [events, onEvents]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        if (!id) return;

        let cancelled = false;

        const fetchProperty = async () => {
            try {
                setLoading(true);
                setError("");
                // Old property's events (LIVE bar) go away while the new one loads
                setEvents([]);

                const data = await getPropertyDetails(id);

                if (!cancelled) {
                    setProperty(data.property);
                    setSimilarProperties(data.similar_properties || []);
                    setEvents(data.events || []);
                }
            } catch (err) {
                if (!cancelled) {
                    setError(
                        err.message || "Unable to load property details."
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                }
            }
        };

        fetchProperty();

        return () => {
            cancelled = true;
        };
    }, [id]);

    // Logged in customer opened this property -> save in dashboard "Recent View" (once per property per page)
    const viewedId = property?.id;
    const isCustomer = user?.role === "customer";

    useEffect(() => {
        if (!viewedId || !isCustomer) return;

        addRecentlyViewed(viewedId);
    }, [viewedId, isCustomer]);

    // /web/profile ignores the id and always shows the logged in user, which isn't known yet before login
    const contactSeller = () => {
        const chatPath = `/web/profile/me?tab=chat&property=${encodeURIComponent(property.slug || property.id)}`;

        if (!user) {
            rememberPostLoginRedirect(chatPath);
            openLogin(router);
            return;
        }

        // The chat API lets sellers, brokers and admins message customers only
        if (user.role !== "customer") {
            showToast("Contact Seller is available for customer accounts only.", "error");
            return;
        }

        router.push(chatPath);
    };

    // Guest clicked Book Appointment: back here after login, with the booking window open
    const [openBooking, setOpenBooking] = useState(false);
    const listingKey = property?.slug || property?.id;

    const askLoginToBook = () => {
        rememberBookingAfterLogin(listingKey);
        rememberPostLoginRedirect(`/web/propertyDetail/${encodeURIComponent(listingKey)}`);
        openLogin(router);
    };

    useEffect(() => {
        if (!user || !listingKey || !isBookingAfterLogin(listingKey)) return;

        clearPostLoginRedirect();
        setOpenBooking(true);
    }, [user, listingKey]);

    const propertyImages = property
        ? [
            property.main_image,
            ...(Array.isArray(property.gallery_images)
                ? property.gallery_images
                : []),
        ].filter(
            (image, index, images) =>
                typeof image === "string" &&
                image.trim() !== "" &&
                images.indexOf(image) === index
        )
        : [];

    // Same layout as loaded page, so footer/content don't jump (blink)
    if (loading) {
        return (
            <section className="min-h-screen" aria-busy="true" aria-label="Loading property details">
                <div className="container animate-pulse">
                    <div className="my-[40px] flex items-center justify-between gap-3">
                        <div className="h-8 w-72 max-w-full rounded-full bg-gray-200" />
                        <div className="hidden h-8 w-36 rounded-full bg-gray-200 sm:block" />
                    </div>
                    <div className="grid grid-cols-12 gap-4">
                        <div className="xl:col-span-8 lg:col-span-8 md:col-span-8 col-span-12">
                            <div className="h-[280px] w-full rounded-2xl bg-gray-200 sm:h-[350px]" />
                            <div className="mt-3 grid grid-cols-3 gap-[10px] sm:grid-cols-4 lg:grid-cols-5">
                                {[...Array(5)].map((_, i) => (
                                    <div
                                        key={i}
                                        className={`aspect-[4/3] rounded-lg bg-gray-200 ${i >= 3 ? "hidden sm:block" : ""} ${i >= 4 ? "sm:hidden lg:block" : ""}`}
                                    />
                                ))}
                            </div>
                            <div className="mt-[30px] h-24 w-full rounded-lg bg-gray-200" />
                        </div>
                        <div className="xl:col-span-4 lg:col-span-4 md:col-span-4 col-span-12">
                            <div className="h-[460px] w-full rounded-2xl bg-gray-200" />
                        </div>
                    </div>
                </div>
            </section>
        );
    }

    if (error || !property) {
        return (
            <div className="container py-10 text-center">
                <p className="text-red-500">
                    {error || "Property not found."}
                </p>
                <Link href="/web/property/searchProperties">
                    Back to Listings
                </Link>
            </div>
        );
    }
    return (
        <>
            {clientSeo && <MetaTags {...buildPropertySeo(property)} />}
            <section>
                {/* Breadcrumb section */}
                <div className="container">
                    <div className="my-6 flex flex-col gap-3 sm:my-[40px] sm:flex-row sm:items-center sm:justify-between">
                        {/* Breadcrumb */}
                        <nav aria-label="Breadcrumb">
                            <ol className="flex flex-wrap items-center gap-1.5 text-[13px]">
                                {/* Home */}
                                <li>
                                    <Link
                                        href="/"
                                        className="group flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 font-medium text-[#62748E] shadow-sm transition hover:border-[var(--primary-color)] hover:text-[var(--primary-color)]"
                                    >
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--secondary-color)]/10 text-[var(--secondary-color)] transition group-hover:bg-[var(--primary-color)]/10 group-hover:text-[var(--primary-color)]">
                                            <FaHome className="text-[10px]" />
                                        </span>
                                        Home
                                    </Link>
                                </li>

                                <li aria-hidden="true">
                                    <FaChevronRight className="text-[9px] text-gray-400" />
                                </li>

                                {/* Buy Properties */}
                                <li>
                                    <Link
                                        href="/web/property/searchProperties"
                                        className="group flex items-center gap-2 rounded-full border border-gray-200 bg-white px-3 py-1.5 font-medium text-[#62748E] shadow-sm transition hover:border-[var(--primary-color)] hover:text-[var(--primary-color)]"
                                    >
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--secondary-color)]/10 text-[var(--secondary-color)] transition group-hover:bg-[var(--primary-color)]/10 group-hover:text-[var(--primary-color)]">
                                            <MdRealEstateAgent className="text-[12px]" />
                                        </span>
                                        Buy Properties
                                    </Link>
                                </li>

                                <li aria-hidden="true">
                                    <FaChevronRight className="text-[9px] text-gray-400" />
                                </li>

                                {/* Property ID (click to copy) */}
                                {property.property_id && (
                                    <>
                                        <li>
                                            <PropertyIdBadge id={property.property_id} />
                                        </li>

                                        <li aria-hidden="true" className="hidden sm:list-item">
                                            <FaChevronRight className="text-[9px] text-gray-400" />
                                        </li>
                                    </>
                                )}

                                {/* Current Page (phones: hidden, the title is right below the photos) */}
                                <li aria-current="page" className="hidden sm:list-item">
                                    <span className="flex items-center gap-2 rounded-full bg-[var(--secondary-color)] px-3.5 py-1.5 font-semibold text-white shadow-md">
                                        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary-color)] text-white">
                                            <MdApartment className="text-[12px]" />
                                        </span>
                                        {property.title}
                                    </span>
                                </li>
                            </ol>
                        </nav>

                        {/* Back Button */}
                        <Link
                            href="/web/property/searchProperties"
                            className="inline-flex w-fit items-center gap-2 rounded-full border border-[var(--primary-color)] px-4 py-1.5 text-[13px] font-semibold text-[var(--primary-color)] transition hover:bg-[var(--primary-color)] hover:text-white"
                        >
                            <FaArrowLeft className="text-[11px]" />
                            Back to Listings
                        </Link>
                    </div>

                    {/* Accent line */}
                    <div className="-mt-3 mb-5 h-[3px] sm:-mt-6 sm:mb-6 w-full rounded-full bg-gradient-to-r from-[var(--primary-color)] via-[var(--primary-color)]/30 to-transparent" />
                </div>
                {/* // Breadcrumb section */}


                {/* Overview Tab (image slider + enquiry form). Ads (Admin -> Ads, "Property Detail") sit left / right of it */}
                <SideAds page="property_detail" sticky={false} railClass="lg:mt-0">
                <div className="container">
                    <div className="grid grid-cols-12 gap-4">

                        {/* Slider section */}
                        <div className="xl:col-span-8 lg:col-span-8 md:col-span-8 col-span-12">
                            <PropertyImageSlider images={propertyImages} video={resolveVideo(property)} title={property.title} />

                            {/* Phones: title + price right under the photos (before the enquiry form) */}
                            <div className="mt-5 md:hidden">
                                {/* h2 here: the page's one h1 is the tablet / desktop copy */}
                                <TitleBlock property={property} headingLevel="h2" />
                            </div>

                            {/* highlights */}
                            <section className="w-full mt-[30px]">
                                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-center gap-2">
                                        <FaCog className="text-[var(--primary-color)]" size={20} />
                                        <h2 className="text-lg font-bold text-gray-900 mb-0">
                                            Project Highlights
                                        </h2>
                                    </div>

                                    {/* RERA registration number (Property ID stays in the breadcrumb above) */}
                                    {property.rera_number && (
                                        <div
                                            className="flex items-center gap-2 rounded-lg border-[1px] border-green-200 bg-green-50 px-3 py-1.5 text-sm shadow-sm"
                                            title="RERA registration number"
                                        >
                                            <MdVerified className="shrink-0 text-green-600" size={16} aria-hidden="true" />
                                            <span className="whitespace-nowrap text-gray-500">RERA No:</span>
                                            <span className="select-all break-all font-mono font-bold tracking-wide text-[var(--secondary-color)]">
                                                {property.rera_number}
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {/* Highlights Box */}
                                <div className="grid grid-cols-2 gap-3 rounded-lg border border-[#f3d9bf] bg-[#fdf3e7] p-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-0 lg:p-4">
                                    {/* Total Area */}
                                    <div className="flex items-center gap-3 lg:border-r lg:border-[#f0cfae] lg:px-3 lg:first:pl-0">
                                        <FaRulerCombined
                                            className="shrink-0 text-[var(--primary-color)]"
                                            size={28}
                                        />
                                        <div>
                                            <p className="text-sm font-bold leading-tight text-[var(--secondary-color)] mb-2">
                                                10 Acres
                                            </p>
                                            <p className="text-xs text-gray-600 mb-0">Total Area</p>
                                        </div>
                                    </div>

                                    {/* Configurations */}
                                    <div className="flex items-center gap-3 lg:border-r lg:border-[#f0cfae] lg:px-3">
                                        <FaBed className="shrink-0 text-[var(--primary-color)]" size={28} />
                                        <div>
                                            <p className="text-sm font-bold leading-tight text-[var(--secondary-color)] mb-2">
                                                2, 3 &amp; 4 BHK
                                            </p>
                                            <p className="text-xs text-gray-600 mb-0">Configurations</p>
                                        </div>
                                    </div>

                                    {/* Total Towers */}
                                    <div className="flex items-center gap-3 lg:border-r lg:border-[#f0cfae] lg:px-3">
                                        <FaCity className="shrink-0 text-[var(--primary-color)]" size={28} />
                                        <div>
                                            <p className="text-sm font-bold leading-tight text-[var(--secondary-color)] mb-2">
                                                6 Towers
                                            </p>
                                            <p className="text-xs text-gray-600 mb-0">Total Towers</p>
                                        </div>
                                    </div>

                                    {/* Total Units */}
                                    <div className="flex items-center gap-3 lg:px-3">
                                        <FaBuilding
                                            className="shrink-0 text-[var(--primary-color)]"
                                            size={28}
                                        />
                                        <div>
                                            <p className="text-sm font-bold leading-tight text-[var(--secondary-color)] mb-2">
                                                650 Units
                                            </p>
                                            <p className="text-xs text-gray-600 mb-0">Total Units</p>
                                        </div>
                                    </div>
                                </div>
                            </section>
                            {/* // highlights */}
                        </div>
                        {/* // Slider section */}

                        {/* Form section: Enquire Now card ends level with the Project Highlights box */}
                        <div className="xl:col-span-4 lg:col-span-4 md:col-span-4 col-span-12 md:flex md:flex-col">
                            <div className="mx-auto mb-4 w-full max-w-sm">
                                <BookAppointmentButton
                                    bookableType="property"
                                    bookableKey={property.slug || property.id}
                                    title={property.title}
                                    user={user}
                                    onLoginRequired={askLoginToBook}
                                    autoOpen={openBooking}
                                    className="w-full"
                                />
                            </div>
                            <div className="md:flex-1">
                                <PropertySideForm propertyId={id} fill />
                            </div>
                        </div>
                        {/* // Form section */}
                    </div>
                </div>
                </SideAds>
                {/* // Overview Tab */}


                <div className="min-h-screen bg-white">
                    <div className="container py-8">
                        <div className="flex flex-col gap-8 lg:flex-row">
                            {/* ---------------- Main Content ---------------- */}
                            <div className="flex-1">
                                {/* Badges, title, Compare / Wishlist, price (phones: shown right under the photos instead) */}
                                <div className="hidden md:block">
                                    <TitleBlock property={property} headingLevel="h1" />
                                </div>

                                {/* Specs: only the fields of this property type (same rules as admin form) */}
                                <PropertySpecs property={property} />

                                <AgentCard property={property} onChat={contactSeller} />

                                {/* About this property (description + highlights) */}
                                <PropertyDescription property={property} />


                                {/* <AboutPropertyDetail /> */}

                                {/* Amenities (only when the property has some) */}
                                <PropertyAmenities property={property} />

                                <FloorLocation property={property}/>



                                {/* Seller / Agent Information */}
                                {/* <div className="mt-10 border-t border-gray-100 pt-8 pb-4">
                                    <h2 className="mb-3 text-lg font-bold text-gray-900">
                                        Seller / Agent Information
                                    </h2>
                                    <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
                                        <div className="flex items-center gap-3">
                                            <img
                                                src="/assets/img/aarav.png"
                                                alt="Aarav Gupta"
                                                className="h-12 w-12 rounded-full object-cover"
                                            />
                                            <div>
                                                <p className="text-sm font-semibold text-gray-900 mb-1">
                                                    Aarav Gupta
                                                </p>
                                                <p className="text-xs text-gray-500 mb-0">
                                                    Certified Property Consultant · 8 years experience
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            type="button"
                                            className="flex items-center gap-2 rounded-lg text-[var(--primary-color)] px-4 py-2 text-sm font-semibold text-white bg-[var(--primary-color)] hover:bg-[var(--secondary-color)]"
                                        >
                                            <FiPhone className="h-4 w-4" />
                                            Contact Agent
                                        </button>
                                    </div>
                                </div> */}

                                <PropertyEvents events={events} />

                                <SimilarProperties properties={similarProperties} />

                            </div>

                        </div>
                    </div>
                </div>
            </section>

            {/* Sellers / brokers near this property (same slider as home page) */}
            <TopAgents
                near={{ latitude: property.latitude, longitude: property.longitude, city: property.city }}
                nearLabel={property.location || property.city || "This Property"}
                properties={[property, ...similarProperties]}
                propertiesNearby={false}
                className="mt-10"
                grey
            />

            {/* Floating chat button (same flow as Contact Seller) */}
            <button
                type="button"
                onClick={contactSeller}
                aria-label="Chat with seller"
                title="Chat with seller"
                className="fixed bottom-20 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--primary-color)] text-white shadow-lg transition-colors hover:bg-[var(--secondary-color)]"
            >
                <BsChatDotsFill size={24} aria-hidden="true" />
            </button>
        </>
    )
}
