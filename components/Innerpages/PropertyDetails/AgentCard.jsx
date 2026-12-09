import { useState } from "react";
import { FaCheckCircle, FaPhoneAlt, FaUserTie } from "react-icons/fa";
import { BsChatDotsFill } from "react-icons/bs";
import GetNumberModal from "../../Common/GetNumberModal";

// "9876543210" -> "98••••••10" (until the buyer sends a Get Number enquiry)
const maskPhone = (phone) => {
    const value = String(phone || "").trim();

    return value.length > 4 ? `${value.slice(0, 2)}${"•".repeat(value.length - 4)}${value.slice(-2)}` : value;
};

const CREATOR_ROLES = {
    super_admin: "Admin",
    staff: "Staff",
    seller: "Seller",
    broker: "Broker",
};

// Seller / broker of the property, and the user who listed it. Image and phone are optional on a listing.
export default function AgentCard({ property, onChat }) {
    const [imageFailed, setImageFailed] = useState(false);

    // Get Number: phone shown only after the buyer sends an enquiry (lead + OTP),
    // for this page view only - a page refresh hides it again. The detail API sends
    // agent_phone + creator.phone masked; the real number comes from the lead response.
    const [unlocked, setUnlocked] = useState(null); // { phone, contactOf: "agent" | "creator" }
    const [getNumberOpen, setGetNumberOpen] = useState(false);

    const creator = property.creator;
    const creatorRole = CREATOR_ROLES[creator?.role];
    const hasAgent = Boolean(property.agent_name);
    const name = property.agent_name || creator?.name;

    // One number (same rule as the lead API): the agent's when it has one,
    // else the number of the user who listed it
    const agentHasPhone = hasAgent && Boolean(property.agent_phone);
    const contactOf = unlocked?.contactOf || (agentHasPhone ? "agent" : "creator");
    const maskedPhone = contactOf === "agent" ? property.agent_phone : creator?.phone;
    const realPhone = unlocked?.phone || null;

    // Agent listing: the agent's number on top; a listed-by number goes on the "Listed by" row
    const mainMasked = !hasAgent || contactOf === "agent" ? maskedPhone : null;
    const mainReal = mainMasked ? realPhone : null;
    const listedByMasked = hasAgent && contactOf === "creator" ? maskedPhone : null;
    const creatorReal = listedByMasked ? realPhone : null;
    const callPhone = realPhone;
    const canGetNumber = Boolean(maskedPhone);

    const phoneLink = (masked, real, className) => {
        if (!masked) return null;

        return unlocked ? (
            real ? (
                <a href={`tel:${real}`} className={`${className} no-underline hover:text-[var(--primary-color)]`}>
                    {real}
                </a>
            ) : null
        ) : (
            <button
                type="button"
                onClick={() => setGetNumberOpen(true)}
                title="Get the number"
                className={`${className} font-mono tracking-wide hover:text-[var(--primary-color)]`}
            >
                {maskPhone(masked)}
            </button>
        );
    };

    const creatorBadges = creator && (
        <>
            {creatorRole && (
                <span className="rounded-full bg-[#FFECD3] px-2 py-0.5 text-[11px] font-semibold text-[var(--primary-color)]">
                    {creatorRole}
                </span>
            )}
            {creator.is_verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-600">
                    <FaCheckCircle size={10} aria-hidden="true" /> Verified
                </span>
            )}
        </>
    );
    const details = [property.agent_type, property.agent_experience && `${property.agent_experience} experience`]
        .filter(Boolean)
        .join(" · ");

    return (
        <div className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="flex min-w-0 items-center gap-4">
                {property.agent_image && !imageFailed ? (
                    <img
                        src={property.agent_image}
                        alt={name}
                        onError={() => setImageFailed(true)}
                        className="h-16 w-16 shrink-0 rounded-full object-cover"
                    />
                ) : (
                    <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-[#FFECD3] text-[var(--primary-color)]" aria-hidden="true">
                        <FaUserTie size={28} />
                    </span>
                )}

                <div className="min-w-0">
                    {name && (
                        <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-bold text-[var(--secondary-color)]">
                            <span className="break-words">{name}</span>
                            {!hasAgent && creatorBadges}
                            {hasAgent && property.agent_verified && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-600">
                                    <FaCheckCircle size={10} aria-hidden="true" /> Verified
                                </span>
                            )}
                        </div>
                    )}
                    {details && <p className="mb-1 text-[13px] text-[#62748E]">{details}</p>}
                    {phoneLink(mainMasked, mainReal, "text-sm font-semibold text-[var(--secondary-color)]")}
                    {hasAgent && creator && (
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-gray-100 pt-2 text-[13px] text-[#62748E]">
                            <span>Listed by</span>
                            <span className="break-words font-semibold text-[var(--secondary-color)]">{creator.name}</span>
                            {creatorBadges}
                            {phoneLink(listedByMasked, creatorReal, "text-[13px] font-semibold text-[var(--secondary-color)]")}
                        </div>
                    )}
                </div>
            </div>

            <div className="flex shrink-0 gap-2">
                <button
                    type="button"
                    onClick={onChat}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--primary-color)] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--secondary-color)] sm:flex-none"
                >
                    <BsChatDotsFill size={14} aria-hidden="true" /> Chat
                </button>
                {canGetNumber && (
                    unlocked ? (
                        callPhone && <a
                            href={`tel:${callPhone}`}
                            className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[var(--primary-color)] px-4 py-2.5 text-sm font-semibold sm:px-5 text-[var(--primary-color)] no-underline transition-colors hover:bg-[var(--primary-color)] hover:text-white sm:flex-none"
                        >
                            <FaPhoneAlt size={12} aria-hidden="true" /> Call
                        </a>
                    ) : (
                        <button
                            type="button"
                            onClick={() => setGetNumberOpen(true)}
                            className="inline-flex flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-[var(--primary-color)] px-4 py-2.5 text-sm font-semibold sm:px-5 text-[var(--primary-color)] transition-colors hover:bg-[var(--primary-color)] hover:text-white sm:flex-none"
                        >
                            <FaPhoneAlt size={12} aria-hidden="true" /> Get Number
                        </button>
                    )
                )}
            </div>

            {/* Get Number enquiry (lead to the seller / broker who listed it) */}
            <GetNumberModal
                open={getNumberOpen}
                propertyId={property.id}
                agentId={creator?.id}
                agentName={name}
                defaultMessage={property.title ? `I am interested in "${property.title}". Please share the details.` : ""}
                onClose={() => setGetNumberOpen(false)}
                onUnlocked={(phones) => setUnlocked(phones)}
            />
        </div>
    );
}
