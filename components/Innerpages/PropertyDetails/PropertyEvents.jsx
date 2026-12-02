import Link from "next/link";
import { FaCalendarAlt, FaClock, FaMapMarkerAlt, FaRegImage } from "react-icons/fa";
import { dateBadge, formatEventTime } from "../Events/eventUtils";

/**
 * Upcoming events on the property detail page.
 * API sends events linked to this property or to its seller / broker (all their properties).
 */
export default function PropertyEvents({ events = [] }) {
    if (!events.length) return null;

    return (
        <div id="property-events" className="mt-10 scroll-mt-28 border-t border-gray-100 pt-8">
            <h2 className="mb-1 flex items-center gap-2 text-lg font-bold text-[var(--text-color1)]">
                <FaCalendarAlt className="text-[var(--primary-color)]" />
                Upcoming Events
            </h2>
            <p className="mb-4 text-sm text-[#62748E]">Visit, meet the team and get event-only offers.</p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {events.map((event) => {
                    const badge = dateBadge(event);
                    const time = [formatEventTime(event.start_time), formatEventTime(event.end_time)].filter(Boolean).join(" - ");
                    const venue = [event.location, event.city].filter(Boolean).join(", ");

                    return (
                        <Link
                            key={event.id}
                            href={`/web/events/${event.slug || event.id}`}
                            className="group flex overflow-hidden rounded-xl border border-gray-200 bg-white no-underline shadow-sm transition hover:border-[var(--primary-color)] hover:shadow-md"
                        >
                            <div className="relative h-auto w-28 shrink-0 bg-gray-100">
                                {event.image ? (
                                    <img src={event.image} alt={event.title || "Event"} className="h-full w-full object-cover" />
                                ) : (
                                    <div className="flex h-full w-full items-center justify-center text-gray-300">
                                        <FaRegImage size={28} />
                                    </div>
                                )}
                                <span className="absolute left-1.5 top-1.5 rounded-md bg-white/95 px-1.5 py-1 text-center leading-none shadow">
                                    <span className="block text-[13px] font-bold text-[var(--primary-color)]">{badge.days}</span>
                                    <span className="block text-[9px] font-semibold uppercase text-[#62748E]">{badge.month}</span>
                                </span>
                            </div>

                            <div className="min-w-0 flex-1 p-3">
                                {event.event_type_label && (
                                    <span className="mb-1 inline-block rounded bg-[#FFECD3] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--primary-color)]">
                                        {event.event_type_label}
                                    </span>
                                )}
                                <p className="mb-1 line-clamp-2 text-sm font-semibold text-[var(--text-color1)] group-hover:text-[var(--primary-color)]">
                                    {event.title}
                                </p>
                                {time && (
                                    <p className="mb-0.5 flex items-center gap-1.5 text-xs text-[#62748E]">
                                        <FaClock className="shrink-0" /> {time}
                                    </p>
                                )}
                                {venue && (
                                    <p className="mb-0 flex items-center gap-1.5 truncate text-xs text-[#62748E]" title={venue}>
                                        <FaMapMarkerAlt className="shrink-0" /> <span className="truncate">{venue}</span>
                                    </p>
                                )}
                            </div>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
}
