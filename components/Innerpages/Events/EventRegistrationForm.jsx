import React, { useState } from "react";
import { Spinner } from "@heroui/react";
import { FaCalendarCheck, FaCheckCircle, FaWhatsapp } from "react-icons/fa";
import { FiMail, FiMapPin, FiMinus, FiPhone, FiPlus, FiUser } from "react-icons/fi";
import Tmodal from "../../Tmodal/Tmodal";
import { registerForEvent, submitEnquiryForm } from "../../../utils/fetchApi";
import { formatEventDateRange } from "./eventUtils";
import PhoneOtpField, { isValidEmail, isValidMobile } from "../../Common/PhoneOtpField";

// "+91 98765 43210" style; 10-digit numbers (with or without a leading 0) get +91
const displayPhone = (phone = "") => {
    const value = String(phone).trim();
    if (value.startsWith("+")) return value;
    const digits = value.replace(/\D/g, "").replace(/^0+/, "");
    return digits.length === 10 ? `+91 ${digits.slice(0, 5)} ${digits.slice(5)}` : value;
};
const telPhone = (phone = "") => {
    const digits = String(phone).replace(/\D/g, "").replace(/^0+/, "");
    return digits.length === 10 ? `+91${digits}` : `+${digits}`;
};
const whatsappPhone = (phone = "") => {
    const digits = String(phone).replace(/\D/g, "").replace(/^0+/, "");
    return digits.length === 10 ? `91${digits}` : digits;
};

const initialForm = {
    event: "",
    name: "",
    phone: "",
    email: "",
    attendees: "1",
    message: "",
};

// Same limit as the API (attendees: 1-20)
const MAX_ATTENDEES = 20;
const clampAttendees = (value) => String(Math.min(MAX_ATTENDEES, Math.max(1, Number(value) || 1)));

const stepButtonClass =
    "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gray-200 bg-white text-[18px] text-[var(--primary-color)] transition hover:border-[var(--primary-color)] hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-40";

const inputClass =
    "h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 text-[14px] text-[var(--text-color1)] outline-none transition focus:border-[var(--primary-color)] focus:bg-white focus:ring-2 focus:ring-orange-100";

const labelClass = "mb-1.5 block text-[13px] font-semibold text-[var(--text-color1)]";

/**
 * Register for an event, or send a general event enquiry.
 * fixedEvent: event detail page -> form is only for that event (no event dropdown).
 * fixedEvent: POST /api/events/register (like Get Number) -> organizer contact shown after submit.
 * Event list form: POST /api/enquiry with `event` (no contact in the response).
 */
export default function EventRegistrationForm({ events = [], fixedEvent = null, idPrefix = "er" }) {
    const fixedValue = fixedEvent ? fixedEvent.slug || String(fixedEvent.id) : "";
    const startForm = { ...initialForm, event: fixedValue };

    const [form, setForm] = useState(startForm);
    // From the phone OTP (sent as phone_verification_token)
    const [phoneToken, setPhoneToken] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [result, setResult] = useState(null);
    const [contactOpen, setContactOpen] = useState(false);

    const handleChange = (event) => {
        const { name, value } = event.target;
        setForm((previous) => ({ ...previous, [name]: value }));
        if (result && !result.ok) setResult(null);
    };

    // Typing: digits only, never above the limit. Empty is allowed until the field loses focus.
    const handleAttendeesType = (event) => {
        const digits = event.target.value.replace(/\D/g, "");
        setForm((previous) => ({ ...previous, attendees: digits ? clampAttendees(digits) : "" }));
    };

    // - / + buttons
    const stepAttendees = (step) =>
        setForm((previous) => ({ ...previous, attendees: clampAttendees((Number(previous.attendees) || 1) + step) }));

    const handleSubmit = async (event) => {
        event.preventDefault();

        if (form.name.trim().length < 2) {
            setResult({ ok: false, message: "Please enter your full name." });
            return;
        }

        if (!isValidEmail(form.email)) {
            setResult({ ok: false, message: "Enter a valid email address." });
            return;
        }

        if (!isValidMobile(form.phone)) {
            setResult({ ok: false, message: "Enter a valid 10-digit mobile number." });
            return;
        }

        if (!phoneToken) {
            setResult({ ok: false, message: "Please verify your mobile number with OTP." });
            return;
        }

        setSubmitting(true);
        setResult(null);

        const payload = {
            event: form.event || undefined,
            attendees: form.event ? Number(form.attendees) || 1 : undefined,
            name: form.name.trim(),
            phone: form.phone,
            email: form.email.trim(),
            message: form.message.trim() || undefined,
            phone_verification_token: phoneToken,
        };

        // Event detail page: registration API answers with the organizer contact
        const res = fixedEvent ? await registerForEvent(payload) : await submitEnquiryForm(payload);

        setSubmitting(false);

        if (res?.status) {
            setForm(startForm);
            setPhoneToken("");
            setResult({ ok: true, message: res.message, contact: res.data?.contact || null, event: res.data?.event || null });
            // Who created the event, with number: shown in a popup right away
            if (res.data?.contact) setContactOpen(true);
        } else {
            // Verification expired on the server -> verify again
            if (res?.requires_otp) setPhoneToken("");
            setResult({ ok: false, message: res?.message || "Something went wrong. Please try again." });
        }
    };

    return (
        <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-[0_14px_40px_rgba(18,48,95,0.12)]">
            <div className="px-4 py-4" style={{ background: "linear-gradient(120deg, #12305F 0%, #1B4380 100%)" }}>
                <p className="mb-0 flex items-center gap-2 text-[17px] font-bold text-white">
                    <FaCalendarCheck className="text-[#F2B544]" /> {fixedEvent ? "Register for this Event" : "Register for an Event"}
                </p>
                <p className="mb-0 mt-1 text-[13px] text-white/70">
                    {fixedEvent
                        ? "Book your spot. Our team will call you back with the details."
                        : "Book your spot or ask us anything. Our team will call you back."}
                </p>
            </div>

            {result?.ok ? (
                <div className="px-4 py-10 text-center">
                    <FaCheckCircle className="mx-auto text-[40px] text-green-500" />
                    <p className="mb-0 mt-3 text-[15px] font-semibold text-[var(--text-color1)]">{result.message}</p>

                    {/* Organizer contact (only after registering) */}
                    {result.contact ? (
                        <div className="mt-5 rounded-xl border border-gray-100 bg-gray-50 p-4 text-left">
                            <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide text-gray-500">Organizer Contact</p>
                            {result.contact.name && (
                                <p className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-[var(--text-color1)]">
                                    <FiUser className="shrink-0 text-gray-400" />
                                    {result.contact.name}
                                    {result.contact.brand ? <span className="font-normal text-gray-500">· {result.contact.brand}</span> : null}
                                </p>
                            )}
                            {result.contact.phone && (
                                <a
                                    href={`tel:${telPhone(result.contact.phone)}`}
                                    className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-[var(--primary-color)] no-underline hover:underline"
                                >
                                    <FiPhone className="shrink-0" /> {displayPhone(result.contact.phone)}
                                </a>
                            )}
                            {result.contact.email && (
                                <a
                                    href={`mailto:${result.contact.email}`}
                                    className="flex items-center gap-2 break-all text-[14px] font-semibold text-[var(--primary-color)] no-underline hover:underline"
                                >
                                    <FiMail className="shrink-0" /> {result.contact.email}
                                </a>
                            )}
                        </div>
                    ) : fixedEvent ? (
                        <p className="mb-0 mt-2 text-[13px] text-gray-500">The organizer will contact you with the event details.</p>
                    ) : null}
                    {result.contact && (
                        <button
                            type="button"
                            onClick={() => setContactOpen(true)}
                            className="mt-4 block w-full rounded-xl bg-[var(--primary-color)] px-5 py-2.5 text-[14px] font-semibold text-white transition hover:opacity-90"
                        >
                            View Organizer Details
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={() => setResult(null)}
                        className="mt-5 rounded-xl border border-[var(--primary-color)] px-5 py-2.5 text-[14px] font-semibold text-[var(--primary-color)] transition hover:bg-[var(--primary-color)] hover:text-white"
                    >
                        {fixedEvent ? "Register another person" : "Register for another event"}
                    </button>
                </div>
            ) : (
                <form onSubmit={handleSubmit} className="space-y-3.5 px-4 py-5">
                    {!fixedEvent && (
                    <div>
                        <label htmlFor={`${idPrefix}_event`} className={labelClass}>Event</label>
                        <select id={`${idPrefix}_event`} name="event" value={form.event} onChange={handleChange} className={inputClass}>
                            <option value="">General enquiry (no specific event)</option>
                            {events.map((item) => (
                                <option key={item.id} value={item.slug || String(item.id)}>
                                    {item.title}
                                    {item.event_date ? ` · ${formatEventDateRange(item, { day: "2-digit", month: "short" })}` : ""}
                                </option>
                            ))}
                        </select>
                    </div>
                    )}

                    <div>
                        <label htmlFor={`${idPrefix}_name`} className={labelClass}>
                            Full Name <span className="text-red-500">*</span>
                        </label>
                        <input
                            id={`${idPrefix}_name`}
                            name="name"
                            required
                            maxLength={100}
                            value={form.name}
                            onChange={handleChange}
                            placeholder="Your name"
                            autoComplete="name"
                            className={inputClass}
                        />
                    </div>

                    <div>
                        <p className={labelClass}>
                            Mobile Number <span className="text-red-500">*</span>
                        </p>
                        {/* Mobile + OTP (registration is sent only after verification) */}
                        <PhoneOtpField
                            phone={form.phone}
                            onPhoneChange={(phone) => {
                                setForm((previous) => ({ ...previous, phone }));
                                if (result && !result.ok) setResult(null);
                            }}
                            token={phoneToken}
                            onTokenChange={setPhoneToken}
                            variant="plain"
                            disabled={submitting}
                        />
                    </div>

                    <div>
                        <label htmlFor={`${idPrefix}_email`} className={labelClass}>
                            Email <span className="text-red-500">*</span>
                        </label>
                        <input
                            id={`${idPrefix}_email`}
                            name="email"
                            type="email"
                            required
                            maxLength={255}
                            value={form.email}
                            onChange={handleChange}
                            placeholder="you@example.com"
                            autoComplete="email"
                            className={inputClass}
                        />
                    </div>

                    {form.event && (
                        <div>
                            <label htmlFor={`${idPrefix}_attendees`} className={labelClass}>Number of Attendees</label>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => stepAttendees(-1)}
                                    disabled={submitting || Number(form.attendees) <= 1}
                                    aria-label="Decrease attendees"
                                    className={stepButtonClass}
                                >
                                    <FiMinus />
                                </button>
                                <input
                                    id={`${idPrefix}_attendees`}
                                    name="attendees"
                                    type="text"
                                    inputMode="numeric"
                                    value={form.attendees}
                                    onChange={handleAttendeesType}
                                    onBlur={() => stepAttendees(0)}
                                    disabled={submitting}
                                    className={`${inputClass} text-center font-semibold`}
                                />
                                <button
                                    type="button"
                                    onClick={() => stepAttendees(1)}
                                    disabled={submitting || Number(form.attendees) >= MAX_ATTENDEES}
                                    aria-label="Increase attendees"
                                    className={stepButtonClass}
                                >
                                    <FiPlus />
                                </button>
                            </div>
                        </div>
                    )}

                    <div>
                        <label htmlFor={`${idPrefix}_message`} className={labelClass}>Message</label>
                        <textarea
                            id={`${idPrefix}_message`}
                            name="message"
                            rows={3}
                            maxLength={3000}
                            value={form.message}
                            onChange={handleChange}
                            placeholder="Any question about the event?"
                            className={`${inputClass} h-auto resize-none py-2.5`}
                        />
                    </div>

                    {result && !result.ok && (
                        <p role="alert" className="mb-0 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-700">
                            {result.message}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={submitting || !phoneToken}
                        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--primary-color)] text-[15px] font-semibold text-white transition hover:bg-[#d96818] disabled:opacity-70"
                    >
                        {submitting ? (
                            <>
                                <Spinner size="sm" color="white" /> Submitting...
                            </>
                        ) : form.event ? (
                            "Register Now"
                        ) : (
                            "Send Enquiry"
                        )}
                    </button>
                </form>
            )}
            {/* After registering: who created this event, with number */}
            <Tmodal isOpen={contactOpen && Boolean(result?.contact)} onClose={() => setContactOpen(false)} size="md" title="Registration Confirmed">
                {result?.contact && (
                    <div className="space-y-4 pb-3">
                        <div className="flex items-start gap-3 rounded-xl bg-green-50 p-3 text-[13px] text-green-800">
                            <FaCheckCircle className="mt-0.5 shrink-0 text-[18px] text-green-600" />
                            <span>{result.message}</span>
                        </div>

                        <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                            <p className="mb-3 text-[11px] font-semibold uppercase tracking-wide text-gray-500">Event created by</p>
                            <div className="flex items-center gap-3">
                                {result.contact.image ? (
                                    <img src={result.contact.image} alt={result.contact.name} className="h-14 w-14 shrink-0 rounded-full object-cover" />
                                ) : (
                                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[var(--primary-color)] text-xl font-bold uppercase text-white">
                                        {(result.contact.name || "?").trim().charAt(0)}
                                    </span>
                                )}
                                <div className="min-w-0">
                                    <p className="mb-0 flex flex-wrap items-center gap-2 text-[16px] font-bold text-[var(--text-color1)]">
                                        <span className="break-words">{result.contact.name}</span>
                                        {result.contact.role && (
                                            <span className="rounded bg-orange-100 px-1.5 py-0.5 text-[11px] font-semibold text-[#E87722]">{result.contact.role}</span>
                                        )}
                                    </p>
                                    {result.contact.brand && <p className="mb-0 text-[13px] text-gray-500">{result.contact.brand}</p>}
                                    {result.contact.city && (
                                        <p className="mb-0 flex items-center gap-1 text-[12px] text-gray-500"><FiMapPin className="shrink-0" /> {result.contact.city}</p>
                                    )}
                                </div>
                            </div>

                            <div className="mt-4 space-y-2">
                                {result.contact.phone && (
                                    <a
                                        href={`tel:${telPhone(result.contact.phone)}`}
                                        className="flex items-center gap-2 text-[15px] font-semibold text-[var(--primary-color)] no-underline hover:underline"
                                    >
                                        <FiPhone className="shrink-0" /> {displayPhone(result.contact.phone)}
                                    </a>
                                )}
                                {result.contact.email && (
                                    <a
                                        href={`mailto:${result.contact.email}`}
                                        className="flex items-center gap-2 break-all text-[14px] font-semibold text-[var(--primary-color)] no-underline hover:underline"
                                    >
                                        <FiMail className="shrink-0" /> {result.contact.email}
                                    </a>
                                )}
                            </div>

                            {/* Organizer / contact typed in the event (when different) */}
                            {(result.contact.organizer || result.contact.event_phone || result.contact.event_email) && (
                                <div className="mt-3 border-t border-gray-200 pt-3 text-[13px] text-gray-600">
                                    <p className="mb-1 flex items-center gap-1.5"><FiUser className="shrink-0 text-gray-400" /> Organizer: <b>{result.contact.organizer || result.contact.name}</b></p>
                                    {result.contact.event_phone && (
                                        <a href={`tel:${telPhone(result.contact.event_phone)}`} className="mb-1 flex items-center gap-1.5 font-semibold text-[var(--primary-color)] no-underline hover:underline">
                                            <FiPhone className="shrink-0" /> {displayPhone(result.contact.event_phone)}
                                        </a>
                                    )}
                                    {result.contact.event_email && (
                                        <a href={`mailto:${result.contact.event_email}`} className="flex items-center gap-1.5 break-all font-semibold text-[var(--primary-color)] no-underline hover:underline">
                                            <FiMail className="shrink-0" /> {result.contact.event_email}
                                        </a>
                                    )}
                                </div>
                            )}
                        </div>

                        {result.contact.phone && (
                            <div className="grid grid-cols-2 gap-3">
                                <a
                                    href={`tel:${telPhone(result.contact.phone)}`}
                                    className="flex items-center justify-center gap-2 rounded-xl bg-[var(--primary-color)] py-2.5 text-[14px] font-semibold text-white no-underline hover:opacity-90 hover:text-white"
                                >
                                    <FiPhone /> Call Now
                                </a>
                                <a
                                    href={`https://wa.me/${whatsappPhone(result.contact.phone)}?text=${encodeURIComponent(`Hi, I have registered for "${result.event?.title || "your event"}".`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center justify-center gap-2 rounded-xl border border-green-600 py-2.5 text-[14px] font-semibold text-green-700 no-underline hover:bg-green-50"
                                >
                                    <FaWhatsapp /> WhatsApp
                                </a>
                            </div>
                        )}
                    </div>
                )}
            </Tmodal>
        </div>
    );
}
