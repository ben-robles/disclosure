import { useSyncExternalStore } from "react";
import { analyzer, demoMode, type AnalyzeResult } from "./analyzer";
import { gradeRange, type Letter, type Urgency } from "./grading";
import { defectInfo, type DefectType } from "./taxonomy";

export type PhotoStatus = "draft" | "queued" | "analyzing" | "done";

export type Photo = {
  id: string;
  dataUrl: string;
  status: PhotoStatus;
  result?: AnalyzeResult | undefined;
  // user edits
  defect_type?: DefectType | undefined;
  severity?: number | undefined;
  urgency?: Urgency | undefined;
  /** The user's own words, shown instead of the model's reason. */
  note?: string | undefined;
  /** The user described this finding, so the model's guards and confidence no longer apply. */
  manual?: boolean | undefined;
  /** The original file was too small to show much detail. */
  lowRes?: boolean | undefined;
  confirmed: boolean;
};

export type Session = {
  id: string;
  zip: string;
  address?: string;
  sellerName?: string;
  photos: Photo[];
  createdAt: number;
  maxStep?: number;
};

const KEY = demoMode ? "disclosure.demo.v1" : "disclosure.session.v1";
let session: Session | null = null;
let loaded = false;
const listeners = new Set<() => void>();

function persist() {
  try {
    if (session) localStorage.setItem(KEY, JSON.stringify(session));
    else localStorage.removeItem(KEY);
  } catch {
    /* storage full or unavailable */
  }
}

function emit() {
  persist();
  listeners.forEach((l) => l());
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) session = JSON.parse(raw);
  } catch {
    session = null;
  }
  // Older sessions used "queued" even before Check. Never upload on page load.
  if (session?.photos.some((p) => p.status !== "done")) {
    session.photos.forEach((p) => {
      if (p.status !== "done") p.status = "draft";
    });
    session.maxStep = 1;
  }
}

function subscribe(l: () => void) {
  ensureLoaded();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSession(): Session | null {
  return useSyncExternalStore(
    subscribe,
    () => {
      ensureLoaded();
      return session;
    },
    () => null,
  );
}

const noSubscription = () => () => {};

/** False for the server's HTML and the first browser render, before the saved session can be read. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );
}

const uid = () => Math.random().toString(36).slice(2, 10);

function update(fn: (s: Session) => Session) {
  if (!session) return;
  session = fn(session);
  emit();
}

export function startSession(zip: string, extra: { address?: string; sellerName?: string } = {}) {
  ensureLoaded();
  session = { id: uid(), zip, ...extra, photos: [], createdAt: Date.now() };
  emit();
}

/** Unlock a step. Only called from Continue buttons, so URLs and the step bar cannot skip ahead. */
export function reachStep(n: number) {
  update((s) => ((s.maxStep ?? 1) >= n ? s : { ...s, maxStep: n }));
}

export function deleteSession() {
  session = null;
  emit();
}

export function addPhoto(dataUrl: string, lowRes = false) {
  update((s) => ({
    ...s,
    maxStep: 1,
    photos: [...s.photos, { id: uid(), dataUrl, lowRes, status: "draft", confirmed: false }],
  }));
}

export function checkPhotos() {
  update((s) => ({
    ...s,
    photos: s.photos.map((p) => (p.status === "draft" ? { ...p, status: "queued" } : p)),
  }));
  return runQueue();
}

export function patchPhoto(id: string, patch: Partial<Photo>) {
  update((s) => ({ ...s, photos: s.photos.map((p) => (p.id === id ? { ...p, ...patch } : p)) }));
}

export function removePhoto(id: string) {
  update((s) => ({ ...s, photos: s.photos.filter((p) => p.id !== id) }));
}

const CLEARED = {
  result: undefined,
  defect_type: undefined,
  severity: undefined,
  urgency: undefined,
  note: undefined,
  manual: undefined,
  confirmed: false,
} satisfies Partial<Photo>;

export function retryPhoto(id: string) {
  patchPhoto(id, { ...CLEARED, status: "queued" });
  void runQueue();
}

/** Swap in a new picture and drop everything known about the old one. */
export function retakePhoto(id: string, dataUrl: string, lowRes = false) {
  patchPhoto(id, { ...CLEARED, dataUrl, lowRes, status: "queued" });
  void runQueue();
}

/** Record a finding in the user's own words, whatever the model made of the photo. */
export function describePhoto(
  id: string,
  d: { defect_type: DefectType; severity: number; urgency: Urgency; note: string },
) {
  // Correcting your own confirmed finding must not quietly drop it from the report.
  const before = session?.photos.find((p) => p.id === id);
  const confirmed = Boolean(before?.manual && before.confirmed);
  patchPhoto(id, { ...d, note: d.note.trim(), manual: true, confirmed });
}

let running = false;
export async function runQueue() {
  if (running) return;
  running = true;
  try {
    while (session) {
      const next = session.photos.find((p) => p.status === "queued");
      if (!next) break;
      patchPhoto(next.id, { status: "analyzing" });
      const result = await analyzer.analyze(next.dataUrl);
      if (!session?.photos.some((p) => p.id === next.id)) continue;
      patchPhoto(next.id, {
        status: "done",
        result,
        defect_type: result.defect_type,
        severity: result.severity,
      });
    }
  } finally {
    running = false;
  }
}

export const OTHER_ISSUE = "Other issue";

/** Category label, unless the model said the category does not fit what it saw. Then its own title
 *  is shown (the category list never changes). A hand-picked category always shows its own label. */
export function findingTitle(label: string, r: AnalyzeResult, untouched: boolean): string {
  if (!untouched || r.category_fits !== false) return label;
  return r.title?.trim() || OTHER_ISSUE;
}

/** Derived view of a finding with edits applied. */
export type GuardKind =
  "blurry" | "not_a_house" | "low_confidence" | "timeout" | "unavailable" | null;

export function viewFinding(p: Photo) {
  const r = p.result!;
  const type = p.defect_type ?? r.defect_type;
  const severity = p.severity ?? r.severity;
  const urgency = p.urgency ?? (r.urgency as Urgency);
  const guard: GuardKind = p.manual
    ? null
    : r.timedOut
      ? "timeout"
      : r.unavailable
        ? "unavailable"
        : r.image_quality === "blurry"
          ? "blurry"
          : r.image_quality === "not_a_house"
            ? "not_a_house"
            : r.confidence === "low" || type === "unclear"
              ? "low_confidence"
              : null;
  const range: Letter[] | null =
    guard || type === "unclear"
      ? null
      : gradeRange(severity, urgency, p.manual ? "high" : r.confidence);
  const info = defectInfo(guard ? "unclear" : type);
  return {
    type: guard ? ("unclear" as DefectType) : type,
    severity,
    urgency,
    confidence: r.confidence,
    manual: Boolean(p.manual),
    reason: p.manual ? p.note || `${info.label}, described by the seller.` : r.reason,
    guard,
    range,
    info,
    title: findingTitle(info.label, r, !p.manual && !guard && p.defect_type === r.defect_type),
  };
}

export const GUARD_MESSAGE: Record<Exclude<GuardKind, null>, string> = {
  blurry: "This photo is too blurry to read. Retake it closer and in better light.",
  not_a_house: "This doesn't look like part of a home. Try a photo of the problem area.",
  // Also shown for undamaged rooms. The model misses real damage too often to call a photo clear.
  low_confidence:
    "The AI didn't identify a problem in this photo. That doesn't mean there isn't one. If you can see damage, describe it yourself.",
  timeout: "This took too long to analyze. Try again.",
  unavailable: "We couldn't get a result from the analysis service. Try again in a minute.",
};

/** Below this long edge, damage is often too coarse to recognize. */
export const LOW_RES_EDGE = 500;

/** Resize to max 1024px long edge; re-encoding through canvas also drops EXIF. */
export function resizeImage(file: File, max = 1024): Promise<{ dataUrl: string; lowRes: boolean }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve({
        dataUrl: c.toDataURL("image/jpeg", 0.82),
        lowRes: Math.max(img.width, img.height) < LOW_RES_EDGE,
      });
    };
    img.onerror = reject;
    img.src = url;
  });
}

export const DISCLAIMER = demoMode
  ? "DEMO ONLY. Sample findings are unrelated to the photos. Not a home inspection or legal advice."
  : "AI-assisted documentation aid. Not a home inspection and not legal advice.";
