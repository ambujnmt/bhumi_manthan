import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it, vi } from "vitest";

const router = { isReady: false, query: {}, push: vi.fn() };
vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("@heroui/react", () => ({ Link: ({ children }) => children, Spinner: () => null }));

// The router is not ready on the first render of a refreshed page
it("resend OTP page opens after a refresh", async () => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { default: ResendOtp } = await import("../components/Forms/ResendOtp");
  const box = document.createElement("div");
  const root = createRoot(box);

  await act(async () => root.render(createElement(ResendOtp)));
  Object.assign(router, { isReady: true, query: { email: "a@example.test" } });
  await act(async () => root.render(createElement(ResendOtp, { again: true })));

  expect(box.textContent).toContain("RESEND OTP");
});
