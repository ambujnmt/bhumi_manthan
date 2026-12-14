"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Spinner } from "@heroui/react";
import { FiCheckCircle, FiClock, FiEye, FiSend, FiX } from "react-icons/fi";
import Tmodal from "../../Tmodal/Tmodal";
import { FaCrown, FaStar } from "react-icons/fa";
import PageTitle from "../../Breadcrumb/PageTitle";
import { AgentAvatar } from "../../Home/Main/HomeSections/AgentStars";
import { showToast } from "../../../store/toast";
import { getMyFeatured, sendFeaturedRequest, withdrawFeaturedRequest } from "../../../utils/adminFetchApi";

const inputClass =
    "mt-1.5 w-full rounded-lg border border-gray-300 bg-white px-3 py-2.5 text-sm text-[#1A1F36] outline-none transition focus:border-[#E87722] focus:ring-2 focus:ring-orange-100";
const labelClass = "block text-sm font-medium text-[#283A86]";

const REQUEST_STATUS = {
    pending: { label: "Waiting for Admin", className: "bg-orange-100 text-[#c25e12]" },
    approved: { label: "Approved", className: "bg-green-100 text-green-700" },
    rejected: { label: "Rejected", className: "bg-red-100 text-red-700" },
    withdrawn: { label: "Withdrawn", className: "bg-gray-100 text-gray-500" },
};

const BOOKING_STATUS = {
    live: { label: "Live on Home Page", className: "bg-green-100 text-green-700" },
    scheduled: { label: "Scheduled", className: "bg-blue-100 text-blue-700" },
    pending: { label: "Payment Pending", className: "bg-orange-100 text-[#c25e12]" },
    paused: { label: "Paused by Admin", className: "bg-gray-200 text-gray-700" },
    expired: { label: "Expired", className: "bg-red-100 text-red-700" },
};

const inr = (value) =>
    Number(value || 0).toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });

const formatDate = (value) =>
    value ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";

const formatDateTime = (value) =>
    value ? new Date(value).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

const PAYMENT_STATUS = {
    paid: { label: "Payment Paid", className: "bg-green-100 text-green-700" },
    pending: { label: "Payment Pending", className: "bg-orange-100 text-[#c25e12]" },
    cancelled: { label: "Cancelled", className: "bg-gray-100 text-gray-500" },
};

function PaymentBadge({ status }) {
    const item = PAYMENT_STATUS[status];
    if (!item) return null;

    return <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${item.className}`}>{item.label}</span>;
}

function DetailSection({ title, children }) {
    return (
        <div className="rounded-xl border border-gray-100 bg-gray-50/60 p-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#62748E]">{title}</p>
            {children}
        </div>
    );
}

function DetailRow({ label, value }) {
    return (
        <div className="flex gap-3 py-0.5">
            <span className="w-32 shrink-0 text-[#62748E]">{label}</span>
            <span className="min-w-0 break-words font-medium text-[#1A1F36]">{value || "-"}</span>
        </div>
    );
}

const addDays = (value, days) => {
    const date = new Date(`${value}T00:00:00`);
    date.setDate(date.getDate() + days);
    const pad = (n) => String(n).padStart(2, "0");
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

/**
 * Seller / broker panel: ask admin to show me on the home
 * "Top Rated Sellers & Brokers Near You" section (paid slot).
 */
export default function GetFeatured() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [form, setForm] = useState({ starts_at: "", days: 30, note: "" });
    const [saving, setSaving] = useState(false);
    const [withdrawingId, setWithdrawingId] = useState(null);
    const [viewFor, setViewFor] = useState(null);

    const load = useCallback(async () => {
        try {
            const res = await getMyFeatured();
            setData(res.data);
            setForm((prev) => ({ ...prev, starts_at: res.data.earliest_start }));
        } catch (error) {
            showToast(error.message, "error");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        load();
    }, [load]);

    const pricePerMonth = Number(data?.price_per_month || 0);
    const quote = pricePerMonth > 0 ? Math.round((pricePerMonth * Number(form.days)) / 30) : 0;

    const handleSend = async () => {
        setSaving(true);
        try {
            const res = await sendFeaturedRequest({ starts_at: form.starts_at, days: Number(form.days), note: form.note });
            showToast(res.message, "success");
            setForm((prev) => ({ ...prev, note: "" }));
            await load();
        } catch (error) {
            showToast(error.message, "error");
        } finally {
            setSaving(false);
        }
    };

    const handleWithdraw = async (id) => {
        setWithdrawingId(id);
        try {
            const res = await withdrawFeaturedRequest(id);
            showToast(res.message, "success");
            await load();
        } catch (error) {
            showToast(error.message, "error");
        } finally {
            setWithdrawingId(null);
        }
    };

    const agent = data?.agent;
    const booking = data?.booking;

    return (
        <div className="space-y-4">
            <PageTitle
                breadCrumbItems={[
                    { label: "Dashboard", path: "/admin/dashboard" },
                    { label: "Get Featured", active: true },
                ]}
            />

            {loading ? (
                <div className="flex justify-center rounded-xl bg-white py-16">
                    <Spinner color="warning" />
                </div>
            ) : !data ? null : (
                <>
                    {/* Intro + my card */}
                    <div className="grid gap-4 lg:grid-cols-3">
                        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm lg:col-span-2">
                            <div className="flex items-start gap-3">
                                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-orange-50 text-[#E87722]">
                                    <FaCrown size={18} />
                                </span>
                                <div>
                                    <h2 className="mb-0 text-lg font-bold text-[#001737]">Show your profile on the Home Page</h2>
                                    <p className="mb-0 mt-1 text-sm leading-6 text-[#62748E]">
                                        Featured sellers & brokers are shown first in the <b>“Top Rated Sellers & Brokers Near You”</b> section
                                        of the website home page with a <b>Featured</b> tag. Send a request, admin will contact you for the
                                        payment and turn it on.
                                    </p>
                                    {pricePerMonth > 0 && (
                                        <p className="mb-0 mt-2 text-sm font-semibold text-[#E87722]">Price: {inr(pricePerMonth)} / month</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-[#62748E]">Your card on the website</p>
                            {agent ? (
                                <div className="flex items-center gap-3">
                                    <AgentAvatar agent={agent} className="h-12 w-12 text-sm" />
                                    <div className="min-w-0">
                                        <p className="mb-0 truncate font-semibold text-[#1A1F36]">{agent.name}</p>
                                        <p className="mb-0 text-xs text-[#62748E]">
                                            {agent.type} · {agent.properties_count} propert{agent.properties_count === 1 ? "y" : "ies"}
                                            {agent.cities?.length ? ` · ${agent.cities.join(", ")}` : ""}
                                        </p>
                                        {agent.rating_count > 0 && (
                                            <p className="mb-0 flex items-center gap-1 text-xs text-amber-600">
                                                <FaStar size={11} /> {agent.rating_avg} ({agent.rating_count})
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ) : (
                                <p className="mb-0 text-sm text-[#62748E]">Not shown yet: add a property and get it approved first.</p>
                            )}

                            {booking && (
                                <div className="mt-3 rounded-lg bg-gray-50 p-3 text-sm">
                                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${BOOKING_STATUS[booking.status]?.className || "bg-gray-100 text-gray-600"}`}>
                                        {BOOKING_STATUS[booking.status]?.label || booking.status}
                                    </span>
                                    <p className="mb-0 mt-2 text-[#1A1F36]">
                                        {formatDate(booking.starts_at)} – {formatDate(booking.ends_at)}
                                    </p>
                                    <p className="mb-0 text-xs text-[#62748E]">{booking.order_no}</p>
                                    <div className="mt-2">
                                        <PaymentBadge status={booking.payment_status} />
                                        {booking.payment_status === "paid" && booking.paid_at && (
                                            <span className="ml-2 text-xs text-[#62748E]">on {formatDateTime(booking.paid_at)}</span>
                                        )}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Request form */}
                    <div className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
                        <h3 className="mb-0 text-base font-bold text-[#001737]">
                            {booking && ["live", "scheduled", "paused"].includes(booking.status) ? "Request to Extend" : "Request to be Featured"}
                        </h3>

                        {!data.can_request ? (
                            <div className="mt-3 flex items-center gap-2 rounded-lg border border-orange-200 bg-orange-50 px-4 py-3 text-sm font-medium text-[#9a4a10]">
                                <FiClock className="h-4 w-4 shrink-0" />
                                {data.block_reason}
                            </div>
                        ) : (
                            <div className="mt-4 grid gap-4 md:grid-cols-3">
                                <div>
                                    <label className={labelClass}>Start Date</label>
                                    <input
                                        type="date"
                                        className={inputClass}
                                        min={data.earliest_start}
                                        value={form.starts_at}
                                        onChange={(e) => setForm({ ...form, starts_at: e.target.value })}
                                    />
                                </div>
                                <div>
                                    <label className={labelClass}>Duration</label>
                                    <select className={inputClass} value={form.days} onChange={(e) => setForm({ ...form, days: Number(e.target.value) })}>
                                        {Object.entries(data.durations || {}).map(([days, label]) => (
                                            <option key={days} value={days}>{label}</option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className={labelClass}>Till</label>
                                    <div className={`${inputClass} bg-gray-50`}>
                                        {form.starts_at ? formatDate(addDays(form.starts_at, Number(form.days) - 1)) : "-"}
                                        {quote > 0 && <span className="ml-2 font-semibold text-[#E87722]">≈ {inr(quote)}</span>}
                                    </div>
                                </div>
                                <div className="md:col-span-3">
                                    <label className={labelClass}>Message to Admin (optional)</label>
                                    <textarea
                                        rows={3}
                                        maxLength={1000}
                                        className={inputClass}
                                        placeholder="e.g. Best time to call, preferred payment method..."
                                        value={form.note}
                                        onChange={(e) => setForm({ ...form, note: e.target.value })}
                                    />
                                </div>
                                <div className="md:col-span-3">
                                    <button
                                        type="button"
                                        onClick={handleSend}
                                        disabled={saving || !form.starts_at}
                                        className="inline-flex items-center gap-2 rounded-lg bg-[#E87722] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#d96818] disabled:opacity-70"
                                    >
                                        {saving ? <Spinner size="sm" color="white" /> : <FiSend size={15} />}
                                        Send Request
                                    </button>
                                    <p className="mb-0 mt-2 text-xs text-[#62748E]">Final price is confirmed by admin. You are shown on the website once the payment is received.</p>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* My requests */}
                    <div className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
                        <h3 className="mb-0 border-b border-gray-100 px-5 py-3 text-base font-bold text-[#001737]">My Requests</h3>
                        {data.requests.length === 0 ? (
                            <p className="mb-0 px-5 py-8 text-center text-sm text-[#62748E]">No requests yet.</p>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="bg-gray-50 text-xs uppercase text-[#62748E]">
                                        <tr>
                                            <th className="px-4 py-3">Request</th>
                                            <th className="px-4 py-3">Period</th>
                                            <th className="px-4 py-3">Price</th>
                                            <th className="px-4 py-3">Status</th>
                                            <th className="px-4 py-3">Payment</th>
                                            <th className="px-4 py-3"></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.requests.map((r) => (
                                            <tr key={r.id} className="border-t border-gray-100 align-top">
                                                <td className="px-4 py-3">
                                                    <p className="mb-0 font-semibold text-[#1A1F36]">{r.request_no}</p>
                                                    <p className="mb-0 text-xs text-[#62748E]">{formatDate(r.created_at)}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    {formatDate(r.starts_at)} – {formatDate(r.ends_at)}
                                                    <p className="mb-0 text-xs text-[#62748E]">{r.days} days</p>
                                                </td>
                                                <td className="px-4 py-3">{r.amount > 0 ? inr(r.amount) : "-"}</td>
                                                <td className="px-4 py-3">
                                                    <span className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${REQUEST_STATUS[r.status]?.className}`}>
                                                        {r.status === "approved" && <FiCheckCircle size={12} />}
                                                        {REQUEST_STATUS[r.status]?.label || r.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    {r.payment ? <PaymentBadge status={r.payment.status} /> : <span className="text-[#62748E]">-</span>}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="flex justify-end gap-2">
                                                    <button
                                                        type="button"
                                                        onClick={() => setViewFor(r)}
                                                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-[#E87722] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#d96818]"
                                                    >
                                                        <FiEye size={13} /> View Detail
                                                    </button>
                                                    {r.status === "pending" && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleWithdraw(r.id)}
                                                            disabled={withdrawingId === r.id}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60"
                                                        >
                                                            {withdrawingId === r.id ? <Spinner size="sm" /> : <FiX size={13} />}
                                                            Withdraw
                                                        </button>
                                                    )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {/* Request detail + payment */}
            <Tmodal isOpen={Boolean(viewFor)} onClose={() => setViewFor(null)} size="2xl" title={viewFor ? `Request ${viewFor.request_no}` : "Request Detail"}>
                {viewFor && (
                    <div className="space-y-4 pb-3 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${REQUEST_STATUS[viewFor.status]?.className}`}>
                                {REQUEST_STATUS[viewFor.status]?.label || viewFor.status}
                            </span>
                            {viewFor.payment && <PaymentBadge status={viewFor.payment.status} />}
                            <span className="text-xs text-[#62748E]">Sent on {formatDateTime(viewFor.created_at)}</span>
                        </div>

                        <DetailSection title="Requested Period">
                            <DetailRow label="Start" value={formatDate(viewFor.starts_at)} />
                            <DetailRow label="End" value={formatDate(viewFor.ends_at)} />
                            <DetailRow label="Duration" value={`${viewFor.days} days`} />
                            <DetailRow label="Price (quoted)" value={viewFor.amount > 0 ? inr(viewFor.amount) : "-"} />
                            <DetailRow label="Your Message" value={viewFor.note} />
                        </DetailSection>

                        <DetailSection title="Payment">
                            {!viewFor.payment ? (
                                <p className="mb-0 text-[#62748E]">
                                    {viewFor.status === "pending"
                                        ? "Admin has not approved this request yet. Payment comes after approval."
                                        : "No payment for this request."}
                                </p>
                            ) : viewFor.payment.status === "paid" ? (
                                <>
                                    <DetailRow label="Status" value={<PaymentBadge status="paid" />} />
                                    <DetailRow label="Amount" value={inr(viewFor.payment.amount)} />
                                    <DetailRow label="Method" value={viewFor.payment.payment_method} />
                                    <DetailRow label="Reference / UTR" value={viewFor.payment.payment_reference} />
                                    <DetailRow label="Paid On" value={formatDateTime(viewFor.payment.paid_at)} />
                                    <DetailRow label="Featured" value={`${formatDate(viewFor.payment.starts_at)} – ${formatDate(viewFor.payment.ends_at)}`} />
                                    <DetailRow label="Booking" value={viewFor.payment.order_no} />
                                </>
                            ) : viewFor.payment.status === "pending" ? (
                                <>
                                    <DetailRow label="Status" value={<PaymentBadge status="pending" />} />
                                    <DetailRow label="Amount Due" value={inr(viewFor.payment.amount)} />
                                    <DetailRow label="Booked Period" value={`${formatDate(viewFor.payment.starts_at)} – ${formatDate(viewFor.payment.ends_at)}`} />
                                    <DetailRow label="Booking" value={viewFor.payment.order_no} />
                                    <p className="mb-0 mt-2 rounded-lg bg-orange-50 px-3 py-2 text-xs text-[#9a4a10]">
                                        Approved. Please pay the admin; you are shown on the home page once the payment is marked received.
                                    </p>
                                </>
                            ) : (
                                <>
                                    <DetailRow label="Status" value={<PaymentBadge status="cancelled" />} />
                                    <p className="mb-0 mt-1 text-[#62748E]">The booking for this request was cancelled or removed by admin. No payment is due.</p>
                                </>
                            )}
                        </DetailSection>

                        {viewFor.status !== "pending" && viewFor.status !== "withdrawn" && (
                            <DetailSection title="Admin Reply">
                                <DetailRow label="On" value={formatDateTime(viewFor.processed_at)} />
                                <DetailRow label="Note" value={viewFor.admin_note} />
                            </DetailSection>
                        )}
                    </div>
                )}
            </Tmodal>
        </div>
    );
}
