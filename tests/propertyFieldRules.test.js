import { describe, expect, it } from "vitest";
import {
  TYPE_FIELD_DEFAULTS, applyFieldRules, cleanHiddenFields, getFieldRules, propertyKind, withTypeFields,
} from "../components/Admin/PropertyManagement/propertyFieldRules";

describe("property form fields", () => {
  it("kind of property", () => {
    expect(propertyKind("residential", "villa")).toBe("independent");
    expect(propertyKind("commercial", "brand-new-type")).toBe("office");
    expect(propertyKind("residential", "brand-new-type")).toBe("flat");
    expect(propertyKind("residential", "")).toBeNull();
  });

  it("every required field is on the form", () => {
    const slugs = ["apartment", "villa", "plot", "office", "shop", "warehouse", "pg"];
    for (const categorySlug of ["residential", "commercial", "rental"]) for (const subSlug of slugs) for (const listingType of ["Sale", "Rent", "Lease"]) {
      const rules = getFieldRules({ categorySlug, subSlug, listingType });
      expect(rules.listingOptions).toContain(rules.listing);
      for (const name of [...Object.keys(TYPE_FIELD_DEFAULTS), "super_area", "bedrooms", "bathrooms", "floor", "total_floors", "furnishing"]) {
        if (rules.isRequired(name)) expect(rules.isVisible(name), `${categorySlug}/${subSlug}/${listingType}: ${name}`).toBe(true);
      }
    }
  });

  it("sale, rent and nothing chosen", () => {
    const sale = getFieldRules({ categorySlug: "residential", subSlug: "apartment", listingType: "Sale" });
    expect([sale.isVisible("price_per_sqft"), sale.isVisible("security_deposit"), sale.isVisible("title")]).toEqual([true, false, true]);
    const pg = getFieldRules({ categorySlug: "rental", subSlug: "pg", listingType: "Sale" });
    expect([pg.listing, pg.labelFor("price", "Price"), pg.isRequired("pg_gender")]).toEqual(["Rent", "Monthly Rent (₹)", true]);
    expect(getFieldRules().kind).toBeNull();
  });

  it("hidden values are not sent, empty sections go", () => {
    const rules = getFieldRules({ categorySlug: "residential", subSlug: "plot", listingType: "Sale" });
    expect(cleanHiddenFields({ title: "A", bedrooms: "3", plot_area: "100" }, rules)).toEqual({ title: "A", bedrooms: "", plot_area: "100" });
    const sections = [{ title: "Rooms", fields: [{ name: "bedrooms" }] }, { title: "Media", fields: [] }, { title: "Main", fields: [{ name: "title", required: true }] }];
    expect(applyFieldRules(sections, rules, ["Media"]).map((section) => section.title)).toEqual(["Media", "Main"]);
    const twice = withTypeFields(withTypeFields([{ title: "Property Details", fields: [{ name: "ownership", type: "text" }] }]))[0].fields.map((f) => f.name);
    expect(new Set(twice).size).toBe(twice.length);
  });
});
