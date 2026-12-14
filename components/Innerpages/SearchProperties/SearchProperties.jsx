"use client";
import { Link } from '@heroui/react'
import React from 'react'
import SearchBar from './SearchBar';
import SearchPropertiesLeftCol from './SearchPropertiesLeftCol';
import SearchPropertiesRightCol from './SearchPropertiesRightCol';
import useSearchFilters, { resolveTab, useSearchOptions } from '../../../utils/useSearchFilters';
import HeroCarousel from '../../Home/Main/HomeSections/HeroCarousel'
import SideAds from "../../Common/Ads/SideAds";
/**
 * Property search page
 * Search bar: tab -> city -> localities (+ similar)
 * Sidebar: budget / type / BHK / furnishing -> "Show N Properties"
 * All filters are in the URL (see utils/useSearchFilters.js)
 */
export default function SearchProperties() {
    const { filters } = useSearchFilters();
    // Heading from selected category group (Residential Properties ...)
    const tab = resolveTab(useSearchOptions(), filters.type);
    const heading = tab ? `${tab.label} Properties` : "Properties";

    return (
        <>
            <section>
                <div>
                    <HeroCarousel/>
                </div>
              <div className="bg-[#eaeff5] pt-3 pb-5 lg:pt-6 lg:pb-10">
                <div className="container">
                    <div className="grid grid-cols-12 gap-4">
                        <div className="col-span-12">
                            <div className="flex mb-4">
                                <Link href="/" className="text-[14px] text-[var(--text-color2)]">Home </Link>
                                <p className="text-[14px] text-[var(--text-color2)] mb-0">&nbsp; / &nbsp;{heading}</p>
                            </div>
                            <h2 className="text-[28px] font-bold text-[var(--text-color1)]">
                                {heading} in {filters.city || "India"}
                            </h2>
                            <p className="text-[16px] text-[var(--text-color2)] mb-3 lg:mb-4">
                                Discover verified homes from trusted owners, builders and agents.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Search bar */}
                <div className="container">
                    <SearchBar />
                </div>
              </div>

                {/* Filters + results. Ads (Admin -> Ads, "Search Properties") sit left / right of it */}
                <SideAds page="search_properties" sticky={false} railClass="lg:mt-11">
                <div className="min-h-screen lg:mt-5">
                  <div className="container py-4 lg:py-6">
                    <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
                      {/* Sidebar Filters */}
                      <SearchPropertiesLeftCol />

                      {/* Results */}
                      <SearchPropertiesRightCol />
                    </div>
                  </div>
                </div>
                </SideAds>
            </section>
        </>
    )
}
