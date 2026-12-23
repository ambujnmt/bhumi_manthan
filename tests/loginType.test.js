import { expect, it } from "vitest";
import { loginTitle, loginTypeFor, onOpenLoginPopup, openLoginPopup } from "../utils/loginPopup";

it("only a header link has a type", () => {
  expect(["buyer", "seller", "broker", "1", "", undefined, "admin", "toString"].map(loginTypeFor)).toEqual(["buyer", "seller", "broker", "", "", "", "", ""]);
  expect([loginTitle("seller"), loginTitle("")]).toEqual(["Seller Login", "Sign in to your account"]);
});

it("the popup gets the clicked type", () => {
  const seen = [];
  const stop = onOpenLoginPopup((type) => seen.push(type));
  expect(openLoginPopup("seller")).toBe(true);
  openLoginPopup();
  stop();
  expect(openLoginPopup("seller")).toBe(false);
  expect(seen).toEqual(["seller", ""]);
});
