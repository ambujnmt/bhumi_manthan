/**
 * Broker / seller / staff unique ID (BRK1001 / SEL1001 / STF1001) from the API (user.member_id).
 * Nothing is shown for users without one (customer, super admin).
 */
export default function MemberIdBadge({ memberId, label = "", className = "" }) {
    if (!memberId) return null;

    return (
        <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-orange-200 bg-orange-50 px-1.5 py-0.5 text-[11px] font-bold tracking-wide text-[#E87722] ${className}`}
        >
            {label && <span className="font-medium text-[#62748E]">{label}</span>}
            {memberId}
        </span>
    );
}
