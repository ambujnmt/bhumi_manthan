import { beforeEach, describe, expect, it, vi } from "vitest";

const reply = (body, ok = true, status = 200) => ({ ok, status, json: async () => { if (body === undefined) throw new SyntaxError("html"); return body; } });

beforeEach(() => {
  vi.resetModules();
  sessionStorage.clear();
});

describe("ads", () => {
  it("one request for all placements, then from the cache", async () => {
    const fetch = vi.fn(async () => reply({ status: true, data: { ads: { a: { id: 1 } } } }));
    vi.stubGlobal("fetch", fetch);
    const { fetchAd } = await import("../utils/ads");

    expect(await Promise.all([fetchAd("a"), fetchAd("b"), fetchAd("a")])).toEqual([{ id: 1 }, null, { id: 1 }]);
    await fetchAd("a");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("API down: no ads, no crash", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("down"); }));
    const { fetchAd, loadAdsOnServer } = await import("../utils/ads");
    expect(await fetchAd("a")).toBeNull();
    expect(await loadAdsOnServer(["a"])).toBeNull();
  });
});

describe("admin property cache", () => {
  it("keeps properties and forgets them on logout", async () => {
    const { clearCachedProperties, getCachedProperty, saveCachedProperties } = await import("../utils/adminPropertyCache");
    saveCachedProperties([{ id: 1, title: "A" }, null]);
    expect(getCachedProperty("1").title).toBe("A");

    clearCachedProperties();
    expect(getCachedProperty("1")).toBeNull();
    expect(sessionStorage.length).toBe(0);
  });

  it("broken storage is ignored", async () => {
    sessionStorage.setItem("admin_properties", "{broken");
    const { getCachedProperty } = await import("../utils/adminPropertyCache");
    expect(getCachedProperty(1)).toBeNull();
  });
});

describe("events page list", () => {
  const load = async (past) => {
    vi.stubGlobal("fetch", vi.fn(async (url) => (url.includes("status=past") ? past() : reply({ data: { events: [{ id: 1 }, { id: 2 }] } }))));
    const { getEventsWithPast } = await import("../utils/fetchApi");
    return (await getEventsWithPast()).map((event) => event.id);
  };

  it("has completed events too, each event once", async () => {
    expect(await load(() => reply({ data: { events: [{ id: 2 }, { id: 3 }] } }))).toEqual([1, 2, 3]);
  });

  it("asks both lists for the visitor's location", async () => {
    const fetch = vi.fn(async () => reply({ data: { events: [] } }));
    vi.stubGlobal("fetch", fetch);
    const { getEventsWithPast } = await import("../utils/fetchApi");
    await getEventsWithPast(500, { latitude: 28.6, longitude: 77.3 });
    const urls = fetch.mock.calls.map(([url]) => url);
    expect(urls.filter((url) => url.includes("latitude=28.6"))).toHaveLength(2);
    expect(urls.filter((url) => url.includes("status=past"))).toHaveLength(1);
  });

  it("still shows the others when completed events fail", async () => {
    expect(await load(() => reply({ message: "x" }, false, 500))).toEqual([1, 2]);
  });
});

describe("API helpers never throw on a server error page", () => {
  it.each(["registerUser", "verifyOtp", "resendOtp", "loginUser"])("%s", async (name) => {
    const api = await import("../utils/fetchApi");
    for (const fetch of [async () => reply(undefined, false, 500), async () => { throw new TypeError("offline"); }]) {
      vi.stubGlobal("fetch", vi.fn(fetch));
      const result = await api[name]({ email: "a@example.test" });
      expect(result.status).toBe(false);
      expect(result.message).toBeTruthy();
    }
  });

  it("login sends the form and returns the answer", async () => {
    const fetch = vi.fn(async () => reply({ status: true, data: { token: "t" } }));
    vi.stubGlobal("fetch", fetch);
    const { loginUser } = await import("../utils/fetchApi");
    expect((await loginUser({ login: "a", password: "b" })).data.token).toBe("t");
    expect(fetch.mock.calls[0][0]).toBe("http://api.test/api/login");
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ login: "a", password: "b" });
  });
});
