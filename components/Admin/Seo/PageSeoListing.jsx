"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Spinner } from "@heroui/react";
import { FiExternalLink, FiSearch } from "react-icons/fi";
import PageTitle from "../../Breadcrumb/PageTitle";
import { showToast } from "../../../store/toast";
import { getSeoItems, saveSeoItem } from "../../../utils/adminFetchApi";
import { useAdminPermission } from "../../../utils/adminPermissions";
import { META_DESCRIPTION_LIMIT, META_TITLE_LIMIT } from "../../../utils/seo";

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100 disabled:bg-gray-50";

const labelClass = "text-sm font-medium text-[#283A86]";

const CharCount = ({ length, limit }) => (
    <span className={`text-xs ${length > limit ? "text-amber-700" : "text-[#62748E]"}`}>
        {length}/{limit}
    </span>
);

const formValues = (page) => ({
    meta_title: page?.meta_title || "",
    meta_description: page?.meta_description || "",
    meta_keywords: page?.meta_keywords || "",
});

/**
 * One website page: title / description / keywords + Google preview.
 * Empty field = the page default (shown as placeholder and in the preview).
 */
function PageSeoCard({ page, canEdit, onSaved }) {
    const [values, setValues] = useState(formValues(page));
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setValues(formValues(page));
    }, [page]);

    const dirty = JSON.stringify(values) !== JSON.stringify(formValues(page));
    const previewTitle = values.meta_title.trim() || page.default_title;
    const previewDescription = values.meta_description.trim() || page.default_description;
    const websiteUrl = page.path;

    const change = (event) => setValues((previous) => ({ ...previous, [event.target.name]: event.target.value }));

    const save = async () => {
        setSaving(true);

        try {
            const res = await saveSeoItem("pages", page.key, values);

            showToast(res?.message || "Page SEO saved.");
            onSaved(res?.data?.page);
        } catch (error) {
            showToast(error?.message || "Unable to save page SEO.", "error");
        } finally {
            setSaving(false);
        }
    };

    const id = (name) => `${page.key}_${name}`;

    return (
        <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h3 className="mb-0 text-base font-bold text-[#001737]">{page.label}</h3>
                    <a
                        href={websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#62748E] no-underline hover:text-[#E87722]"
                    >
                        {websiteUrl} <FiExternalLink size={11} />
                    </a>
                </div>
                <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${page.meta_title || page.meta_description || page.meta_keywords ? "bg-green-100 text-green-800" : "bg-gray-100 text-[#62748E]"}`}
                >
                    {page.meta_title || page.meta_description || page.meta_keywords ? "Custom" : "Default"}
                </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div className="space-y-3">
                    <div>
                        <div className="flex items-center justify-between gap-3">
                            <label htmlFor={id("title")} className={labelClass}>Meta Title</label>
                            <CharCount length={values.meta_title.length} limit={META_TITLE_LIMIT} />
                        </div>
                        <input
                            id={id("title")}
                            name="meta_title"
                            value={values.meta_title}
                            onChange={change}
                            maxLength={255}
                            disabled={!canEdit}
                            placeholder={page.default_title}
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <div className="flex items-center justify-between gap-3">
                            <label htmlFor={id("description")} className={labelClass}>Meta Description</label>
                            <CharCount length={values.meta_description.length} limit={META_DESCRIPTION_LIMIT} />
                        </div>
                        <textarea
                            id={id("description")}
                            name="meta_description"
                            rows={3}
                            value={values.meta_description}
                            onChange={change}
                            maxLength={1000}
                            disabled={!canEdit}
                            placeholder={page.default_description}
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <label htmlFor={id("keywords")} className={labelClass}>Meta Keywords</label>
                        <input
                            id={id("keywords")}
                            name="meta_keywords"
                            value={values.meta_keywords}
                            onChange={change}
                            maxLength={500}
                            disabled={!canEdit}
                            placeholder="e.g. property expo, real estate events, noida"
                            className={inputClass}
                        />
                        <p className="mb-0 mt-1 text-[11px] text-[#62748E]">Separate keywords with commas.</p>
                    </div>
                </div>

                {/* Google result preview */}
                <div>
                    <p className={`${labelClass} mb-1.5`}>Google Preview</p>
                    <div className="rounded-lg border border-gray-200 bg-gray-50 p-3">
                        <p className="mb-0.5 truncate text-xs text-[#202124]">bhumimanthan.com{websiteUrl === "/" ? "" : websiteUrl}</p>
                        <p className="mb-1 line-clamp-1 text-[17px] leading-snug text-[#1a0dab]">{previewTitle}</p>
                        <p className="mb-0 line-clamp-2 text-[13px] leading-snug text-[#4d5156]">{previewDescription}</p>
                    </div>
                    <p className="mb-0 mt-2 text-[11px] text-[#62748E]">
                        Empty fields use the default text shown in grey.
                    </p>

                    {canEdit && (
                        <div className="mt-4 flex justify-end gap-2">
                            {dirty && (
                                <button
                                    type="button"
                                    onClick={() => setValues(formValues(page))}
                                    disabled={saving}
                                    className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700"
                                >
                                    Reset
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={save}
                                disabled={saving || !dirty}
                                className="flex items-center gap-2 rounded-lg bg-[#E87722] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#d96818] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {saving && <Spinner size="sm" color="white" />}
                                {saving ? "Saving..." : "Save"}
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default function PageSeoListing() {
    const can = useAdminPermission();
    const canEdit = can("seo.edit");

    const [pages, setPages] = useState([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");

    useEffect(() => {
        getSeoItems("pages")
            .then((res) => setPages(Array.isArray(res?.data?.pages) ? res.data.pages : []))
            .catch((error) => showToast(error?.message || "Unable to load page SEO.", "error"))
            .finally(() => setLoading(false));
    }, []);

    const filtered = useMemo(() => {
        const term = search.trim().toLowerCase();

        if (!term) return pages;

        return pages.filter((page) => `${page.label} ${page.path}`.toLowerCase().includes(term));
    }, [pages, search]);

    const replacePage = (updated) => {
        if (!updated) return;

        setPages((previous) => previous.map((page) => (page.key === updated.key ? updated : page)));
    };

    return (
        <div>
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "Page SEO", active: true },
                ]}
                title="Page SEO"
            />

            <p className="mt-1 mb-0 text-sm text-[#62748E]">
                Title, description and keywords of each website page for Google. Property, blog, project and event detail pages have their own SEO.
            </p>

            <div className="mt-3 mb-4 relative w-full sm:max-w-sm">
                <FiSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                <input autoComplete="off" name="search_query"
                    type="search"
                    placeholder="Search page..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="h-10 w-full rounded-lg border border-gray-300 bg-white pl-9 pr-3 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100"
                />
            </div>

            {loading ? (
                <div className="space-y-4">
                    {[1, 2, 3].map((key) => (
                        <div key={key} className="h-56 animate-pulse rounded-xl border border-gray-100 bg-white" />
                    ))}
                </div>
            ) : filtered.length > 0 ? (
                <div className="space-y-4">
                    {filtered.map((page) => (
                        <PageSeoCard key={page.key} page={page} canEdit={canEdit} onSaved={replacePage} />
                    ))}
                </div>
            ) : (
                <div className="rounded-xl border border-dashed border-gray-300 bg-white py-14 text-center text-[#62748E]">
                    No page found
                </div>
            )}
        </div>
    );
}
