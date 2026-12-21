"use client";

import React, { useEffect, useState } from "react";
import { Spinner } from "@heroui/react";
import { FiArrowDown, FiArrowUp, FiExternalLink, FiPlus, FiTrash2 } from "react-icons/fi";
import { getAdminAbout, saveAbout } from "../../../utils/adminFetchApi";
import { showToast } from "../../../store/toast";
import { ABOUT_DEFAULT_IMAGE, ABOUT_ICONS, mergeAbout } from "../../../utils/aboutDefaults";
import { ABOUT_PATH } from "../../../utils/footerDefaults";

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100";

const labelClass = "block text-sm font-medium text-[#283A86]";

const MAX_IMAGE_MB = 4;

const Section = ({ title, hint, children }) => (
    <section className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-5 border-b border-gray-100 pb-3">
            <h3 className="text-base font-bold text-[#001737]">{title}</h3>
            {hint && <p className="mt-1 text-xs text-[#62748E]">{hint}</p>}
        </div>
        {children}
    </section>
);

// Label + input / textarea
const Field = ({ label, value, onChange, rows, hint, className = "", ...props }) => {
    const Tag = rows ? "textarea" : "input";

    return (
        <label className={`${labelClass} ${className}`}>
            {label}
            <Tag
                {...props}
                rows={rows}
                value={value || ""}
                onChange={(e) => onChange(e.target.value)}
                className={`${inputClass} font-normal`}
            />
            {hint && <span className="mt-1 block text-xs font-normal text-[#62748E]">{hint}</span>}
        </label>
    );
};

// Add / remove / move blocks (cards, features, steps)
const ItemList = ({ items, onChange, itemName, emptyItem, max, columns = "lg:grid-cols-2", children }) => {
    const update = (index, changes) =>
        onChange(items.map((item, i) => (i === index ? { ...item, ...changes } : item)));

    const move = (index, step) => {
        const next = [...items];
        [next[index], next[index + step]] = [next[index + step], next[index]];
        onChange(next);
    };

    const iconButton =
        "flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30";

    return (
        <>
            {items.length === 0 && (
                <p className="mb-0 text-sm text-[#62748E]">Nothing added. This section is hidden on the website.</p>
            )}

            <div className={`grid grid-cols-1 gap-4 ${columns}`}>
                {items.map((item, index) => (
                    <div key={index} className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                        <div className="mb-3 flex items-center justify-between">
                            <span className="text-sm font-semibold text-[#001737]">{itemName} {index + 1}</span>
                            <div className="flex">
                                <button type="button" disabled={index === 0} onClick={() => move(index, -1)} className={iconButton} aria-label={`Move ${itemName} ${index + 1} up`}>
                                    <FiArrowUp size={15} />
                                </button>
                                <button type="button" disabled={index === items.length - 1} onClick={() => move(index, 1)} className={iconButton} aria-label={`Move ${itemName} ${index + 1} down`}>
                                    <FiArrowDown size={15} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => onChange(items.filter((_, i) => i !== index))}
                                    className={`${iconButton} hover:!bg-red-50 hover:text-red-600`}
                                    aria-label={`Remove ${itemName} ${index + 1}`}
                                >
                                    <FiTrash2 size={15} />
                                </button>
                            </div>
                        </div>
                        <div className="space-y-3">{children(item, (changes) => update(index, changes))}</div>
                    </div>
                ))}
            </div>

            {items.length < max && (
                <button
                    type="button"
                    onClick={() => onChange([...items, { ...emptyItem }])}
                    className="mt-4 inline-flex items-center gap-2 rounded-lg border border-dashed border-[#E87722] px-4 py-2 text-sm font-semibold text-[#E87722] hover:bg-orange-50"
                >
                    <FiPlus size={16} /> Add {itemName}
                </button>
            )}
        </>
    );
};

export default function AboutSettings() {
    const [about, setAbout] = useState(() => mergeAbout(null));
    const [imageFile, setImageFile] = useState(null);
    const [imagePreview, setImagePreview] = useState(null); // null = default image
    const [isSaved, setIsSaved] = useState(false);

    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [confirmReset, setConfirmReset] = useState(false);
    const [error, setError] = useState("");

    const applySaved = (saved) => {
        const merged = mergeAbout(saved);

        setAbout(merged);
        setImagePreview(merged.image);
        setImageFile(null);
        setIsSaved(Boolean(saved));
        setConfirmReset(false);
    };

    useEffect(() => {
        getAdminAbout()
            .then((res) => applySaved(res?.data?.about))
            .catch((err) => {
                // Saving now could replace the saved text with the default one
                setLoadFailed(true);
                setError(err?.message || "Failed to load About page settings.");
            })
            .finally(() => setLoading(false));
    }, []);

    const setField = (field) => (value) => setAbout((previous) => ({ ...previous, [field]: value }));

    const handleImageChange = (event) => {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) return;

        if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
            showToast(`Image must be ${MAX_IMAGE_MB} MB or smaller.`, "error");
            return;
        }

        setImageFile(file);
        setImagePreview(URL.createObjectURL(file));
    };

    const send = async (formData) => {
        setSaving(true);
        setError("");

        try {
            const res = await saveAbout(formData);

            applySaved(res?.data?.about);
            showToast(res?.message || "About page updated successfully.");
        } catch (err) {
            const text = err?.message || "Something went wrong while saving.";
            setError(text);
            showToast(text, "error");
        } finally {
            setSaving(false);
        }
    };

    const handleSubmit = (event) => {
        event.preventDefault();

        const { image, ...data } = about;

        // Empty lines of the points box are not saved
        data.cards = data.cards.map((card) => ({
            ...card,
            points: (card.points || []).map((point) => point.trim()).filter(Boolean),
        }));

        const formData = new FormData();
        formData.append("data", JSON.stringify(data));

        if (imageFile) {
            formData.append("image", imageFile);
        } else if (!imagePreview) {
            formData.append("remove_image", "1");
        }

        send(formData);
    };

    const handleReset = () => {
        const formData = new FormData();
        formData.append("reset", "1");
        send(formData);
    };

    if (loading) {
        return (
            <div className="flex min-h-[300px] items-center justify-center">
                <Spinner size="lg" />
            </div>
        );
    }

    if (loadFailed) {
        return (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error} Please reload the page.
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#62748E]">
                <span>Changes show on the website within about a minute.</span>
                <a href={ABOUT_PATH} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-[#E87722] hover:underline">
                    View page <FiExternalLink size={14} />
                </a>
            </div>

            <Section title="Top Section">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Field label="Heading" required maxLength={150} value={about.heading} onChange={setField("heading")} />
                    <Field label="Heading (orange part)" maxLength={80} value={about.heading_highlight} onChange={setField("heading_highlight")} />
                    <Field
                        label="Intro Text"
                        rows={3}
                        maxLength={1000}
                        value={about.intro}
                        onChange={setField("intro")}
                        hint="Empty = About Text of the Footer tab."
                        className="sm:col-span-2"
                    />
                </div>

                <p className={`${labelClass} mb-0 mt-4`}>Image</p>
                <img src={imagePreview || ABOUT_DEFAULT_IMAGE} alt="About page" className="mt-1.5 h-auto max-h-64 max-w-full rounded-xl border border-gray-200 object-contain" />
                <div className="mt-2 flex items-center gap-3">
                    <label className="cursor-pointer rounded-lg border border-[#E87722] px-3 py-1.5 text-xs font-semibold text-[#E87722] hover:bg-orange-50">
                        Change Image
                        <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleImageChange} />
                    </label>
                    {imagePreview && (
                        <button
                            type="button"
                            onClick={() => {
                                setImageFile(null);
                                setImagePreview(null);
                            }}
                            className="text-xs font-semibold text-red-600 hover:underline"
                        >
                            Use default image
                        </button>
                    )}
                </div>
                <p className="mb-0 mt-1 text-xs text-[#62748E]">PNG/JPG/WEBP, max {MAX_IMAGE_MB} MB. Wide image, about 1920 × 820.</p>
            </Section>

            <Section title="Our Story" hint="Leave both empty to hide this section.">
                <div className="space-y-4">
                    <Field label="Heading" maxLength={150} value={about.story_title} onChange={setField("story_title")} />
                    <Field
                        label="Text"
                        rows={7}
                        maxLength={5000}
                        value={about.story_text}
                        onChange={setField("story_text")}
                        hint="Empty line = new paragraph. **word** = bold."
                    />
                </div>
            </Section>

            <Section title="Cards" hint="Who the website is for.">
                <Field label="Section Heading" maxLength={150} value={about.cards_title} onChange={setField("cards_title")} className="mb-4" />
                <ItemList
                    items={about.cards}
                    onChange={setField("cards")}
                    itemName="Card"
                    emptyItem={{ title: "", text: "", points: [], link_label: "", link_href: "" }}
                    max={6}
                    columns="lg:grid-cols-2 2xl:grid-cols-3"
                >
                    {(card, update) => (
                        <>
                            <Field label="Title" required maxLength={80} value={card.title} onChange={(title) => update({ title })} />
                            <Field label="Text" rows={2} maxLength={300} value={card.text} onChange={(text) => update({ text })} />
                            <Field
                                label="Points (one per line, up to 8)"
                                rows={4}
                                value={(card.points || []).join("\n")}
                                onChange={(text) => update({ points: text.split("\n") })}
                            />
                            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <Field label="Link Text" maxLength={60} value={card.link_label} onChange={(link_label) => update({ link_label })} />
                                <Field label="Link" maxLength={255} placeholder="/web/plans or https://..." value={card.link_href} onChange={(link_href) => update({ link_href })} />
                            </div>
                        </>
                    )}
                </ItemList>
            </Section>

            <Section title="Features">
                <Field label="Section Heading" maxLength={150} value={about.features_title} onChange={setField("features_title")} className="mb-4" />
                <ItemList
                    items={about.features}
                    onChange={setField("features")}
                    itemName="Feature"
                    emptyItem={{ icon: "home", title: "", text: "" }}
                    max={12}
                >
                    {(feature, update) => {
                        const current = ABOUT_ICONS[feature.icon] ? feature.icon : "home";
                        const { Icon } = ABOUT_ICONS[current];

                        return (
                            <>
                                <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_170px]">
                                    <Field label="Title" required maxLength={80} value={feature.title} onChange={(title) => update({ title })} />
                                    <label className={labelClass}>
                                        <span className="flex items-center gap-1.5">Icon <Icon size={15} className="text-[#E87722]" /></span>
                                        <select value={current} onChange={(e) => update({ icon: e.target.value })} className={`${inputClass} font-normal`}>
                                            {Object.entries(ABOUT_ICONS).map(([key, { label }]) => (
                                                <option key={key} value={key}>{label}</option>
                                            ))}
                                        </select>
                                    </label>
                                </div>
                                <Field label="Text" rows={2} maxLength={300} value={feature.text} onChange={(text) => update({ text })} />
                            </>
                        );
                    }}
                </ItemList>
            </Section>

            <Section title="Steps">
                <Field label="Section Heading" maxLength={150} value={about.steps_title} onChange={setField("steps_title")} className="mb-4" />
                <ItemList items={about.steps} onChange={setField("steps")} itemName="Step" emptyItem={{ title: "", text: "" }} max={8}>
                    {(step, update) => (
                        <>
                            <Field label="Title" required maxLength={80} value={step.title} onChange={(title) => update({ title })} />
                            <Field label="Text" rows={2} maxLength={300} value={step.text} onChange={(text) => update({ text })} />
                        </>
                    )}
                </ItemList>
            </Section>

            <Section title="Contact Section" hint="Address, phone, email and hours come from the Footer tab.">
                <div className="grid grid-cols-1 gap-4">
                    <Field label="Heading" maxLength={150} value={about.contact_title} onChange={setField("contact_title")} />
                    <Field label="Text" rows={2} maxLength={500} value={about.contact_text} onChange={setField("contact_text")} />
                </div>
            </Section>

            {error && (
                <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {error}
                </div>
            )}

            <div className="-mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-gray-200 px-4 py-4">
                {isSaved && !confirmReset && (
                    <button
                        type="button"
                        disabled={saving}
                        onClick={() => setConfirmReset(true)}
                        className="rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#001737] hover:bg-gray-50 disabled:opacity-50"
                    >
                        Reset to Default
                    </button>
                )}
                {confirmReset && (
                    <div className="flex flex-wrap items-center gap-3 text-sm text-[#1A1F36]">
                        Your saved text and image will be deleted.
                        <button type="button" disabled={saving} onClick={handleReset} className="rounded-lg bg-red-600 px-4 py-2.5 font-semibold text-white hover:bg-red-700 disabled:opacity-50">
                            Yes, reset
                        </button>
                        <button type="button" disabled={saving} onClick={() => setConfirmReset(false)} className="rounded-lg border border-gray-300 bg-white px-4 py-2.5 font-semibold text-[#001737] hover:bg-gray-50">
                            Cancel
                        </button>
                    </div>
                )}

                <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex min-w-[150px] items-center justify-center gap-2 rounded-lg bg-[#E87722] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#cf681b] disabled:opacity-70"
                >
                    {saving ? (
                        <>
                            <Spinner size="sm" color="white" />
                            Saving...
                        </>
                    ) : (
                        "Save About Page"
                    )}
                </button>
            </div>
        </form>
    );
}
