"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import PageTitle from "../../Breadcrumb/PageTitle";
import { Spinner } from "@heroui/react";
import { useRouter } from "next/router";
import { FiArrowLeft, FiPlus, FiX } from "react-icons/fi";
import RichTextEditor from "../../RichTextEditor/RichTextEditor";
import { showToast } from "../../../store/toast";
import { MAX_IMAGE_KB, pickImageFile } from "../../../utils/imageLimit";
import { geocodeAddress, getPropertyDetail, updateProperty } from "../../../utils/adminFetchApi";
import LocationFields from "./LocationFields";
import CategoryFields from "./CategoryFields";
import PropertyVideoField, { appendVideo, emptyVideo, videoFromProperty } from "./PropertyVideoField";
import PropertySeoFields from "./PropertySeoFields";
import AmenitiesField, { amenitiesFromProperty, appendAmenities } from "./AmenitiesField";
import ReraField, { formatRera, validateRera } from "./ReraField";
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
    listing_type: "",
    configuration: "",
    status: "",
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
    age_of_property: "",
    ownership: "",
    balconies: "",
    project: "",
    agent_name: "",
    agent_type: "",
    agent_experience: "",
    agent_phone: "",
    agent_verified: false,
    is_featured: false,
    is_luxury: false,
    badge: "",
    latitude: "",
    longitude: "",
    rapid_metro_distance: "",
    school_distance: "",
    hospital_distance: "",
};

const initialImages = {
    main_image: null,
    image_2: null,
    image_3: null,
    floor_plan_image: null,
    agent_image: null,
};

const initialPreviews = {
    main_image: "",
    image_2: "",
    image_3: "",
    floor_plan_image: "",
    agent_image: "",
};

// Each "Add More" slot -> sent as gallery_images[]
const newImageSlot = () => ({ id: Date.now() + Math.random(), file: null });

// More Images: at least 4 (saved + new). Same rule in backend (ManagesProperties::MIN_GALLERY_IMAGES)
const MIN_GALLERY_IMAGES = 4;

// Empty slots so saved + slots = at least 4 boxes
const fillSlots = (slots, savedCount) => {
    const missing = MIN_GALLERY_IMAGES - savedCount - slots.length;
    return missing > 0 ? [...slots, ...Array.from({ length: missing }, newImageSlot)] : slots;
};

// Same sections as Create page (+ fields that only exist on saved properties)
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
            { name: "age_of_property", label: "Age of Property", placeholder: "1-3 Years" },
            { name: "ownership", label: "Ownership", placeholder: "Freehold" },
        ],
    },
    {
        title: "Location Details",
        // State -> City -> Locality / Sector rendered by <LocationFields />
        fields: [
            { name: "rapid_metro_distance", label: "Rapid Metro Distance", placeholder: "1.2 km" },
            { name: "school_distance", label: "School Distance", placeholder: "500 m" },
            { name: "hospital_distance", label: "Hospital Distance", placeholder: "2 km" },
        ],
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

const fileInputClass =
    "mt-1.5 block w-full rounded-lg border border-gray-300 bg-white text-sm text-[#62748E] file:mr-3 file:border-0 file:bg-[#001737] file:px-3 file:py-2.5 file:text-white hover:file:bg-[#E87722]";

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100";

const labelClass = "block text-sm font-medium text-[#283A86]";

// One card for the whole form (same as the Create page); sections are just spaced blocks
const sectionCardClass = "mb-8";

const sectionTitleClass =
    "mb-4 border-b border-gray-100 pb-3 text-base font-bold text-[#001737]";

// 4 fields a line on big screens (fewer half-empty rows)
const fieldGridClass = "grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
const fullSpanClass = "sm:col-span-2 lg:col-span-3 xl:col-span-4";

// Keep a saved value selectable even if it is not in the default options
const withCurrentOption = (options, value) =>
    value && !options.includes(value) ? [value, ...options] : options;

const breadCrumbItems = [
    {
        label: "Dashboard",
        path: "/admin/dashboard",
    },
    {
        label: "Property",
        path: "/admin/propertyManagement/propertyList",
    },
    {
        label: "Update",
        active: true,
    },
];

/* =========================================================
   IMAGE FIELD (current image + file input, Create page style)
========================================================= */

const ImageField = ({ label, name, preview, selectedFile, onChange, onRemove, size, required = false }) => (
    <div id={`${name}_field`}>
        <label htmlFor={name} className={labelClass}>
            {label}
            {required && <span className="text-red-500"> *</span>}
        </label>

        {preview && (
            <div className="relative mt-1.5">
                <img
                    src={preview}
                    alt={label}
                    className="h-32 w-full rounded-lg border border-gray-200 object-cover"
                />

                {onRemove && (
                    <button
                        type="button"
                        onClick={() => onRemove(name)}
                        className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-red-600"
                        aria-label={`Remove ${label}`}
                        title={`Remove ${label}`}
                    >
                        <FiX size={14} />
                    </button>
                )}
            </div>
        )}

        <input
            id={name}
            name={name}
            type="file"
            accept="image/*"
            onChange={onChange}
            className={fileInputClass}
        />

        {selectedFile && (
            <p className="mt-1.5 truncate text-xs text-green-700">
                Selected: {selectedFile.name}
            </p>
        )}

        {/* Recommended width x height + chosen image size */}
        <ImageSizeNote size={size} file={selectedFile} />
    </div>
);

export default function Update() {
    const router = useRouter();

    // Opened from Properties Request ("Edit" button) -> back / after save return there
    const fromRequest = router.query.from === "request";
    const backPath = fromRequest ? "/admin/propertyRequest/requestList" : "/admin/propertyManagement/propertyList";

    const [property, setProperty] = useState(null);
    const [form, setForm] = useState(initialForm);

    // Category + Property Type + Listing Type -> fields to show / required
    const [selection, setSelection] = useState({ categorySlug: "", subSlug: "" });
    const rules = useMemo(
        () => getFieldRules({ ...selection, listingType: form.listing_type }),
        [selection, form.listing_type]
    );
    const sections = useMemo(() => applyFieldRules(allSections, rules, KEEP_SECTIONS), [rules]);

    // Listing type / status not allowed for this type (e.g. PG -> Rent, Plot -> Ready to Register)
    useEffect(() => {
        if (!rules.kind) return; // categories / saved property not loaded yet -> keep saved values

        setForm((previous) => {
            const patch = {};

            if (previous.listing_type !== rules.listing) patch.listing_type = rules.listing;
            if (previous.status && !rules.statusOptions.includes(previous.status)) patch.status = rules.statusOptions[0];

            return Object.keys(patch).length ? { ...previous, ...patch } : previous;
        });
    }, [rules]);
    const [images, setImages] = useState(initialImages);
    const [imagePreviews, setImagePreviews] = useState(initialPreviews);

    // Already saved gallery image URLs (kept unless removed)
    const [existingGallery, setExistingGallery] = useState([]);

    // New "Add More" image slots
    const [extraImages, setExtraImages] = useState([]);
    const [video, setVideo] = useState(emptyVideo);
    const [amenities, setAmenities] = useState([]); // ["Lift", "Gym", ...]

    // Saved single images marked for removal (sent as remove_images[])
    const [removedImages, setRemovedImages] = useState([]);

    const [loading, setLoading] = useState(true);
    const [updateLoading, setUpdateLoading] = useState(false);
    const [loadError, setLoadError] = useState("");
    const [message, setMessage] = useState("");
    const [messageType, setMessageType] = useState("");
    const [geoStatus, setGeoStatus] = useState(""); // "", loading, found, error
    const [reraSubmitted, setReraSubmitted] = useState(false); // show RERA error after a submit try

    // Saved address -> lat/long is recalculated only when address changes
    const savedAddressRef = useRef("");
    const formRef = useRef(null);

    /* =======================================================
       FILL FORM FROM PROPERTY
    ======================================================= */

    const fillFromProperty = (data) => {
        setProperty(data);

        setForm(
            Object.keys(initialForm).reduce((values, key) => {
                if (["agent_verified", "is_featured", "is_luxury"].includes(key)) {
                    values[key] = !!data[key];
                } else if (key === "rera_number") {
                    // Old entries (lowercase / extra symbols) -> new format, so saving is not blocked
                    values[key] = formatRera(data[key] ?? "").trim();
                } else {
                    values[key] = data[key] ?? "";
                }

                return values;
            }, {})
        );

        setImagePreviews(
            Object.keys(initialPreviews).reduce((values, key) => {
                values[key] = data[key] ?? "";
                return values;
            }, {})
        );

        setImages({ ...initialImages });
        const saved = Array.isArray(data.gallery_images) ? data.gallery_images : [];
        setExistingGallery(saved);
        setExtraImages(fillSlots([], saved.length));
        setRemovedImages([]);
        setVideo(videoFromProperty(data));
        setAmenities(amenitiesFromProperty(data.amenities));
        setGeoStatus("");

        savedAddressRef.current = [
            data.location ?? "",
            data.city ?? "",
            data.state ?? "",
        ].join("|");

        // Clear native file inputs
        formRef.current
            ?.querySelectorAll('input[type="file"]')
            .forEach((input) => {
                input.value = "";
            });
    };

    /* =======================================================
       FETCH PROPERTY
    ======================================================= */

    useEffect(() => {
        if (!router.isReady || !router.query.id) {
            return;
        }

        const fetchProperty = async () => {
            setLoading(true);
            setLoadError("");

            try {
                const res = await getPropertyDetail(router.query.id);

                if (res?.status && res?.data?.property) {
                    fillFromProperty(res.data.property);
                } else {
                    setLoadError("Property details could not be loaded.");
                }
            } catch (error) {
                setLoadError(error?.message || "Failed to fetch property details.");
            } finally {
                setLoading(false);
            }
        };

        fetchProperty();
    }, [router.isReady, router.query.id]);

    /* =======================================================
       AUTO LATITUDE / LONGITUDE (DEBOUNCED)
       Runs only when location / city / state is changed.
    ======================================================= */

    useEffect(() => {
        if (loading || !property) {
            return;
        }

        const { location, city, state } = form;
        const address = [location, city, state].join("|");

        if (address === savedAddressRef.current) {
            setGeoStatus("");
            return;
        }

        if (!String(city).trim()) {
            setGeoStatus("error");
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
                // Empty -> backend tries again while saving
                setForm((previous) => ({ ...previous, latitude: "", longitude: "" }));
                setGeoStatus("error");
            }
        }, 800);

        return () => clearTimeout(timer);
    }, [form.location, form.city, form.state, loading, property]);

    /* =======================================================
       ADD MORE IMAGES
    ======================================================= */

    const addImageSlot = () => {
        setExtraImages((previous) => [...previous, newImageSlot()]);
    };

    // Box removed below 4 -> an empty box comes back (min 4 boxes)
    const removeImageSlot = (id) => {
        setExtraImages((previous) => fillSlots(previous.filter((slot) => slot.id !== id), existingGallery.length));
    };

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

    const removeExistingImage = (url) => {
        const left = existingGallery.filter((image) => image !== url);
        setExistingGallery(left);
        setExtraImages((previous) => fillSlots(previous, left.length));
    };

    // Saved + newly chosen More Images
    const galleryCount = existingGallery.length + extraImages.filter((slot) => slot.file).length;

    /* =======================================================
       HANDLE CHANGE
    ======================================================= */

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

        if (file) {
            setImagePreviews((previous) => ({
                ...previous,
                [name]: URL.createObjectURL(file),
            }));

            // New image replaces the old one -> no longer "removed"
            setRemovedImages((previous) => previous.filter((field) => field !== name));
        }
    };

    // Remove a single image (not main image)
    const removeImage = (name) => {
        setImages((previous) => ({ ...previous, [name]: null }));
        setImagePreviews((previous) => ({ ...previous, [name]: "" }));
        setRemovedImages((previous) =>
            previous.includes(name) ? previous : [...previous, name]
        );

        const input = document.getElementById(name);
        if (input) {
            input.value = "";
        }
    };

    /* =======================================================
       HANDLE UPDATE
    ======================================================= */

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (!router.query.id) {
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

        // Main image required (saved one or a new file)
        if (!images.main_image && !imagePreviews.main_image) {
            showToast("Main Property Image is required.", "error");
            document.getElementById("main_image_field")?.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }

        // At least 4 More Images
        if (galleryCount < MIN_GALLERY_IMAGES) {
            showToast(`Please upload at least ${MIN_GALLERY_IMAGES} More Images (${galleryCount} added).`, "error");
            document.getElementById("more_images_field")?.scrollIntoView({ behavior: "smooth", block: "center" });
            return;
        }

        setUpdateLoading(true);
        setMessage("");
        setMessageType("");

        try {
            const formData = new FormData();

            // Add all property form fields
            // Fields hidden for this property type are sent empty (cleared)
            Object.entries(cleanHiddenFields(form, rules)).forEach(([key, value]) => {
                if (typeof value === "boolean") {
                    // Laravel boolean validation accepts "1" or "0"
                    formData.append(key, value ? "1" : "0");
                } else {
                    formData.append(key, value ?? "");
                }
            });

            // Add selected single images
            Object.entries(images).forEach(([key, file]) => {
                if (file) {
                    formData.append(key, file);
                }
            });

            // Removed single images
            removedImages.forEach((field) => {
                formData.append("remove_images[]", field);
            });

            // Gallery: keep existing + add new
            formData.append("gallery_sync", "1");

            existingGallery.forEach((url) => {
                formData.append("existing_gallery_images[]", url);
            });

            extraImages.forEach((slot) => {
                if (slot.file) {
                    formData.append("gallery_images[]", slot.file);
                }
            });

            appendVideo(formData, video);
            appendAmenities(formData, amenities);

            const response = await updateProperty(router.query.id, formData);

            showToast(response?.message || "Property updated successfully.");

            if (fromRequest) {
                router.push(backPath);
                return;
            }

            if (response?.data?.property) {
                fillFromProperty(response.data.property);
            }
        } catch (error) {
            console.error("Update property error:", error);

            setMessage(error?.message || "Failed to update property.");
            setMessageType("error");

            showToast(error?.message || "Failed to update property.", "error");
        } finally {
            setUpdateLoading(false);
        }
    };

    /* =======================================================
       LOADING / ERROR
    ======================================================= */

    if (loading || (loadError && !property)) {
        return (
            <div className="min-h-screen">
                <PageTitle breadCrumbItems={breadCrumbItems} title="Property Management" />

                <div className="mx-auto mt-4 w-full">
                    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
                        {loading ? (
                            <div className="flex min-h-[400px] items-center justify-center">
                                <Spinner size="lg" />
                            </div>
                        ) : (
                            <div
                                role="alert"
                                className="m-5 rounded-lg border px-4 py-3 text-sm text-red-700 sm:m-7"
                            >
                                <div className="flex items-start gap-2">
                                    <span className="font-bold">!</span>
                                    <p>{loadError}</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        );
    }

    /* =======================================================
       PAGE
    ======================================================= */

    return (
        <div className="min-h-screen">
            <PageTitle breadCrumbItems={breadCrumbItems} title="Property Management" />

            <div className="mx-auto mt-4 w-full">
                <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

                    {message && (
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

                    <form ref={formRef} onSubmit={handleSubmit} className="px-4 py-5 sm:py-7">
                        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                            <p className="text-sm text-[#62748E]">
                                {property?.property_id && (
                                    <>
                                        Property ID:{" "}
                                        <span className="font-semibold text-[#001737]">
                                            {property.property_id}
                                        </span>
                                    </>
                                )}
                            </p>

                            <button
                                type="button"
                                onClick={() => router.push(backPath)}
                                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-[#001737] transition hover:border-[#E87722] hover:text-[#E87722]"
                            >
                                <FiArrowLeft size={16} />
                                Back
                            </button>
                        </div>

                        {sections.map((section) => (
                            <section
                                key={section.title}
                                className={sectionCardClass}
                            >
                                <h3 className={sectionTitleClass}>
                                    {section.title}
                                </h3>

                                <div
                                    className={
                                        section.title === "Location Details"
                                            ? "grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2 lg:grid-cols-3"
                                            : fieldGridClass
                                    }
                                >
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

                                    {section.title === "Location Details" && (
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
                                    )}

                                    {section.fields.map((field) => (
                                        <div
                                            key={field.name}
                                            className={
                                                field.full
                                                    ? fullSpanClass
                                                    : field.name === "title"
                                                      ? "xl:col-span-2"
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

                                                    {withCurrentOption(
                                                        field.options,
                                                        form[field.name]
                                                    ).map((option) => (
                                                        <option
                                                            key={option}
                                                            value={option}
                                                        >
                                                            {option}
                                                        </option>
                                                    ))}
                                                </select>
                                            ) : (
                                                <input
                                                    id={field.name}
                                                    name={field.name}
                                                    type={field.type || "text"}
                                                    value={form[field.name]}
                                                    onChange={handleChange}
                                                    required={field.required}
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

                                    {section.title === "Location Details" && (
                                    <>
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

                                    </>
                                    )}
                                </div>

                                {section.title === "Location Details" && geoStatus && (
                                    <div className="mt-2 text-xs empty:hidden">
                                        {geoStatus === "loading" && (
                                            <span className="text-[#62748E]">Finding location...</span>
                                        )}
                                        {geoStatus === "found" && (
                                            <span className="text-green-700">✓ Location updated from address</span>
                                        )}
                                        {geoStatus === "error" && (
                                            <span className="text-red-600">
                                                Location not found. Check locality / city / state.
                                            </span>
                                        )}
                                    </div>
                                )}

                                {section.title === "Agent Details" && (
                                    <label className="mt-4 flex cursor-pointer items-center gap-3 text-sm font-medium text-[#1A1F36]">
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
                        <section className={sectionCardClass}>
                            <h3 className="mb-2 border-b border-gray-100 pb-3 text-base font-bold text-[#001737]">
                                Homepage Display
                            </h3>

                            <p className="mb-4 text-sm text-[#62748E]">
                                Show this property in homepage sections (website and mobile app, nearest first).
                            </p>

                            {/* Options side by side, each on one line */}
                            <div className="flex flex-wrap gap-3">
                                <label className="flex cursor-pointer items-center gap-3 whitespace-nowrap rounded-lg border border-gray-200 px-4 py-3 text-sm font-medium text-[#1A1F36] transition hover:border-[#E87722]">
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

                                <label className="flex cursor-pointer items-center gap-3 whitespace-nowrap rounded-lg border border-gray-200 px-4 py-3 text-sm font-medium text-[#1A1F36] transition hover:border-[#E87722]">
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

                        <section className={sectionCardClass}>
                            <h3 className="mb-2 border-b border-gray-100 pb-3 text-base font-bold text-[#001737]">
                                Property Images
                            </h3>

                            <p className="mb-4 text-sm text-[#62748E]">
                                Choose a new image only if you want to replace the current one.
                                JPG, PNG or WEBP, max{" "}
                                <span className="font-semibold text-[#001737]">{MAX_IMAGE_KB} KB</span>{" "}
                                each.
                            </p>

                            {/* Main Image, Floor Plan, Agent Image (+ old properties: Image 2 / Image 3) in one row */}
                            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                                <ImageField
                                    label="Main Property Image"
                                    name="main_image"
                                    required
                                    size={PROPERTY_IMAGE_SIZES.main}
                                    preview={imagePreviews.main_image}
                                    selectedFile={images.main_image}
                                    onChange={handleImageChange}
                                />

                                {imagePreviews.image_2 && (
                                    <ImageField
                                        label="Image 2"
                                        name="image_2"
                                        size={PROPERTY_IMAGE_SIZES.gallery}
                                        preview={imagePreviews.image_2}
                                        selectedFile={images.image_2}
                                        onChange={handleImageChange}
                                    onRemove={removeImage}
                                    />
                                )}

                                {imagePreviews.image_3 && (
                                    <ImageField
                                        label="Image 3"
                                        name="image_3"
                                        size={PROPERTY_IMAGE_SIZES.gallery}
                                        preview={imagePreviews.image_3}
                                        selectedFile={images.image_3}
                                        onChange={handleImageChange}
                                    onRemove={removeImage}
                                    />
                                )}

                                <ImageField
                                    label="Floor Plan Image"
                                    name="floor_plan_image"
                                    size={PROPERTY_IMAGE_SIZES.floor}
                                    preview={imagePreviews.floor_plan_image}
                                    selectedFile={images.floor_plan_image}
                                    onChange={handleImageChange}
                                    onRemove={removeImage}
                                />

                                <ImageField
                                    label="Agent Image"
                                    name="agent_image"
                                    size={PROPERTY_IMAGE_SIZES.agent}
                                    preview={imagePreviews.agent_image}
                                    selectedFile={images.agent_image}
                                    onChange={handleImageChange}
                                    onRemove={removeImage}
                                />
                            </div>

                            {/* Add More Images */}
                            <div id="more_images_field" className="mt-6 border-t border-gray-100 pt-5">
                                <label className={labelClass}>
                                    More Images <span className="text-red-500">*</span>{" "}
                                    <span className={`text-xs font-semibold ${galleryCount >= MIN_GALLERY_IMAGES ? "text-green-700" : "text-red-500"}`}>
                                        ({galleryCount}/{MIN_GALLERY_IMAGES} minimum)
                                    </span>
                                </label>
                                <p className="mb-0 mt-1 text-xs text-[#62748E]">
                                    Min {MIN_GALLERY_IMAGES} images · {PROPERTY_IMAGE_SIZES.gallery.width} × {PROPERTY_IMAGE_SIZES.gallery.height} px ({PROPERTY_IMAGE_SIZES.gallery.ratio})
                                </p>

                                {/* Saved + new images in one grid, 4 per line */}
                                {(existingGallery.length > 0 || extraImages.length > 0) && (
                                    <div className="mt-1.5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                        {existingGallery.map((url, index) => (
                                            <div
                                                key={url}
                                                className="relative overflow-hidden rounded-lg border border-gray-200"
                                            >
                                                <img
                                                    src={url}
                                                    alt={`Property image ${index + 1}`}
                                                    className="h-28 w-full object-cover"
                                                />

                                                <button
                                                    type="button"
                                                    onClick={() => removeExistingImage(url)}
                                                    className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white transition hover:bg-red-600"
                                                    aria-label={`Remove image ${index + 1}`}
                                                >
                                                    <FiX size={14} />
                                                </button>
                                            </div>
                                        ))}

                                        {extraImages.map((slot, index) => (
                                            <div key={slot.id}>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs text-[#62748E]">
                                                        New Image {index + 1}
                                                    </span>
                                                    {existingGallery.length + extraImages.length > MIN_GALLERY_IMAGES && (
                                                    <button
                                                        type="button"
                                                        onClick={() => removeImageSlot(slot.id)}
                                                        className="text-red-500 hover:text-red-700"
                                                        aria-label={`Remove new image ${index + 1}`}
                                                    >
                                                        <FiX size={16} />
                                                    </button>
                                                    )}
                                                </div>

                                                {/* Chosen picture shows here */}
                                                <FilePreview
                                                    file={slot.file}
                                                    alt={`New image ${index + 1}`}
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
                        </section>

                        <div className={sectionCardClass}>
                            <AmenitiesField value={amenities} onChange={setAmenities} labelClass={labelClass} inputClass={inputClass} />
                        </div>

                        <div className={`${sectionCardClass} [&>section]:mb-0`}>
                        <PropertyVideoField value={video} onChange={setVideo} labelClass={labelClass} inputClass={inputClass} fileInputClass={fileInputClass} />
                        </div>

                        <div className={`${sectionCardClass} [&>section]:mb-0`}>
                        <PropertySeoFields
                            values={form}
                            onChange={(patch) =>
                                setForm((previous) => ({ ...previous, ...patch }))
                            }
                            savedSlug={property?.slug || ""}
                            inputClass={inputClass}
                            labelClass={labelClass}
                        />
                        </div>

                        <div className="flex flex-col-reverse justify-end gap-3 border-t border-gray-200 pt-6 sm:flex-row">
                            <button
                                type="button"
                                disabled={updateLoading}
                                onClick={() => router.push(backPath)}
                                className="rounded-lg border border-gray-300 px-6 py-2.5 text-sm font-semibold text-[#001737] transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                Cancel
                            </button>

                            <button
                                type="submit"
                                disabled={updateLoading}
                                className="inline-flex min-w-[175px] items-center justify-center gap-2 rounded-lg bg-[#E87722] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-[#cf681b] disabled:cursor-not-allowed disabled:opacity-70"
                            >
                                {updateLoading ? (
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
                                        Updating Property...
                                    </>
                                ) : (
                                    "Update Property"
                                )}
                            </button>
                        </div>
                    </form>
                </div>
            </div>
        </div>
    );
}
