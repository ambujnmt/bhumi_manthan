import { beforeEach, describe, expect, it, vi } from "vitest";
import { formatDistance, formatPropertyPrice, imageFallback } from "../utils/formatPrice";
import { projectsHref } from "../utils/projectFilters";
import { buildBlogSeo, buildPropertySeo, slugify } from "../utils/seo";
import { pageSeoFor } from "../utils/pageSeo";
import { featureRows, toFeatureKey, toFeatureMap } from "../utils/planFeatures";
import { adminHomePath, hasAdminAccess, hasPermission, isSeoOnly, toRolePath } from "../utils/adminPermissions";
import { loginUrl, onOpenLoginPopup, openLogin, openLoginPopup } from "../utils/loginPopup";
import { MAX_IMAGE_KB, pickImageFile } from "../utils/imageLimit";
import { useStoreToast } from "../store/toast";
import {
  EMPTY_FILTERS, budgetLabel, countActiveFilters, filtersFromQuery, filtersToQuery, findTab, resolveTab,
} from "../utils/useSearchFilters";
import {
  clearPostLoginRedirect, isBookingAfterLogin, postLoginRedirect, rememberBookingAfterLogin, rememberPostLoginRedirect,
} from "../utils/postLoginRedirect";

beforeEach(() => sessionStorage.clear());

describe("price and distance", () => {
  it.each([
    [12500000, "₹1.25 Cr"], ["7860000.00", "₹78.60 Lakh"], [45000, "₹45,000"], [10000000, "₹1.00 Cr"],
    [9999999, "₹1.00 Cr"], [9999000, "₹99.99 Lakh"],
    [0, "Price on Request"], [null, "Price on Request"], ["abc", "Price on Request"], [-5, "Price on Request"],
  ])("price %s -> %s", (price, text) => expect(formatPropertyPrice(price)).toBe(text));

  it.each([
    [0.4, "400 m away"], [0, "50 m away"], [0.9999, "1.0 km away"], [1.25, "1.3 km away"], [9.97, "10 km away"],
    [12.3, "12 km away"], ["", ""], [null, ""], [undefined, ""], ["x", ""],
  ])("distance %s -> %s", (km, text) => expect(formatDistance(km)).toBe(text));

  it.each([[500000, "₹5 L"], [15000000, "₹1.5 Cr"], [9999999, "₹1 Cr"], [20000, "₹20,000"], ["", ""]])(
    "budget %s -> %s", (value, text) => expect(budgetLabel(null, "buy", value)).toBe(text)
  );

  it("fallback image is set only once", () => {
    const img = document.createElement("img");
    imageFallback("/a.png")({ currentTarget: img });
    imageFallback("/b.png")({ currentTarget: img });
    expect(img.src).toBe("http://localhost:3000/a.png");
  });
});

describe("search filters", () => {
  it("survive the URL", () => {
    const filters = { ...EMPTY_FILTERS, type: "residential", city: "Noida", localities: ["Sector 54, Golf Course Road", "A"],
      bedrooms: ["2", "4+"], budget_min: "500000", sort: "price_low" };
    const query = new URLSearchParams();
    Object.entries(filtersToQuery(filters)).forEach(([key, value]) => [].concat(value).forEach((item) => query.append(key, item)));
    const back = {};
    for (const key of new Set(query.keys())) back[key] = query.getAll(key).length > 1 ? query.getAll(key) : query.get(key);

    expect(filtersFromQuery(back)).toEqual(filters);
  });

  it("default values stay out of the URL and are not shared", () => {
    expect(filtersToQuery(EMPTY_FILTERS)).toEqual({});
    filtersFromQuery({}).bedrooms.push("2");
    expect(EMPTY_FILTERS.bedrooms).toEqual([]);
    expect(filtersFromQuery({ q: ["a", "b"] }).q).toBe("");
  });

  it("counts and tabs", () => {
    expect(countActiveFilters({ ...EMPTY_FILTERS, budget_min: "1", bedrooms: ["1", "2"] })).toBe(3);
    const options = { tabs: [{ key: "residential", aliases: ["buy"] }, { key: "rental" }] };
    expect(findTab(options, "buy").key).toBe("residential");
    expect(findTab(options, "x")).toBeNull();
    expect(resolveTab(options, "x").key).toBe("residential");
    expect(resolveTab(null, "x")).toBeNull();
  });

  it("project links", () => {
    expect(projectsHref()).toBe("/web/project");
    expect(projectsHref({ builder: "A & B", city: "" })).toBe("/web/project?builder=A+%26+B");
  });
});

describe("seo", () => {
  it("own meta first, else built from the content", () => {
    expect(buildPropertySeo({ title: "Villa", location: "Sector 1", city: "Noida", description: "<p>A &amp; B&nbsp;<b>x</b></p>" })).toEqual({
      title: "Villa in Sector 1, Noida | Bhumi Manthan", description: "A & B x", keywords: "",
    });
    expect(buildPropertySeo({ title: "V", meta_title: " M " }).title).toBe("M");
    expect(buildPropertySeo(null).title).toBe("Bhumi Manthan");
    expect(buildBlogSeo({ title: "B", content: "word ".repeat(100) }).description.length).toBeLessThanOrEqual(160);
  });

  it("slug and page match", () => {
    expect(slugify("  3 BHK, Noida! ")).toBe("3-bhk-noida");
    const pages = { events: { path: "/web/events" } };
    expect(pageSeoFor(pages, "/web/events")).toBe(pages.events);
    expect(pageSeoFor(pages, "/web/events/x")).toBeNull();
    expect(pageSeoFor(null, "/")).toBeNull();
  });
});

it("plan features", () => {
  expect(toFeatureKey(" Site-Visit Support! ")).toBe("site_visit_support");
  expect(toFeatureMap(["Google Ads", null])).toEqual({ google_ads: true });
  expect(featureRows({ b: true, my_extra: 1, note: true }, { a: "A", b: "B" }, ["note"])).toEqual([
    { key: "a", label: "A", enabled: false }, { key: "b", label: "B", enabled: true }, { key: "my_extra", label: "My Extra", enabled: true },
  ]);
});

describe("admin permissions", () => {
  const seller = { id: 7, role: "seller", admin_role_id: 1, permissions: ["blogs.view"] };

  it("who gets in", () => {
    expect(hasAdminAccess(null)).toBe(false);
    expect(hasAdminAccess({ role: "customer", admin_role_id: 1 })).toBe(false);
    expect(hasAdminAccess({ role: "seller" })).toBe(false);
    expect(hasPermission({ role: "super_admin" }, "x")).toBe(true);
    expect(hasPermission(seller, "users.view|blogs.view")).toBe(true);
    expect(hasPermission(seller, "blogs.vie")).toBe(false);
    expect(isSeoOnly({ role: "staff", permissions: ["seo.view"] })).toBe(true);
    expect(isSeoOnly({ role: "staff", permissions: [] })).toBe(false);
  });

  it("panel paths by role", () => {
    expect(adminHomePath(seller)).toBe("/seller/blog/blogList");
    expect(adminHomePath({ ...seller, permissions: [] })).toBe("/seller/profile/7");
    expect(toRolePath(seller, "/administrator")).toBe("/administrator");
    expect(toRolePath(seller, "/admin?x=1")).toBe("/seller?x=1");
  });
});

describe("login popup", () => {
  it("only goes to pages of this site after login", () => {
    expect(loginUrl("/admin/leads?a=1")).toBe("/?login=1&next=%2Fadmin%2Fleads%3Fa%3D1");
    for (const bad of ["//evil.test", "/\\evil.test", "/\t/evil.test", "https://evil.test", "javascript:alert(1)", null, "/", ""]) {
      expect(loginUrl(bad), String(bad)).toBe("/?login=1");
    }
  });

  it("opens the popup, or the URL when it is not ready", () => {
    const router = { push: vi.fn() };
    expect(openLogin(router, "/x")).toBe(false);
    expect(router.push).toHaveBeenCalledWith("/?login=1&next=%2Fx");

    const open = vi.fn();
    const off = onOpenLoginPopup(open);
    expect(openLoginPopup()).toBe(true);
    off();
    expect(openLoginPopup()).toBe(false);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("remembers the page and the booking", () => {
    rememberPostLoginRedirect("/a");
    rememberBookingAfterLogin(5);
    expect(postLoginRedirect()).toBe("/a");
    expect(isBookingAfterLogin("5")).toBe(true);
    clearPostLoginRedirect();
    expect(postLoginRedirect()).toBeNull();
    expect(isBookingAfterLogin(5)).toBe(false);
  });
});

it("image over the limit is refused", () => {
  const event = (size) => ({ target: { files: [{ name: "a.jpg", size }], value: "a.jpg" } });
  const big = event(MAX_IMAGE_KB * 1024 + 1);
  expect(pickImageFile(big)).toBeNull();
  expect(big.target.value).toBe("");
  expect(useStoreToast.getState().toastDetails.severity).toBe("error");
  expect(pickImageFile(event(MAX_IMAGE_KB * 1024))).not.toBeNull();
  expect(pickImageFile({ target: { files: [] } })).toBeNull();
});
