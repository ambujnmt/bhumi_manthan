import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, expect, it, vi } from "vitest";

const fetchFAQs = vi.fn();
vi.mock("../utils/fetchApi", () => ({ fetchFAQs: () => fetchFAQs() }));
vi.mock("../utils/adminFetchApi", () => ({ saveFaqs: vi.fn() }));
vi.mock("../components/RichTextEditor/RichTextEditor", () => ({ default: () => null }));
vi.mock("@heroui/react", () => ({ Spinner: () => null }));

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
});

const open = async (response) => {
  fetchFAQs.mockResolvedValue(response);
  const { default: FaqSettings } = await import("../components/Admin/Settings/FaqSettings");
  const box = document.createElement("div");
  await act(async () => createRoot(box).render(createElement(FaqSettings)));

  return { questions: [...box.querySelectorAll("input[maxlength]")].map((input) => input.value), save: box.querySelector("[type=submit]"), box };
};

it("no FAQs yet: one empty FAQ is open", async () => {
  const { questions, save } = await open({ status: true, data: [] });
  expect(questions).toEqual([""]);
  expect(save.disabled).toBe(false);
});

it("saved FAQs are shown as they are", async () => {
  const { questions } = await open({ status: true, data: [{ question: "A", answer: "a", status: 1 }, { question: "B", answer: "b", status: 0 }] });
  expect(questions).toEqual(["A", "B"]);
});

it("FAQs not loaded: cannot save over the ones on the website", async () => {
  const { questions, save, box } = await open({ status: false });
  expect(questions).toEqual([]);
  expect(save.disabled).toBe(true);
  expect(box.textContent).toContain("could not be loaded");
});
