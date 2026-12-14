import NextLink from "next/link";
import React, { useState } from "react";
import {
    FaArrowLeft,
    FaBalanceScale,
    FaBell,
    FaCheckCircle,
    FaCoins,
    FaHandshake,
    FaHome,
    FaPercent,
    FaRocket,
    FaRupeeSign,
    FaShieldAlt,
} from "react-icons/fa";
import { subscribeNewsletter } from "../../../utils/fetchApi";

// Services listed under the footer "Loans & Finance" column
const SERVICES = [
    { title: "Home Loans", text: "Compare rates from top banks and get quick approval for your dream home.", icon: FaHome },
    { title: "Gold Loans", text: "Instant funds against your gold with low interest and safe custody.", icon: FaCoins },
    { title: "Property Valuation", text: "Know the right market value of any property from certified experts.", icon: FaRupeeSign },
    { title: "Legal Verification", text: "Title, documents and approvals checked by experienced property lawyers.", icon: FaBalanceScale },
    { title: "Escrow Services", text: "Your token and payment money held safely until the deal is complete.", icon: FaShieldAlt },
    { title: "Trusted Partners", text: "Verified banks, NBFCs and advisors, all in one place.", icon: FaHandshake },
];

const HIGHLIGHTS = ["Lowest interest rates", "Doorstep documentation", "100% transparent process"];

export default function ComingSoon() {
    const [email, setEmail] = useState("");
    const [sending, setSending] = useState(false);
    const [result, setResult] = useState(null);

    const handleNotify = async (e) => {
        e.preventDefault();
        if (!email.trim()) return;

        setSending(true);
        setResult(null);
        const res = await subscribeNewsletter(email.trim());
        setSending(false);

        if (res?.status) {
            setResult({ ok: true, message: "Done! We will email you as soon as it is live." });
            setEmail("");
        } else {
            const errors = res?.errors ? Object.values(res.errors).flat().join(" ") : "";
            setResult({ ok: false, message: errors || res?.message || "Something went wrong. Please try again." });
        }
    };

    return (
        <div className="overflow-hidden">
            {/* Hero */}
            <section className="relative bg-gradient-to-br from-[#FFF6EE] via-white to-[#EEF2FB]">
                {/* soft background shapes */}
                <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-[rgba(232,119,34,0.12)] blur-3xl" />
                <div className="pointer-events-none absolute -bottom-32 right-0 h-80 w-80 rounded-full bg-[rgba(40,58,134,0.10)] blur-3xl" />
                <div
                    className="pointer-events-none absolute inset-0 opacity-[0.35]"
                    style={{ backgroundImage: "radial-gradient(rgba(40,58,134,0.18) 1px, transparent 1px)", backgroundSize: "22px 22px" }}
                />

                <div className="container relative grid items-center gap-12 py-14 sm:py-20 lg:grid-cols-[1.1fr_0.9fr]">
                    {/* Text */}
                    <div className="text-center lg:text-left">
                        <span className="inline-flex items-center gap-2 rounded-full border border-orange-200 bg-white px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-[var(--primary-color)] shadow-sm">
                            <span className="relative flex h-2 w-2">
                                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[var(--primary-color)] opacity-75" />
                                <span className="relative inline-flex h-2 w-2 rounded-full bg-[var(--primary-color)]" />
                            </span>
                            Coming Soon
                        </span>

                        <h1 className="mt-5 text-4xl font-extrabold leading-tight tracking-tight text-[var(--text-color1)] sm:text-5xl">
                            Loans &{" "}
                            <span className="bg-gradient-to-r from-[#E87722] to-[#f5a35c] bg-clip-text text-transparent">Finance</span>
                            <br className="hidden sm:block" /> made simple.
                        </h1>

                        <p className="mx-auto mt-5 max-w-xl text-[16px] leading-7 text-[var(--text-color2)] lg:mx-0">
                            From home loans to legal checks, everything you need to buy or sell property with confidence.
                            We are putting the final touches. It will be live very soon!
                        </p>

                        <ul className="mx-auto mt-6 flex max-w-xl list-none flex-wrap justify-center gap-x-5 gap-y-2 !pl-0 lg:mx-0 lg:justify-start">
                            {HIGHLIGHTS.map((item) => (
                                <li key={item} className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-color1)]">
                                    <FaCheckCircle className="text-green-500" size={14} />
                                    {item}
                                </li>
                            ))}
                        </ul>

                        {/* Notify me */}
                        <form onSubmit={handleNotify} className="mx-auto mt-8 max-w-lg lg:mx-0">
                            <div className="flex flex-col gap-2 rounded-2xl border border-gray-200 bg-white p-2 shadow-lg shadow-orange-100/60 sm:flex-row">
                                <div className="flex flex-1 items-center gap-2 px-3">
                                    <FaBell className="shrink-0 text-[var(--primary-color)]" size={15} />
                                    <input
                                        type="email"
                                        required
                                        value={email}
                                        onChange={(e) => setEmail(e.target.value)}
                                        placeholder="Enter your email to get notified"
                                        className="h-11 w-full bg-transparent text-sm text-[var(--text-color1)] outline-none placeholder:text-gray-400"
                                    />
                                </div>
                                <button
                                    type="submit"
                                    disabled={sending}
                                    className="h-11 shrink-0 rounded-xl bg-[var(--primary-color)] px-6 text-sm font-semibold text-white transition hover:bg-[#d96818] disabled:opacity-70"
                                >
                                    {sending ? "Please wait..." : "Notify Me"}
                                </button>
                            </div>
                            {result && (
                                <p className={`mb-0 mt-2 text-sm ${result.ok ? "text-green-600" : "text-red-600"}`}>{result.message}</p>
                            )}
                        </form>
                    </div>

                    {/* Illustration */}
                    <div className="relative mx-auto hidden w-full max-w-md sm:block">
                        <div className="relative aspect-square">
                            {/* rings */}
                            <div className="absolute inset-0 rounded-full border-2 border-dashed border-orange-200 [animation:spin_40s_linear_infinite]" />
                            <div className="absolute inset-10 rounded-full border border-[rgba(40,58,134,0.15)]" />

                            {/* centre card */}
                            <div className="absolute inset-[22%] flex flex-col items-center justify-center rounded-[2rem] bg-gradient-to-br from-[#E87722] to-[#f5a35c] text-white shadow-2xl shadow-orange-300/50">
                                <FaRocket size={46} className="drop-shadow" />
                                <p className="mb-0 mt-3 text-lg font-extrabold">Launching Soon</p>
                                <p className="mb-0 text-xs text-white/80">Bhumi Manthan Finance</p>
                            </div>

                            {/* floating chips */}
                            <div className="absolute left-0 top-[12%] flex animate-bounce items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-lg [animation-duration:3s]">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-50 text-[var(--primary-color)]"><FaHome size={14} /></span>
                                <span className="text-xs font-bold text-[var(--text-color1)]">Home Loans</span>
                            </div>
                            <div className="absolute right-0 top-[30%] flex animate-bounce items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-lg [animation-delay:0.6s] [animation-duration:3.4s]">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-green-50 text-green-600"><FaPercent size={12} /></span>
                                <span className="text-xs font-bold text-[var(--text-color1)]">Best Rates</span>
                            </div>
                            <div className="absolute bottom-[10%] left-[8%] flex animate-bounce items-center gap-2 rounded-xl bg-white px-3 py-2 shadow-lg [animation-delay:1.2s] [animation-duration:3.8s]">
                                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#EEF2FB] text-[var(--text-color3)]"><FaShieldAlt size={13} /></span>
                                <span className="text-xs font-bold text-[var(--text-color1)]">Safe Escrow</span>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Services */}
            <section className="container py-14 sm:py-16">
                <div className="mx-auto mb-9 max-w-2xl text-center">
                    <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[var(--primary-color)]">What's Coming</p>
                    <h2 className="text-2xl font-extrabold tracking-tight text-[var(--text-color1)] sm:text-3xl">
                        Everything for your property finance
                    </h2>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {SERVICES.map(({ title, text, icon: Icon }) => (
                        <div
                            key={title}
                            className="group relative overflow-hidden rounded-2xl border border-gray-100 bg-white p-5 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-orange-200 hover:shadow-xl"
                        >
                            <div className="pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full bg-[rgba(232,119,34,0.07)] transition-transform duration-500 group-hover:scale-150" />

                            <div className="relative flex items-start justify-between">
                                <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[rgba(232,119,34,0.10)] text-[var(--primary-color)] transition-colors duration-300 group-hover:bg-[var(--primary-color)] group-hover:text-white">
                                    <Icon size={20} />
                                </span>
                                <span className="rounded-full bg-gray-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[var(--text-color2)]">
                                    Soon
                                </span>
                            </div>

                            <h3 className="relative mt-4 text-[17px] font-bold text-[var(--text-color1)]">{title}</h3>
                            <p className="relative mb-0 mt-1.5 text-[13.5px] leading-6 text-[var(--text-color2)]">{text}</p>
                        </div>
                    ))}
                </div>

                {/* Bottom CTA */}
                <div className="mt-12 flex flex-col items-center justify-between gap-5 rounded-2xl bg-gradient-to-r from-[#283A86] to-[#3b51b0] px-6 py-8 text-center shadow-lg sm:flex-row sm:px-10 sm:text-left">
                    <div>
                        <h3 className="mb-1 text-xl font-bold text-white">Need help with a loan right now?</h3>
                        <p className="mb-0 text-sm text-white/80">Talk to our team, we will guide you to the right option.</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap justify-center gap-3">
                        <NextLink
                            href="/user/cms/contactUs"
                            className="rounded-lg bg-[var(--primary-color)] px-5 py-2.5 text-sm font-semibold text-white no-underline transition hover:bg-[#d96818] hover:text-white"
                        >
                            Contact Us
                        </NextLink>
                        <NextLink
                            href="/"
                            className="inline-flex items-center gap-2 rounded-lg border border-white/40 px-5 py-2.5 text-sm font-semibold text-white no-underline transition hover:bg-white/10 hover:text-white"
                        >
                            <FaArrowLeft size={12} /> Back to Home
                        </NextLink>
                    </div>
                </div>
            </section>
        </div>
    );
}
