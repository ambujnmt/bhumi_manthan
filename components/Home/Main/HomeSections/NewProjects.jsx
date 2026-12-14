import { FiArrowRight, FiMapPin, FiNavigation } from "react-icons/fi";
import { formatDistance, imageFallback } from "../../../../utils/formatPrice";
import SectionSkeleton from "./SectionSkeleton";
import { Link } from "@heroui/react";

// ₹2.45 Cr onwards / ₹42.00 Lakh onwards
const priceText = (project) => {
    if (project.price_label) return project.price_label;

    const price = Number(project.starting_price);

    if (!price) return "";

    if (price >= 10000000) {
        return `₹${(price / 10000000).toFixed(2)} Cr onwards`;
    }

    if (price >= 100000) {
        return `₹${(price / 100000).toFixed(2)} Lakh onwards`;
    }

    return `₹${price.toLocaleString("en-IN")} onwards`;
};

// Launch status pill: same style as the listing type pill on property cards
const LAUNCH_COLORS = {
    "new launch": "bg-[#7C3AED]",
    "pre launch": "bg-[#3B82F6]",
    "under construction": "bg-[#E87722]",
    "ready to move": "bg-green-700",
};

// projects + nearby come from Body (useHomeListings)
export default function NewProjects({
    loading = false,
    projects = [],
    nearby = false,
}) {
    if (loading) {
        return (
            <SectionSkeleton
                cards={5}
                gridClass="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5"
                colClass=""
                imageHeight="h-40"
            />
        );
    }

    // Hide section until admin adds an active project
    if (projects.length === 0) {
        return null;
    }

    return (
        <section className="mt-[60px] w-full bg-gradient-to-br from-[#FFF7F0] via-white to-[#EEF4FB]">
            {/* Colour full width, content in the container */}
            <div className="container py-8 sm:py-10">
                {/* Header */}
                <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div>
                        <h2 className="mb-0 text-xl font-bold text-[var(--text-color1)] sm:text-2xl">
                            New Launch &amp; Premium Projects
                        </h2>

                        <p className="mb-0 mt-1 text-sm text-gray-500">
                            {nearby
                                ? "Newly launched projects closest to your location"
                                : "Explore newly introduced landmark developments from India's most trusted real estate builders"}
                        </p>
                    </div>

                    <Link
                        href="/web/property/searchProperties"
                        className="group/link inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-[var(--primary-color)] px-4 py-2 text-sm font-semibold text-[var(--primary-color)] transition hover:bg-[var(--primary-color)] hover:text-white"
                    >
                        Explore New Projects
                        <FiArrowRight className="text-base transition-transform group-hover/link:translate-x-0.5" />
                    </Link>
                </div>

                {/* Project Cards */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                    {projects.map((project) => {
                        const distance = formatDistance(project.distance_km);
                        const place = [project.location, project.city].filter(Boolean).join(", ");
                        const price = priceText(project);

                        return (
                            <Link
                                key={project.slug}
                                href={`/web/project/projectDetail/${project.slug}`}
                                className="group block w-full min-w-0 cursor-pointer"
                                aria-label={`View details for ${project.name}`}
                            >
                                <div className="flex h-full flex-col overflow-hidden rounded-lg border border-gray-100 bg-white shadow-sm transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-xl">
                                    {/* Project Image */}
                                    <div className="relative h-40 overflow-hidden">
                                        <img
                                            src={project.image || "/assets/img/pro-1.png"}
                                            onError={imageFallback("/assets/img/pro-1.png")}
                                            alt={project.name || "Project"}
                                            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                                        />
                                        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/0 to-black/0" />

                                        {project.launch_status && (
                                            <span className={`absolute left-[10px] top-[10px] max-w-[60%] truncate rounded-full px-2.5 py-0.5 text-xs font-semibold text-white shadow ${LAUNCH_COLORS[String(project.launch_status).toLowerCase()] || "bg-[#E87722]"}`}>
                                                {project.launch_status}
                                            </span>
                                        )}

                                        {distance && (
                                            <span className="absolute bottom-2 left-2 inline-flex items-center gap-1 rounded-md bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white">
                                                <FiNavigation size={10} />
                                                {distance}
                                            </span>
                                        )}
                                    </div>

                                    <div className="flex flex-1 flex-col px-3 pb-2.5 pt-2">
                                        {/* Builder Name */}
                                        {project.builder_name && (
                                            <p className="mb-0.5 line-clamp-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--text-color2)]">
                                                {project.builder_name}
                                            </p>
                                        )}

                                        {/* Project Name */}
                                        <h3 className="mb-0 line-clamp-1 text-[17px] font-bold text-[var(--text-color1)] transition-colors group-hover:text-[var(--primary-color)]">
                                            {project.name}
                                        </h3>

                                        {/* Location */}
                                        {place && (
                                            <p className="mb-0 mt-0.5 flex items-center gap-1 text-[12px] text-[var(--text-color2)]">
                                                <FiMapPin className="shrink-0" size={12} />
                                                <span className="line-clamp-1">{place}</span>
                                            </p>
                                        )}

                                        {/* Configuration */}
                                        {project.configuration && (
                                            <p className="mb-0 mt-1.5 line-clamp-1 w-fit max-w-full rounded-md bg-[#EEF4FB] px-2 py-0.5 text-[11px] font-medium text-[var(--secondary-color)]">
                                                {project.configuration}
                                            </p>
                                        )}

                                        <div className="mt-auto" />

                                        {/* Starting Price */}
                                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-dashed border-gray-200 pt-2">
                                            <p className="mb-0 line-clamp-1 text-[14px] font-bold text-[var(--primary-color)]">
                                                {price || "Price on request"}
                                            </p>
                                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E87722]/10 text-[var(--primary-color)] transition group-hover:bg-[var(--primary-color)] group-hover:text-white">
                                                <FiArrowRight size={14} />
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </Link>
                        );
                    })}
                </div>
            </div>
        </section>
    );
}
