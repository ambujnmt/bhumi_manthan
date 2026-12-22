"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import PageTitle from "../../Breadcrumb/PageTitle";
import { createProperty, geocodeAddress } from "@/utils/adminFetchApi";
import { FiPlus, FiX } from "react-icons/fi";
import RichTextEditor from "../../RichTextEditor/RichTextEditor";
import { showToast } from "../../../store/toast";
import { useUser } from "../../../context/UserContext";
import { getProfile } from "../../../utils/fetchApi";
import { MAX_IMAGE_KB, pickImageFile } from "../../../utils/imageLimit";
import LocationFields from "./LocationFields";
import CategoryFields from "./CategoryFields";
import PropertyVideoField, { appendVideo, emptyVideo } from "./PropertyVideoField";
import PropertySeoFields from "./PropertySeoFields";
import AmenitiesField, { appendAmenities } from "./AmenitiesField";
import ReraField, { validateRera } from "./ReraField";
import ImageSizeNote, { PROPERTY_IMAGE_SIZES } from "./ImageSizeNote";
import FilePreview from "./FilePreview";
import {
    TYPE_FIELD_DEFAULTS,
    applyFieldRules,
    cleanHiddenFields,
    getFieldRules,
    withTypeFields,
} from "./propertyFieldRules";

// Sections that always show (they have their own content: category, location, agent checkbox)
const KEEP_SECTIONS = ["Basic Property Information", "Location Details", "Agent Details"];

const initialForm = {
    // carpet / plot area, rent, PG ... (shown by property type)
    ...TYPE_FIELD_DEFAULTS,
    title: "",
    slug: "",
    meta_title: "",
    meta_description: "",
    meta_keywords: "",
    category_id: "",
    sub_category_id: "",
    listing_type: "Sale",
    configuration: "",
    status: "Ready to Move",
    price: "",
    price_per_sqft: "",
    location: "",
    city: "",
    rera_number: "",
    state: "",
    description: "",
    super_area: "",
    bedrooms: "",
    bathrooms: "",
    parking: "",
    floor: "",
    total_floors: "",
    facing: "",
    furnishing: "",
    balconies: "",
    project: "",
    agent_name: "",
    agent_type: "Broker",
    agent_experience: "",
    agent_phone: "",
    agent_verified: true,
    is_featured: false,
    is_luxury: false,
    badge: "",
    latitude: "",
    longitude: "",
};

const initialImages = {
    main_image: null,
    floor_plan_image: null,
};

// Each "Add More" slot -> sent as gallery_images[]
const newImageSlot = () => ({ id: Date.now() + Math.random(), file: null });

// "More Images": at least 4 required, so 4 boxes by default (extra boxes can be removed with X).
// Same rule in backend (ManagesProperties::MIN_GALLERY_IMAGES)
const MIN_GALLERY_IMAGES = 4;
const DEFAULT_EXTRA_SLOTS = MIN_GALLERY_IMAGES;
const defaultImageSlots = () => Array.from({ length: DEFAULT_EXTRA_SLOTS }, newImageSlot);

const fieldSections = [
    {
        title: "Basic Property Information",
        fields: [
            { name: "title", label: "Property Title", required: true, placeholder: "3 BHK Luxury Apartment" },
            {
                name: "listing_type",
                label: "Listing Type",
                type: "select",
                required: true,
                options: ["Sale", "Rent", "Lease"],
            },
            { name: "configuration", label: "Configuration", placeholder: "3 BHK" },
            {
                name: "status",
                label: "Property Status",
                type: "select",
                options: ["Ready to Move", "Under Construction", "Upcoming"],
            },
            { name: "project", label: "Project Name", placeholder: "ABC Heights" },
            { name: "description", label: "Description", type: "textarea", full: true },
        ],
    },
    {
        title: "Pricing and Area",
        fields: [
            { name: "price", label: "Price (₹)", type: "number", required: true, placeholder: "8500000" },
            { name: "price_per_sqft", label: "Price per Sq. Ft. (₹)", type: "number", placeholder: "7500" },
            { name: "super_area", label: "Super Area (sq. ft.)", type: "number", placeholder: "1250" },
        ],
    },
    {
        title: "Property Details",
        fields: [
            { name: "bedrooms", label: "Bedrooms", type: "number" },
            { name: "bathrooms", label: "Bathrooms", type: "number" },
            { name: "balconies", label: "Balconies", type: "number" },
            { name: "parking", label: "Parking", placeholder: "1 Covered" },
            { name: "floor", label: "Floor Number", type: "number" },
            { name: "total_floors", label: "Total Floors", type: "number" },
            {
                name: "facing",
                label: "Facing",
                type: "select",
                options: ["East", "West", "North", "South", "North-East", "North-West", "South-East", "South-West"],
            },
            {
                name: "furnishing",
                label: "Furnishing",
                type: "select",
                options: ["Furnished", "Semi Furnished", "Unfurnished"],
            },
        ],
    },
    {
        title: "Location Details",
        // State -> City -> Locality / Sector rendered by <LocationFields />
        fields: [],
    },
    {
        title: "Agent Details",
        fields: [
            { name: "agent_name", label: "Agent Name", placeholder: "Rahul Sharma" },
            {
                name: "agent_type",
                label: "Agent Type",
                type: "select",
                options: ["Broker", "Owner", "Builder", "Agent"],
            },
            { name: "agent_experience", label: "Experience", placeholder: "8 Years" },
            { name: "agent_phone", label: "Agent Phone", type: "tel", placeholder: "9876543210" },
        ],
    },
];

// + carpet / plot area, rent and PG fields (shown by property type)
const allSections = withTypeFields(fieldSections);

const otherImageFields = [
    { name: "floor_plan_image", label: "Floor Plan Image", size: PROPERTY_IMAGE_SIZES.floor },
];

const fileInputClass =
    "mt-1.5 block w-full rounded-lg border border-gray-300 bg-white text-sm text-[#62748E] file:mr-3 file:border-0 file:bg-[#001737] file:px-3 file:py-2.5 file:text-white hover:file:bg-[#E87722]";

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100";

const labelClass = "block text-sm font-medium text-[#283A86]";

// Preview of selected file (same style as Update page); URL freed on change / unmount

export default function Create() {
    const [form, setForm] = useState(initialForm);
    const [images, setImages] = useState(initialImages);
    const [extraImages, setExtraImages] = useState(defaultImageSlots);
    const [video, setVideo] = useState(emptyVideo);
    const [amenities, setAmenities] = useState([]); // ["Lift", "Gym", ...]
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("");
    const [geoStatus, setGeoStatus] = useState(""); // "", loading, found, error
    const [reraSubmitted, setReraSubmitted] = useState(false); // show RERA error after a submit try
    const formRef = useRef(null);

    // Category + Property Type + Listing Type -> fields to show / required
    const [selection, setSelection] = useState({ categorySlug: "", subSlug: "" });
    const rules = useMemo(
        () => getFieldRules({ ...selection, listingType: form.listing_type }),
        [selection, form.listing_type]
    );
    const sections = useMemo(() => applyFieldRules(allSections, rules, KEEP_SECTIONS), [rules]);

    // Listing type / status not allowed for this type (e.g. PG -> Rent, Plot -> Ready to Register)
    useEffect(() => {
        setForm((previous) => {
            const patch = {};

            if (previous.listing_type !== rules.listing) patch.listing_type = rules.listing;
            if (previous.status && !rules.statusOptions.includes(previous.status)) patch.status = rules.statusOptions[0];

            return Object.keys(patch).length ? { ...previous, ...patch } : previous;
        });
    }, [rules]);

    // Auto latitude/longitude from address (debounced)
    useEffect(() => {
        const { location, city, state } = form;

        if (!city.trim()) {
            setGeoStatus("");
            setForm((previous) => ({ ...previous, latitude: "", longitude: "" }));
            return;
        }

        setGeoStatus("loading");

        const timer = setTimeout(async () => {
            try {
                const res = await geocodeAddress({ location, city, state });

                setForm((previous) => ({
                    ...previous,
                    latitude: res?.data?.latitude ?? "",
                    longitude: res?.data?.longitude ?? "",
                }));
                setGeoStatus("found");
            } catch (error) {
                setForm((previous) => ({ ...previous, latitude: "", longitude: "" }));
                setGeoStatus("error");
            }
        }, 800);

        return () => clearTimeout(timer);
    }, [form.location, form.city, form.state]);

    // Add More Images
    const addImageSlot = () => {
        setExtraImages((previous) => [...previous, newImageSlot()]);
    };

    // Never fewer than 4 boxes
    const removeImageSlot = (id) => {
        setExtraImages((previous) => {
            const left = previous.filter((slot) => slot.id !== id);
            return left.length >= MIN_GALLERY_IMAGES ? left : [...left, newImageSlot()];
        });
    };

    const galleryCount = extraImages.filter((slot) => slot.file).length;

    const handleExtraImageChange = (id, file) => {
        setExtraImages((previous) =>
            previous.map((slot) => (slot.id === id ? { ...slot, file } : slot))
        );
    };

    // Preview X: remove the chosen picture, keep the box
    const clearImageSlot = (id) => {
        setExtraImages((previous) =>
            previous.map((slot) => (slot.id === id ? { ...slot, file: null, inputKey: (slot.inputKey || 0) + 1 } : slot))
        );
    };
    const handleChange = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value,
        }));
    };

    const handleImageChange = (event) => {
        const { name } = event.target;
        const file = pickImageFile(event); // null if > 200 KB

        setImages((previous) => ({
            ...previous,
            [name]: file,
        }));
    };

    // Remove selected image (preview X) + clear file input
    const removeImage = (name) => {
        setImages((previous) => ({ ...previous, [name]: null }));

        const input = document.getElementById(name);
        if (input) {
            input.value = "";
        }
    };

    // Seller / broker listing limit (from /profile). Limit used -> banner + submit disabled.
    const { user, updateUser } = useUser() || {};
    const quota = user?.listing_quota;
    const limitReached = Boolean(
        quota && !quota.unlimited && quota.limit != null && Number(quota.remaining) <= 0
    );

    // Fresh quota after a property is added
    const refreshQuota = async () => {
        try {
            const res = await getProfile();
            if (res?.data?.user) updateUser?.({ ...user, ...res.data.user });
        } catch {
            // keep the old quota; the API still blocks over-limit listings
        }
    };

 const handleSubmit = async (event) => {
    event.preventDefault();

    if (limitReached) {
        setMessage(`Your free listing limit (${quota.limit}) is used. Please buy a plan or contact admin.`);
        setMessageType("error");
        return;
    }

    // RERA format (optional field): stop here and show the error under the box
    const reraError = validateRera(form.rera_number);

    if (reraError) {
        setReraSubmitted(true);
        showToast(reraError, "error");
        document.getElementById("rera_number")?.scrollIntoView({ behavior: "smooth", block: "center" });
        document.getElementById("rera_number")?.focus({ preventScroll: true });
        return;
    }

    if (!images.main_image) {
        showToast("Main Property Image is required.", "error");
        document.getElementById("main_image")?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    }

    // At least 4 More Images
    if (galleryCount < MIN_GALLERY_IMAGES) {
        showToast(`Please upload at least ${MIN_GALLERY_IMAGES} More Images (${galleryCount} added).`, "error");
        document.getElementById("more_images_field")?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
    }

    setLoading(true);
    setMessage("");
    setMessageType("");

    try {
        // Create FormData for the API request
        const formData = new FormData();

        // Add all property form fields (fields hidden for this property type are sent empty)
Object.entries(cleanHiddenFields(form, rules)).forEach(([key, value]) => {
    if (value !== null && value !== undefined) {
        if (typeof value === "boolean") {
            // Laravel boolean validation accepts "1" or "0"
            formData.append(key, value ? "1" : "0");
        } else {
            formData.append(key, value);
        }
    }
});
        // Add selected single images
        Object.entries(images).forEach(([key, file]) => {
            if (file) {
                formData.append(key, file);
            }
        });

        // Add more images -> gallery_images[]
        extraImages.forEach((slot) => {
            if (slot.file) {
                formData.append("gallery_images[]", slot.file);
            }
        });

        appendVideo(formData, video);
        appendAmenities(formData, amenities);

        // Call the create property API
        const response = await createProperty(formData);

        // Display success toast
        showToast(response?.message || "Property created successfully.");
        refreshQuota();

        // Reset React form state
        setForm({ ...initialForm });
        setImages({ ...initialImages });
        setExtraImages(defaultImageSlots());
        setVideo(emptyVideo());
        setAmenities([]);

        // Safely reset native form inputs and file inputs
        if (formRef.current) {
            formRef.current.reset();
        }

    } catch (error) {
        // No console.error: expected API errors (e.g. listing limit) would open the Next dev error overlay
        setMessage(
            error?.message || "Failed to create property."
        );
        setMessageType("error");

        showToast(error?.message || "Failed to create property.", "error");

    } finally {
        setLoading(false);
    }
};

    return (
        <div className="min-h-screen">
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

            <div className="mx-auto mt-4 w-full  ">
                <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
          

                    {/* Festival offer running: unlimited listings for everyone */}
                    {quota?.offer && (
                        <div role="status" className="mx-4 mt-5 rounded-xl border border-purple-200 bg-purple-50 px-4 py-3 text-sm text-purple-900">
                            <b>{quota.offer.title || "Festival offer"}:</b> post as many properties as you like till{" "}
                            <b>{new Date(quota.offer.ends_at).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</b>.
                        </div>
                    )}

                    {limitReached && (
                        <div
                            role="alert"
                            className="mx-4 mt-5 flex flex-col gap-3 rounded-xl border border-orange-200 bg-orange-50 px-4 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                            <div>
                                <p className="mb-0 text-sm font-bold text-[#001737]">
                                    {quota.plan_expired ? "Your plan has expired" : "Listing limit reached"}
                                </p>
                                <p className="mb-0 mt-0.5 text-sm text-[#62748E]">
                                    {quota.plan_expired
                                        ? `${quota.plan_name || "Your plan"} expired on ${quota.plan_expires_at}. Your ${quota.used} listed ${quota.used === 1 ? "property stays" : "properties stay"} on the website${quota.limit > 0 ? ` (free limit ${quota.limit})` : ""}. Renew your plan to add new properties.`
                                        : `You have used ${quota.used} of ${quota.limit} ${quota.source === "plan" ? `listings in your ${quota.plan_name} plan` : "free listings"}. Buy a plan or contact admin to add more properties.`}
                                </p>
                            </div>
                            <a
                                href="/web/plans"
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#E87722] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#cf681b]"
                            >
                                View Plans
                            </a>
                        </div>
                    )}

                    {message && !(limitReached && messageType === "error") && (
                        <div
                            role={messageType === "error" ? "alert" : "status"}
                            aria-live="polite"
                            className={`mx-4 mt-5 rounded-lg border px-4 py-3 text-sm ${
                                messageType === "success"
                                    ? " text-green-800"
                                    : " text-red-700"
                            }`}
                        >
                            <div className="flex items-start gap-2">
                                <span className="font-bold">
                                    {messageType === "success" ? "✓" : "!"}
                                </span>
                                <p>{message}</p>
                            </div>
                        </div>
                    )}

                    <form  ref={formRef} onSubmit={handleSubmit} className="px-4 py-5 sm:py-7">
                        {rules.kind && (
                            <p className="mb-6 rounded-lg border border-orange-100 bg-orange-50 px-4 py-2.5 text-sm text-[#283A86]">
                                Showing fields for <span className="font-semibold">{rules.listing}</span> of this property type. Fields marked <span className="text-red-500">*</span> are required.
                            </p>
                        )}

                        {sections.map((section) => (
                            <section
                                key={section.title}
                                className="mb-8"
                            >
                                <h3 className="mb-5 border-b border-gray-100 pb-3 text-base font-bold text-[#001737]">
                                    {section.title}
                                </h3>

                                <div className="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                                    {/* Category -> Sub Category (saved as property_type) */}
                                    {section.title === "Basic Property Information" && (
                                        <CategoryFields
                                            values={form}
                                            onChange={(patch) =>
                                                setForm((previous) => ({ ...previous, ...patch }))
                                            }
                                            onSelection={setSelection}
                                            inputClass={inputClass}
                                            labelClass={labelClass}
                                        />
                                    )}

                                    {section.title === "Location Details" && (
                                        <LocationFields
                                            values={form}
                                            onChange={(patch) =>
                                                setForm((previous) => ({ ...previous, ...patch }))
                                            }
                                            inputClass={inputClass}
                                            labelClass={labelClass}
                                        />
                                    )}

                                    {section.fields.map((field) => (
                                        <div
                                            key={field.name}
                                            className={
                                                field.full
                                                    ? "sm:col-span-2 lg:col-span-3"
                                                    : ""
                                            }
                                        >
                                            <label
                                                htmlFor={field.name}
                                                className={labelClass}
                                            >
                                                {field.label}
                                                {field.required && (
                                                    <span className="ml-1 text-red-500">
                                                        *
                                                    </span>
                                                )}
                                            </label>

                                            {field.type === "textarea" ? (
                                                <div className="mt-1.5">
                                                    <RichTextEditor
                                                        value={form[field.name]}
                                                        onChange={(html) =>
                                                            setForm((previous) => ({
                                                                ...previous,
                                                                [field.name]: html,
                                                            }))
                                                        }
                                                        placeholder="Enter property description"
                                                        plainPaste
                                                    />
                                                </div>
                                            ) : field.type === "select" ? (
                                                <select
                                                    id={field.name}
                                                    name={field.name}
                                                    value={form[field.name]}
                                                    onChange={handleChange}
                                                    required={field.required}
                                                    className={inputClass}
                                                >
                                                    <option value="">
                                                        Select {field.label}
                                                    </option>

                                                    {field.options.map(
                                                        (option) => (
                                                            <option
                                                                key={option}
                                                                value={option}
                                                            >
                                                                {option}
                                                            </option>
                                                        )
                                                    )}
                                                </select>
                                            ) : (
                                                <input
                                                    id={field.name}
                                                    name={field.name}
                                                    type={field.type || "text"}
                                                    value={form[field.name]}
                                                    onChange={handleChange}
                                                    required={field.required}
                                                    step={field.step}
                                                    min={
                                                        field.type === "number"
                                                            ? "0"
                                                            : undefined
                                                    }
                                                    placeholder={
                                                        field.placeholder || ""
                                                    }
                                                    className={inputClass}
                                                />
                                            )}
                                        </div>
                                    ))}
                                </div>

                                {section.title === "Location Details" && (
                                    <div className="mt-5 grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                                        {["latitude", "longitude"].map((name) => (
                                            <div key={name}>
                                                <label htmlFor={name} className={labelClass}>
                                                    {name === "latitude" ? "Latitude" : "Longitude"}
                                                    <span className="ml-1 text-xs font-normal text-[#62748E]">
                                                        (auto from address)
                                                    </span>
                                                </label>
                                                <input
                                                    id={name}
                                                    type="text"
                                                    value={form[name]}
                                                    readOnly
                                                    placeholder={
                                                        geoStatus === "loading"
                                                            ? "Finding location..."
                                                            : "Enter city to auto-fill"
                                                    }
                                                    className={`${inputClass} cursor-not-allowed bg-gray-50`}
                                                />
                                            </div>
                                        ))}

                                        {/* RERA Number: own column, formatted + validated */}
                                        <ReraField
                                            value={form.rera_number}
                                            onChange={(rera_number) =>
                                                setForm((previous) => ({ ...previous, rera_number }))
                                            }
                                            state={form.state}
                                            inputClass={inputClass}
                                            labelClass={labelClass}
                                            showError={reraSubmitted}
                                        />

                                        {/* Location lookup status (below latitude / longitude) */}
                                        {geoStatus && (
                                            <div className="-mt-3 text-xs sm:col-span-2 lg:col-span-3">
                                                {geoStatus === "loading" && (
                                                    <span className="text-[#62748E]">Finding location...</span>
                                                )}
                                                {geoStatus === "found" && (
                                                    <span className="text-green-700">✓ Location found</span>
                                                )}
                                                {geoStatus === "error" && (
                                                    <span className="text-red-600">
                                                        Location not found. Check locality / city / state.
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                )}

                                {section.title === "Agent Details" && (
                                    <label className="mt-5 flex cursor-pointer items-center gap-3 text-sm font-medium text-[#1A1F36]">
                                        <input
                                            type="checkbox"
                                            checked={form.agent_verified}
                                            onChange={(event) =>
                                                setForm((previous) => ({
                                                    ...previous,
                                                    agent_verified:
                                                        event.target.checked,
                                                }))
                                            }
                                            className="h-4 w-4 accent-[#E87722]"
                                        />
                                        Agent is verified
                                    </label>
                                )}
                            </section>
                        ))}

                        {/* Homepage Display */}
                        <section className="mb-8">
                            <h3 className="mb-2 border-b border-gray-100 pb-3 text-base font-bold text-[#001737]">
                                Homepage Display
                            </h3>

                            <p className="mb-5 text-sm text-[#62748E]">
                                Show this property in homepage sections (website and mobile app, nearest first).
                            </p>

                            <div className="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2 lg:grid-cols-3">
                                <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-[#1A1F36]">
                                    <input
                                        type="checkbox"
                                        checked={form.is_featured}
                                        onChange={(event) =>
                                            setForm((previous) => ({ ...previous, is_featured: event.target.checked }))
                                        }
                                        className="h-4 w-4 accent-[#E87722]"
                                    />
                                    Featured Properties
                                </label>

                                <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-[#1A1F36]">
                                    <input
                                        type="checkbox"
                                        checked={form.is_luxury}
                                        onChange={(event) =>
                                            setForm((previous) => ({ ...previous, is_luxury: event.target.checked }))
                                        }
                                        className="h-4 w-4 accent-[#E87722]"
                                    />
                                    Premium Luxury Listings
                                </label>
                            </div>
                        </section>

                        <section className="mb-8">
                            <h3 className="mb-2 border-b border-gray-100 pb-3 text-base font-bold text-[#001737]">
                                Property Images
                            </h3>

                            <p className="mb-5 text-sm text-[#62748E]">
                                Upload JPG, PNG or WEBP images, max{" "}
                                <span className="font-semibold text-[#001737]">{MAX_IMAGE_KB} KB</span>{" "}
                                each. The main image is required.
                            </p>

                            {/* Main Image */}
                            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                <div>
                                    <label htmlFor="main_image" className={labelClass}>
                                        Main Property Image
                                        <span className="ml-1 text-red-500">*</span>
                                    </label>

                                    <FilePreview
                                        file={images.main_image}
                                        alt="Main Property Image"
                                        onRemove={() => removeImage("main_image")}
                                    />

                                    <input
                                        id="main_image"
                                        name="main_image"
                                        type="file"
                                        accept="image/*"
                                        required
                                        onChange={handleImageChange}
                                        className={fileInputClass}
                                    />

                                    {images.main_image && (
                                        <p className="mt-1.5 truncate text-xs text-green-700">
                                            Selected: {images.main_image.name}
                                        </p>
                                    )}

                                    <ImageSizeNote size={PROPERTY_IMAGE_SIZES.main} file={images.main_image} />
                                </div>
                            </div>

                            {/* Add More Images */}
                            <div id="more_images_field" className="mt-6">
                                <label className={labelClass}>
                                    More Images <span className="text-red-500">*</span>{" "}
                                    <span className={`text-xs font-semibold ${galleryCount >= MIN_GALLERY_IMAGES ? "text-green-700" : "text-red-500"}`}>
                                        ({galleryCount}/{MIN_GALLERY_IMAGES} minimum)
                                    </span>
                                </label>
                                <p className="mb-0 mt-1 text-xs text-[#62748E]">
                                    Min {MIN_GALLERY_IMAGES} images · {PROPERTY_IMAGE_SIZES.gallery.width} × {PROPERTY_IMAGE_SIZES.gallery.height} px ({PROPERTY_IMAGE_SIZES.gallery.ratio})
                                </p>

                                {extraImages.length > 0 && (
                                    <div className="mt-1.5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                        {extraImages.map((slot, index) => (
                                            <div key={slot.id}>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs text-[#62748E]">
                                                        Image {index + 1}
                                                    </span>
                                                    {extraImages.length > MIN_GALLERY_IMAGES && (
                                                    <button
                                                        type="button"
                                                        onClick={() => removeImageSlot(slot.id)}
                                                        className="text-red-500 hover:text-red-700"
                                                        aria-label={`Remove image ${index + 1}`}
                                                    >
                                                        <FiX size={16} />
                                                    </button>
                                                    )}
                                                </div>

                                                {/* Chosen picture shows here */}
                                                <FilePreview
                                                    file={slot.file}
                                                    alt={`Image ${index + 1}`}
                                                    className="h-28"
                                                    onRemove={() => clearImageSlot(slot.id)}
                                                />

                                                <input
                                                    key={`${slot.id}-${slot.inputKey || 0}`}
                                                    type="file"
                                                    accept="image/*"
                                                    onChange={(event) =>
                                                        handleExtraImageChange(
                                                            slot.id,
                                                            pickImageFile(event)
                                                        )
                                                    }
                                                    className={fileInputClass}
                                                />

                                                {slot.file && (
                                                    <p className="mt-1.5 truncate text-xs text-green-700">
                                                        Selected: {slot.file.name}
                                                    </p>
                                                )}

                                                <ImageSizeNote size={PROPERTY_IMAGE_SIZES.gallery} file={slot.file} />
                                            </div>
                                        ))}
                                    </div>
                                )}

                                <button
                                    type="button"
                                    onClick={addImageSlot}
                                    className="mt-3 inline-flex items-center gap-2 rounded-lg border border-dashed border-[#E87722] px-4 py-2 text-sm font-semibold text-[#E87722] transition hover:bg-orange-50"
                                >
                                    <FiPlus size={16} />
                                    Add More Image
                                </button>
                            </div>

                            {/* Floor Plan Image */}
                            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                {otherImageFields.map((imageField) => (
                                    <div key={imageField.name}>
                                        <label
                                            htmlFor={imageField.name}
                                            className={labelClass}
                                        >
                                            {imageField.label}
                                        </label>

                                        <FilePreview
                                            file={images[imageField.name]}
                                            alt={imageField.label}
                                            onRemove={() => removeImage(imageField.name)}
                                        />

                                        <input
                                            id={imageField.name}
                                            name={imageField.name}
                                            type="file"
                                            accept="image/*"
                                            onChange={handleImageChange}
                                            className={fileInputClass}
                                        />

                                        {images[imageField.name] && (
                                            <p className="mt-1.5 truncate text-xs text-green-700">
                                                Selected:{" "}
                                                {images[imageField.name].name}
                                            </p>
                                        )}

                                        <ImageSizeNote size={imageField.size} file={images[imageField.name]} />
                                    </div>
                                ))}
                            </div>
                        </section>

                        <div className="mb-8">
                            <AmenitiesField value={amenities} onChange={setAmenities} labelClass={labelClass} inputClass={inputClass} />
                        </div>

                        <PropertyVideoField value={video} onChange={setVideo} labelClass={labelClass} inputClass={inputClass} fileInputClass={fileInputClass} />

                        <PropertySeoFields
                            values={form}
                            onChange={(patch) =>
                                setForm((previous) => ({ ...previous, ...patch }))
                            }
                            inputClass={inputClass}
                            labelClass={labelClass}
                        />

                        <div className="flex flex-col-reverse justify-end gap-3 border-t border-gray-200 pt-6 sm:flex-row">
                            <button
                                type="button"
                                disabled={loading}
                                onClick={() => {
                                    setForm({ ...initialForm });
                                    setImages({ ...initialImages });
                                    setExtraImages(defaultImageSlots());
                                    setAmenities([]);
                                    setMessage("");
                                    setMessageType("");

                                    const fileInputs =
                                        document.querySelectorAll(
                                            'input[type="file"]'
                                        );

                                    fileInputs.forEach((input) => {
                                        input.value = "";
                                    });
                                }}
                                className="rounded-lg border border-gray-300 px-6 py-2.5 text-sm font-semibold text-[#001737] transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Clear Form
                            </button>

                            <button
                                type="submit"
                                disabled={loading || limitReached}
                                title={limitReached ? "Listing limit reached" : undefined}
                                className="inline-flex min-w-[175px] items-center justify-center gap-2 rounded-lg bg-[#E87722] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#cf681b] disabled:cursor-not-allowed disabled:opacity-70"
                            >
                                {loading ? (
                                    <>
                                        <svg
                                            className="h-5 w-5 animate-spin"
                                            viewBox="0 0 24 24"
                                            fill="none"
                                            aria-hidden="true"
                                        >
                                            <circle
                                                cx="12"
                                                cy="12"
                                                r="9"
                                                stroke="currentColor"
                                                strokeWidth="3"
                                                className="opacity-25"
                                            />
                                            <path
                                                d="M21 12a9 9 0 0 0-9-9"
                                                stroke="currentColor"
                                                strokeWidth="3"
                                                strokeLinecap="round"
                                                className="opacity-90"
                                            />
                                        </svg>
                                        Creating Property...
                                    </>
                                ) : (
                                    "Create Property"
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
