import { expect, it } from "vitest";
import { mergeFooter } from "../utils/footerDefaults";

it("a saved footer opens the new Contact Us address, other links stay", () => {
  const old = { title: "Contact Us", href: "/user/cms/contactUs" };
  const faqs = { title: "FAQs", href: "/user/cms/faqs" };
  const footer = mergeFooter({ columns: [{ title: "Quick Links", links: [old, faqs] }, { title: "Empty" }], bottom_links: [old, faqs] });

  expect(footer.columns[0].links.slice(0, 2).map((link) => link.href)).toEqual(["/web/contactUs", "/user/cms/faqs"]);
  expect(footer.bottom_links.map((link) => link.href)).toEqual(["/web/contactUs", "/user/cms/faqs"]);
});
