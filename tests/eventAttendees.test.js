import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import EventRegistrationForm from "../components/Innerpages/Events/EventRegistrationForm";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

it("attendees: - / + and typing stay between 1 and 20", async () => {
  const box = document.body.appendChild(document.createElement("div"));
  const root = createRoot(box);
  await act(async () => root.render(React.createElement(EventRegistrationForm, { fixedEvent: { id: 1, slug: "expo" } })));

  const input = box.querySelector("#er_attendees");
  const minus = box.querySelector('[aria-label="Decrease attendees"]');
  const plus = box.querySelector('[aria-label="Increase attendees"]');
  const click = (button) => act(async () => button.click());
  const type = (value) =>
    act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, value);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });

  expect([input.value, minus.disabled]).toEqual(["1", true]);
  await click(plus);
  await click(plus);
  expect(input.value).toBe("3");
  await click(minus);
  expect(input.value).toBe("2");

  await type("99");
  expect([input.value, plus.disabled]).toEqual(["20", true]);
  await type("");
  expect(input.value).toBe("");
  await act(async () => input.dispatchEvent(new FocusEvent("focusout", { bubbles: true })));
  expect(input.value).toBe("1");

  await act(async () => root.unmount());
});
