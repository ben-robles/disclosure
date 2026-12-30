import { act, renderHook } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  vi.resetModules();
});

it("keeps demo sessions separate and checks readiness without a backend", async () => {
  vi.stubEnv("VITE_MOCK_ANALYZER", "1");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const { backendHealthy } = await import("./analyzer");
  const { startSession, DISCLAIMER } = await import("./store");
  await expect(backendHealthy()).resolves.toBe(true);
  expect(fetch).not.toHaveBeenCalled();
  startSession("");
  expect(localStorage.getItem("disclosure.session.v1")).toBeNull();
  expect(localStorage.getItem("disclosure.demo.v1")).toBeTruthy();
  expect(DISCLAIMER).toContain("DEMO");
});

it("checks the model readiness flag even when health returns HTTP 200", async () => {
  vi.stubEnv("VITE_MOCK_ANALYZER", "0");
  const { backendHealthy } = await import("./analyzer");
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ ready: false }) });
  await expect(backendHealthy()).resolves.toBe(false);
  fetch.mockResolvedValueOnce({ ok: true, json: async () => ({ ready: true }) });
  await expect(backendHealthy()).resolves.toBe(true);
});

it("waits for Check after reload and continues past a broken server reply", async () => {
  vi.stubEnv("VITE_MOCK_ANALYZER", "0");
  localStorage.setItem(
    "disclosure.session.v1",
    JSON.stringify({
      id: "session",
      maxStep: 2,
      photos: [
        { id: "a", dataUrl: "first", status: "queued" },
        { id: "b", dataUrl: "second", status: "analyzing" },
      ],
    }),
  );
  const image = { blob: async () => new Blob(["photo"]) };
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(image)
    .mockResolvedValueOnce({ ok: true, json: async () => JSON.parse("<html>") })
    .mockResolvedValueOnce(image)
    .mockResolvedValueOnce({ ok: true, json: async () => ({ analysis_status: "timeout" }) });
  vi.stubGlobal("fetch", fetch);
  const { useSession, addPhoto, checkPhotos } = await import("./store");
  const { result } = renderHook(useSession);
  expect(result.current?.maxStep).toBe(1);
  expect(fetch).not.toHaveBeenCalled();
  await act(async () => {
    const checking = checkPhotos();
    addPhoto("third");
    await checking;
  });
  expect(fetch).toHaveBeenCalledTimes(4);
  expect(result.current?.photos).toMatchObject([
    { status: "done", result: { unavailable: true } },
    { status: "done", result: { timedOut: true } },
    { status: "draft" },
  ]);
});
