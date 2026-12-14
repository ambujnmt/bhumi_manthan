'use client'

import React, { useEffect, useState } from "react";
import NextLink from "next/link";
import { FaChevronRight, FaHome } from "react-icons/fa";
import Header from "../Header";
import Footer from "../Footer";
import SideAds from "../../../Common/Ads/SideAds";

/**
 * Privacy Policy / Terms & Conditions page (title + content from Admin -> Settings).
 * fetchPage = fetchPrivacyPolicies / fetchTerms; fallbackTitle shown while loading / if none.
 */
export default function CmsPage({ fetchPage, fallbackTitle }) {
  const [page, setPage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    fetchPage()
      .then((res) => alive && res?.status && setPage(res.data))
      .catch((error) => console.error(`Error fetching ${fallbackTitle}:`, error))
      .finally(() => alive && setLoading(false));

    return () => {
      alive = false;
    };
  }, [fetchPage, fallbackTitle]);

  const title = page?.title || fallbackTitle;

  return (
    <div className="mx-auto">
      <Header />

      {/* Left / right ads beside the main section (Admin -> Ads) */}
      <SideAds sticky={false} railClass="lg:mt-6">
        <section className="w-full pb-12 pt-5 md:pb-16 md:pt-6">
          <div className="container">
            {/* Breadcrumb */}
            <nav className="mb-4 flex items-center gap-2 text-[13px] text-[var(--text-color2)]" aria-label="Breadcrumb">
              <NextLink href="/" className="flex items-center gap-1.5 text-[var(--text-color2)] no-underline hover:text-[var(--primary-color)]">
                <FaHome size={12} /> Home
              </NextLink>
              <FaChevronRight size={9} className="text-gray-400" />
              <span className="font-semibold text-[var(--text-color1)]">{title}</span>
            </nav>

            <div className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
              {/* Title */}
              <div className="border-b border-gray-100 px-5 py-5 md:px-8 md:py-6">
                <div className="mb-3 h-1 w-12 rounded-full bg-[var(--primary-color)]" />
                <h1 className="mb-0 text-2xl font-extrabold tracking-tight text-[var(--text-color1)] md:text-[30px]">
                  {title}
                </h1>
              </div>

              {/* Content (HTML from the admin editor) */}
              <div className="px-5 py-6 md:px-8 md:py-8">
                {loading ? (
                  <div className="animate-pulse space-y-3">
                    {[100, 92, 96, 80, 0, 70, 95, 88, 60].map((width, index) =>
                      width ? (
                        <div key={index} className="h-3.5 rounded bg-gray-100" style={{ width: `${width}%` }} />
                      ) : (
                        <div key={index} className="h-3" />
                      )
                    )}
                  </div>
                ) : page?.content ? (
                  <div className="cms-content prose max-w-none" dangerouslySetInnerHTML={{ __html: page.content }} />
                ) : (
                  <p className="mb-0 py-8 text-center text-[var(--text-color2)]">This page will be updated soon.</p>
                )}
              </div>
            </div>
          </div>
        </section>
      </SideAds>

      <Footer />

      {/* Editor content in the site style */}
      <style jsx global>{`
        .cms-content {
          color: var(--text-color1);
          font-size: 15.5px;
          line-height: 1.85;
          overflow-wrap: anywhere;
        }
        .cms-content > :first-child {
          margin-top: 0;
        }
        .cms-content p {
          margin: 0 0 1rem;
          color: #3f4a5e;
        }
        .cms-content h1,
        .cms-content h2,
        .cms-content h3,
        .cms-content h4 {
          color: var(--text-color1);
          font-weight: 800;
          line-height: 1.35;
          margin: 1.75rem 0 0.75rem;
        }
        .cms-content h1 { font-size: 1.6rem; }
        .cms-content h2 {
          font-size: 1.35rem;
          padding-left: 0.75rem;
          border-left: 4px solid var(--primary-color);
        }
        .cms-content h3 { font-size: 1.15rem; }
        .cms-content strong { color: var(--text-color1); }
        .cms-content a {
          color: var(--primary-color);
          text-decoration: none;
          font-weight: 600;
        }
        .cms-content a:hover { text-decoration: underline; }
        .cms-content ul,
        .cms-content ol {
          margin: 0 0 1rem;
          padding-left: 1.4rem;
        }
        .cms-content li { margin: 0.35rem 0; color: #3f4a5e; }
        .cms-content ul li::marker,
        .cms-content ol li::marker { color: var(--primary-color); }
        .cms-content blockquote {
          margin: 1.25rem 0;
          padding: 0.75rem 1rem;
          border-left: 4px solid var(--primary-color);
          background: rgba(232, 119, 34, 0.06);
          border-radius: 0.5rem;
          font-style: normal;
        }
        .cms-content img { border-radius: 0.75rem; max-width: 100%; height: auto; }
        .cms-content table { width: 100%; display: block; overflow-x: auto; }
      `}</style>
    </div>
  );
}
