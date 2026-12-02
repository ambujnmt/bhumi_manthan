"use client";

import SearchBar from "../../../Innerpages/SearchProperties/SearchBar";

/**
 * Home page search (same filter as search page / app):
 * Buy / Rent / Commercial -> City -> Locality (+ similar) -> Search page.
 * "Popular Searches" row comes from SearchBar (same on the search page).
 */
export default function PropertySearchBar() {
  return (
    <div className="container mt-6 lg:mt-8">
      <SearchBar mode="home" />
    </div>
  );
}
