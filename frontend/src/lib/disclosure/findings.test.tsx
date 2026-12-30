import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import type { ComponentType } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildReport, fileDate } from "./report";
import {
  GUARD_MESSAGE,
  describePhoto,
  patchPhoto,
  reachStep,
  retakePhoto,
  startSession,
  addPhoto,
  viewFinding,
  type Photo,
  type Session,
} from "./store";
import type { AnalyzeResult } from "./analyzer";

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options }),
  Link: ({ children }: { children: React.ReactNode }) => <a href="/">{children}</a>,
  useNavigate: () => () => {},
  useRouterState: () => "/",
}));
vi.mock("./analyzer", async (original) => ({
  ...(await original<typeof import("./analyzer")>()),
  backendHealthy: async () => true,
  analyzer: { analyze: () => new Promise(() => {}) },
}));

const result = (extra: Partial<AnalyzeResult> = {}): AnalyzeResult => ({
  defect_type: "unclear",
  severity: 2,
  urgency: "1_year",
  confidence: "low",
  image_quality: "ok",
  reason: "Debris falling from the ceiling.",
  ...extra,
});
const photo = (r: AnalyzeResult, extra: Partial<Photo> = {}): Photo => ({
  id: "p",
  dataUrl: "data:,",
  status: "done",
  confirmed: false,
  result: r,
  defect_type: r.defect_type,
  severity: r.severity,
  ...extra,
});

const saved = (): Session => JSON.parse(localStorage.getItem("disclosure.session.v1")!);
const first = () => saved().photos[0]!;

beforeEach(() => {
  startSession("");
});
afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("guards", () => {
  it("blocks an unidentified photo at any model confidence", () => {
    for (const confidence of ["low", "medium", "high"] as const)
      expect(viewFinding(photo(result({ confidence }))).guard).toBe("low_confidence");
  });
  it("never calls an unidentified photo problem-free", () => {
    expect(GUARD_MESSAGE.low_confidence).toContain("doesn't mean there isn't one");
  });
});

describe("describing a photo yourself", () => {
  const own = {
    defect_type: "mold_mildew",
    severity: 4,
    urgency: "30_days",
    note: " Black spots by the vent ",
  } as const;

  it("overrides the model, grades from the user's answers and reaches the report", () => {
    addPhoto("data:,");
    patchPhoto(first().id, photo(result(), { id: first().id }));
    describePhoto(first().id, own);
    expect(viewFinding(first())).toMatchObject({
      guard: null,
      manual: true,
      type: "mold_mildew",
      urgency: "30_days",
      reason: "Black spots by the vent",
      range: ["D"],
    });
    expect(first().confirmed).toBe(false);
    patchPhoto(first().id, { confirmed: true });
    const { items, overall } = buildReport(saved());
    expect(items[0]).toMatchObject({ manual: true, title: "Mold or mildew" });
    expect(overall).toBe("D");
    describePhoto(first().id, { ...own, severity: 3 });
    expect(first()).toMatchObject({ severity: 3, confirmed: true });
  });

  it("never shows the model's words as the user's when the note is empty", () =>
    expect(viewFinding(photo(result(), { ...own, note: "", manual: true })).reason).not.toContain(
      "Debris",
    ));

  it("is forgotten when the photo is retaken", () => {
    addPhoto("data:,");
    patchPhoto(first().id, photo(result(), { id: first().id }));
    describePhoto(first().id, own);
    retakePhoto(first().id, "data:,new");
    expect(first()).toMatchObject({ dataUrl: "data:,new", confirmed: false });
    expect([first().manual, first().note, first().urgency, first().result]).toEqual(
      Array(4).fill(undefined),
    );
  });

  it("is offered on a photo the model could not identify", async () => {
    addPhoto("data:,");
    patchPhoto(first().id, photo(result(), { id: first().id }));
    reachStep(2);
    const { Route } = await import("@/routes/findings");
    const Page = Route.options.component as ComponentType;
    render(<Page />);
    fireEvent.click(screen.getByRole("button", { name: "Describe it myself" }));
    expect(screen.getByLabelText("Defect type")).toHaveFocus();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });
});

it("counts only unchecked photos on the Check button", async () => {
  addPhoto("data:,");
  patchPhoto(first().id, photo(result(), { id: first().id }));
  addPhoto("data:,");
  const { Route } = await import("@/routes/capture");
  const Page = Route.options.component as ComponentType;
  render(<Page />);
  expect(await screen.findByRole("button", { name: "Check 1 photo" })).toBeInTheDocument();
});

it("does not claim the session is missing in server HTML", async () => {
  const { NoSession } = await import("@/components/disclosure/AppShell");
  expect(renderToString(<NoSession />)).not.toContain("Nothing here yet");
  render(<NoSession />);
  expect(screen.getByText("Nothing here yet")).toBeInTheDocument();
});

it("names the PDF by local date", () => {
  const evening = new Date(2026, 11, 29, 23, 30);
  expect(fileDate(evening)).toBe("2026-12-29");
  expect(fileDate(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
});
