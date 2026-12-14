import NextLink from "next/link";
import React, { useEffect, useState } from 'react'
import { FaArrowRight, FaChevronLeft, FaChevronRight } from "react-icons/fa";
import { Swiper, SwiperSlide } from "swiper/react";
import { Navigation, Pagination } from "swiper/modules";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import { getBlogs } from "../../../../utils/fetchApi";

// Home slider: latest 20 blogs; "View All News Blogs" opens the full list
const MAX_ON_HOME = 20;

// Jan 12, 2025
const formatDate = (value) =>
    value
        ? new Date(value).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : "";

export default function Blogs() {
    const [blogs, setBlogs] = useState([]);

    useEffect(() => {
        const fetchBlogs = async () => {
            try {
                const res = await getBlogs(MAX_ON_HOME);

                if (res?.status && Array.isArray(res?.data?.blogs)) {
                    setBlogs(res.data.blogs);
                }
            } catch (error) {
                console.error("Failed to fetch blogs:", error);
            }
        };

        fetchBlogs();
    }, []);

    // Hide section until admin publishes a blog
    if (blogs.length === 0) {
        return null;
    }

    return (
        <section className="container mt-[60px]">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 mb-6">
                <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-gray-900">
                        Real Estate News & Insights
                    </h2>
                    <p className="text-sm text-gray-500 mt-1">
                        Stay ahead with smart property trends, regulatory updates and investment advice
                    </p>
                </div>
                <NextLink href="/web/blog" className="shrink-0 no-underline">
                    <h6 className="text-[var(--text-color3)] text-[15px] font-semibold flex items-center hover:text-[var(--primary-color)] whitespace-nowrap">
                        View All News Blogs &nbsp; <FaArrowRight />
                    </h6>
                </NextLink>
            </div>


            <div className="relative mt-[30px]">
                <Swiper
                    modules={[Navigation, Pagination]}
                    spaceBetween={16}
                    slidesPerView={1}
                    navigation={{ prevEl: ".blogs-prev", nextEl: ".blogs-next" }}
                    pagination={{ clickable: true, dynamicBullets: true }}
                    breakpoints={{ 640: { slidesPerView: 2 }, 1024: { slidesPerView: 3 } }}
                    className="home-blogs-swiper !px-1 !pb-12 !pt-1"
                >
                    {blogs.map((blog) => (
                        <SwiperSlide key={blog.id} className="!h-auto">
                            <div className="h-full w-full bg-white rounded-2xl shadow-md overflow-hidden border border-gray-100">
                                {/* Image */}
                                <NextLink href={`/web/blog/${blog.slug}`}>
                                    <img
                                        src={blog.image || "/assets/img/blog-img1.png"}
                                        alt={blog.title}
                                        className="w-full h-44 object-cover"
                                    />
                                </NextLink>

                                {/* Content */}
                                <div className="p-4">
                                    <div className="flex items-center justify-between text-[11px] text-[var(--text-color2)]">
                                        <span>{formatDate(blog.published_at)}</span>
                                        {blog.read_time && <span>{blog.read_time} min read</span>}
                                    </div>

                                    <h2 className="text-[18px] font-bold text-[var(--text-color1)] mt-2 leading-snug line-clamp-1">
                                        {blog.title}
                                    </h2>

                                    <NextLink
                                        href={`/web/blog/${blog.slug}`}
                                        className="flex items-center gap-1.5 text-[var(--primary-color)] text-[13px] font-semibold mt-3 no-underline hover:no-underline hover:gap-2.5 transition-all"
                                    >
                                        Read More <FaArrowRight size={12} />
                                    </NextLink>
                                </div>
                            </div>
                        </SwiperSlide>
                    ))}
                </Swiper>

                {blogs.length > 3 && (
                    <>
                        <button
                            type="button"
                            className="blogs-prev absolute left-[-15px] top-[40%] z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-gray-800 shadow-md hover:bg-[var(--primary-color)] hover:text-white"
                            aria-label="Previous blogs"
                        >
                            <FaChevronLeft />
                        </button>
                        <button
                            type="button"
                            className="blogs-next absolute right-[-15px] top-[40%] z-10 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white text-gray-800 shadow-md hover:bg-[var(--primary-color)] hover:text-white"
                            aria-label="Next blogs"
                        >
                            <FaChevronRight />
                        </button>
                    </>
                )}
            </div>

            <style jsx global>{`
                .home-blogs-swiper .swiper-pagination-bullet-active {
                    background: var(--primary-color);
                }
                .home-blogs-swiper .swiper-pagination {
                    bottom: 5px;
                }
            `}</style>
        </section>
    )
}
