import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  dateBadge, formatEventDate, formatEventDateRange, formatEventTime, googleCalendarUrl, isEventLive, isUpcomingEvent, mapUrl, splitEvents,
} from "../components/Innerpages/Events/eventUtils";

const event = (values) => ({ event_date: "2026-11-15", start_time: "10:00:00", end_time: "18:00:00", ...values });
const at = (text) => new Date(`${text}+05:30`).getTime();
const calendarDates = (value) => new URL(googleCalendarUrl(value)).searchParams.get("dates");

describe("events", () => {
  beforeEach(() => vi.useFakeTimers({ now: at("2026-11-15T12:00:00") }));
  afterEach(() => vi.useRealTimers());

  it("dates and times", () => {
    expect(formatEventDate("2026-11-05")).toBe("05 Nov 2026");
    expect(formatEventDate("bad")).toBe("");
    expect(formatEventTime("18:30:00")).toBe("06:30 pm");
    expect(formatEventTime(null)).toBe("");
    expect(dateBadge(event())).toEqual({ days: "15", month: "Nov 2026" });
    expect(formatEventDateRange(event({ end_date: "2026-11-16" }))).toBe("15 - 16 Nov 2026");
    expect(formatEventDateRange(event({ event_date: "2026-11-30", end_date: "2026-12-02" }))).toBe("30 Nov - 02 Dec 2026");
    expect(dateBadge(null)).toEqual({ days: "--", month: "" });
  });

  it("live only between the times, in India", () => {
    expect(isEventLive(event())).toBe(true);
    expect(isEventLive(event(), at("2026-11-15T09:59:00"))).toBe(false);
    expect(isEventLive(event(), at("2026-11-16T12:00:00"))).toBe(false);
    const night = event({ start_time: "18:00", end_time: "02:00" });
    expect(isEventLive(night, at("2026-11-16T01:00:00"))).toBe(true);
    expect(isEventLive(night, at("2026-11-15T01:00:00"))).toBe(false);
    expect(isEventLive(null)).toBe(false);
  });

  it("upcoming soonest first, past latest first", () => {
    const [a, b, c, d] = ["2026-11-20", "2026-11-15", "2026-11-01", "2026-11-10"].map((event_date) => event({ event_date }));
    expect(splitEvents([a, b, c, d])).toEqual({ upcoming: [b, a], past: [d, c] });
    expect(isUpcomingEvent(event({ event_date: "2026-11-10", end_date: "2026-11-15" }))).toBe(true);
  });

  it("calendar link never ends before it starts", () => {
    expect(calendarDates(event())).toBe("20261115T100000/20261115T180000");
    expect(calendarDates(event({ start_time: "18:00:00", end_time: "02:00:00" }))).toBe("20261115T180000/20261116T020000");
    expect(calendarDates(event({ event_date: "2026-12-31", start_time: "20:00", end_time: "01:00" }))).toBe("20261231T200000/20270101T010000");
    expect(calendarDates(event({ end_time: null }))).toBe("20261115T100000/20261115T235900");
    expect(calendarDates(event({ end_date: "2026-11-17", end_time: "09:00:00" }))).toBe("20261115T100000/20261117T090000");
  });

  it("map link", () => {
    expect(mapUrl({ map_url: "https://m.test" })).toBe("https://m.test");
    expect(mapUrl({ location: "A & B", city: "Noida" })).toContain("query=A%20%26%20B%2C%20Noida");
  });
});
