import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, it } from "vitest";
import EventCard from "../components/Innerpages/Events/EventCard";

it("only a past event card says Completed", () => {
  const card = (event_status) => renderToString(createElement(EventCard, { event: { id: 1, slug: "a", title: "A", event_date: "2026-11-15", event_status } }));

  expect(card("past")).toContain("Completed");
  expect(card("upcoming")).not.toContain("Completed");
  expect(card("live")).not.toContain("Completed");
});
