"use client";

import React, { useEffect, useState } from "react";
import { Spinner } from "@heroui/react";
import { FiArrowDown, FiArrowUp, FiPlus, FiTrash2 } from "react-icons/fi";
import { fetchFAQs } from "../../../utils/fetchApi";
import { saveFaqs } from "../../../utils/adminFetchApi";
import { showToast } from "../../../store/toast";
import RichTextEditor from "../../RichTextEditor/RichTextEditor";

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100";

const labelClass = "block text-sm font-medium text-[#283A86]";

const iconButton =
    "flex h-8 w-8 items-center justify-center rounded-lg text-gray-500 hover:bg-gray-100 disabled:opacity-30";

// Local key for React list (FAQ id from API is only the position)
const newFaq = () => ({ key: Date.now() + Math.random(), question: "", answer: "", status: true });

export default function FaqSettings() {
    const [faqs, setFaqs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [loadFailed, setLoadFailed] = useState(false);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");

    // No FAQs saved yet -> one empty FAQ, ready to fill
    const applyList = (list) =>
        setFaqs(
            Array.isArray(list) && list.length > 0
                ? list.map((faq) => ({
                      key: Date.now() + Math.random(),
                      question: faq.question || "",
                      answer: faq.answer || "",
                      status: faq.status === 1 || faq.status === true,
                  }))
                : [newFaq()]
        );

    useEffect(() => {
        fetchFAQs()
            .then((res) => {
                // Not loaded: saving now would replace the FAQs already on the website
                if (!res?.status) {
                    setLoadFailed(true);
                    setMessage("FAQs could not be loaded. Please refresh the page and try again.");
                    return;
                }

                applyList(res.data);
            })
            .finally(() => setLoading(false));
    }, []);

    const update = (key, changes) =>
        setFaqs((previous) => previous.map((faq) => (faq.key === key ? { ...faq, ...changes } : faq)));

    const move = (index, direction) =>
        setFaqs((previous) => {
            const next = [...previous];
            const target = index + direction;

            if (target < 0 || target >= next.length) return previous;

            [next[index], next[target]] = [next[target], next[index]];
            return next;
        });

    const handleSubmit = async (event) => {
        event.preventDefault();

        const incomplete = faqs.findIndex((faq) => !faq.question.trim() || !faq.answer);

        if (incomplete !== -1) {
            setMessage(`FAQ #${incomplete + 1} needs both a question and an answer.`);
            return;
        }

        setSaving(true);
        setMessage("");

        try {
            const res = await saveFaqs(
                faqs.map(({ question, answer, status }) => ({ question, answer, status }))
            );

            applyList(res?.data);
            showToast(res?.message || "FAQs saved successfully.");
        } catch (error) {
            setMessage(error?.message || "Something went wrong while saving.");
            showToast(error?.message || "Something went wrong while saving.", "error");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex min-h-[300px] items-center justify-center">
                <Spinner size="lg" />
            </div>
        );
    }

    return (
        <form onSubmit={handleSubmit} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-5 border-b border-gray-100 pb-3">
                <h3 className="text-base font-bold text-[#001737]">FAQs</h3>
                <p className="mt-1 text-xs text-[#62748E]">
                    Shown on the FAQs page in this order. Only active FAQs are visible on the website.
                </p>
            </div>

            {message && (
                <div role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {message}
                </div>
            )}

            {faqs.length === 0 && !loadFailed && (
                <p className="mb-0 text-sm text-[#62748E]">No FAQs yet. Click &quot;Add FAQ&quot; to create one.</p>
            )}

            <div className="space-y-4">
                {faqs.map((faq, index) => (
                    <div key={faq.key} className="rounded-xl border border-gray-200 bg-gray-50/60 p-4">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <span className="text-sm font-semibold text-[#001737]">FAQ {index + 1}</span>

                            <div className="flex items-center">
                                <label className="mr-3 flex cursor-pointer items-center gap-2 text-sm font-medium text-[#1A1F36]">
                                    <input
                                        type="checkbox"
                                        checked={faq.status}
                                        onChange={(e) => update(faq.key, { status: e.target.checked })}
                                        className="h-4 w-4 accent-[#E87722]"
                                    />
                                    Active
                                </label>
                                <button type="button" onClick={() => move(index, -1)} disabled={index === 0} className={iconButton} aria-label={`Move FAQ ${index + 1} up`}>
                                    <FiArrowUp size={15} />
                                </button>
                                <button type="button" onClick={() => move(index, 1)} disabled={index === faqs.length - 1} className={iconButton} aria-label={`Move FAQ ${index + 1} down`}>
                                    <FiArrowDown size={15} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setFaqs((previous) => previous.filter((item) => item.key !== faq.key))}
                                    className={`${iconButton} hover:!bg-red-50 hover:text-red-600`}
                                    aria-label={`Remove FAQ ${index + 1}`}
                                >
                                    <FiTrash2 size={15} />
                                </button>
                            </div>
                        </div>

                        <label className={labelClass}>
                            Question <span className="text-red-500">*</span>
                            <input
                                value={faq.question}
                                onChange={(e) => update(faq.key, { question: e.target.value })}
                                maxLength={500}
                                placeholder="How do I list my property?"
                                className={`${inputClass} font-normal`}
                            />
                        </label>

                        <div className="mt-4">
                            <p className={`${labelClass} mb-1.5`}>
                                Answer <span className="text-red-500">*</span>
                            </p>
                            <RichTextEditor
                                value={faq.answer}
                                onChange={(html) => update(faq.key, { answer: html })}
                                placeholder="Write the answer..."
                                minHeight={110}
                            />
                        </div>
                    </div>
                ))}
            </div>

            <button
                type="button"
                onClick={() => setFaqs((previous) => [...previous, newFaq()])}
                className="mt-4 inline-flex items-center gap-2 rounded-lg border border-dashed border-[#E87722] px-4 py-2 text-sm font-semibold text-[#E87722] hover:bg-orange-50"
            >
                <FiPlus size={16} /> Add FAQ
            </button>

            <div className="mt-5 flex flex-col-reverse justify-end gap-3 border-t border-gray-200 pt-5 sm:flex-row">
                <a
                    href="/user/cms/faqs"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg border border-gray-300 px-5 py-2.5 text-center text-sm font-semibold text-[#001737] hover:bg-gray-50"
                >
                    View Page
                </a>

                <button
                    type="submit"
                    disabled={saving || loadFailed}
                    className="inline-flex min-w-[150px] items-center justify-center gap-2 rounded-lg bg-[#E87722] px-6 py-2.5 text-sm font-semibold text-white hover:bg-[#cf681b] disabled:opacity-70"
                >
                    {saving ? (
                        <>
                            <Spinner size="sm" color="white" />
                            Saving...
                        </>
                    ) : (
                        "Save FAQs"
                    )}
                </button>
            </div>
        </form>
    );
}
