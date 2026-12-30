import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Check, Pencil, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AppShell, Disclaimer, NoSession } from "@/components/disclosure/AppShell";
import { GradeBadge } from "@/components/disclosure/GradeBadge";
import { useInFlightFraction } from "@/components/disclosure/useInFlightFraction";
import {
  ConfidenceBars,
  CostBar,
  GradeScale,
  RiskMatrix,
  SeverityDots,
} from "@/components/disclosure/RiskViz";
import { COST_TABLE_META, formatAvg, formatCost, lookupCost } from "@/lib/disclosure/costs";
import { URGENCY_LABEL, risk, type Urgency } from "@/lib/disclosure/grading";
import { TAXONOMY, type DefectType } from "@/lib/disclosure/taxonomy";
import {
  GUARD_MESSAGE,
  describePhoto,
  patchPhoto,
  reachStep,
  removePhoto,
  resizeImage,
  retakePhoto,
  retryPhoto,
  useSession,
  viewFinding,
  type Photo,
} from "@/lib/disclosure/store";

export const Route = createFileRoute("/findings")({
  head: () => ({
    meta: [
      { title: "Findings | Disclosure" },
      {
        name: "description",
        content: "Confirm, edit, or remove each AI-classified defect finding.",
      },
      { property: "og:title", content: "Findings | Disclosure" },
      {
        property: "og:description",
        content: "Confirm, edit, or remove each AI-classified defect finding.",
      },
    ],
  }),
  component: Findings,
});

function Findings() {
  const session = useSession();
  if (!session) return <NoSession />;
  const confirmed = session.photos.filter((p) => p.confirmed).length;
  const total = session.photos.length;
  return (
    <AppShell
      step={2}
      title="What we found"
      lead="Only findings you confirm go into the report."
      footer={
        confirmed === 0 ? (
          <div className="space-y-2">
            <Button
              size="xl"
              disabled
              className="opacity-100 bg-muted text-muted-foreground shadow-none"
            >
              Continue to review
            </Button>
            <p className="text-center text-sm text-muted-foreground">
              Confirm at least one finding to continue.
            </p>
          </div>
        ) : (
          <Button asChild size="xl">
            <Link to="/review" onClick={() => reachStep(3)}>
              Continue with {confirmed} confirmed
            </Link>
          </Button>
        )
      }
    >
      <ProgressBar photos={session.photos} />
      <ul className="space-y-5">
        {session.photos.map((p, i) => (
          <li key={p.id}>
            <FindingCard photo={p} index={i} />
          </li>
        ))}
      </ul>
      <Button asChild variant="outline" size="xl" className="mt-8">
        <Link to="/capture">Add more photos</Link>
      </Button>
      <div className="mt-6">
        <Disclaimer />
      </div>
    </AppShell>
  );
}

/** Shows analysis progress while photos are being analyzed, then confirmation progress. */
function ProgressBar({ photos }: { photos: Photo[] }) {
  const total = photos.length;
  const done = photos.filter((p) => p.status === "done").length;
  const confirmed = photos.filter((p) => p.confirmed).length;
  const analyzingId = photos.find((p) => p.status === "analyzing")?.id;
  const partial = useInFlightFraction(analyzingId, Boolean(analyzingId));

  const analyzing = done < total;
  const pct = total ? ((analyzing ? done + partial : confirmed) / total) * 100 : 0;
  const label = analyzing
    ? `Analyzing photo ${Math.min(done + 1, total)} of ${total}…`
    : `${confirmed} of ${total} confirmed`;

  return (
    <div
      className="mb-5 flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 shadow-[var(--shadow-card)]"
      aria-live="polite"
    >
      <div
        className="relative h-2 flex-1 overflow-hidden rounded-full bg-border"
        role="progressbar"
        aria-label={analyzing ? "Analysis progress" : "Confirmation progress"}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={analyzing ? undefined : Math.round(pct)}
      >
        {analyzing && <div className="loading-slide motion-reduce:hidden" />}
        <div
          className={`h-full rounded-full bg-primary transition-[width] duration-100 motion-reduce:transition-none ${analyzing ? "hidden motion-reduce:block" : ""}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-sm font-semibold tabular-nums">{label}</p>
    </div>
  );
}

function FindingCard({ photo, index }: { photo: Photo; index: number }) {
  const [editing, setEditing] = useState(false);
  const [describing, setDescribing] = useState(false);
  const retake = useRef<HTMLInputElement>(null);
  if (photo.status !== "done" || !photo.result) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-dashed bg-card p-3 text-muted-foreground">
        <img src={photo.dataUrl} alt="" className="size-14 rounded-md object-cover opacity-70" />
        <p>
          Photo {index + 1}: {photo.status === "analyzing" ? "checking now…" : "waiting its turn"}
        </p>
      </div>
    );
  }
  const f = viewFinding(photo);

  if (f.guard) {
    return (
      <article
        className="overflow-hidden rounded-3xl border bg-muted"
        aria-label={`Photo ${index + 1}, needs attention`}
      >
        <img
          src={photo.dataUrl}
          alt={`Photo ${index + 1}`}
          className="aspect-[16/9] w-full object-cover grayscale"
        />
        <div className="p-4">
          <p className="text-lg font-bold leading-snug">{GUARD_MESSAGE[f.guard]}</p>
          {photo.lowRes && (
            <p className="mt-2 text-sm text-muted-foreground">
              This photo is very small. The original full-size photo may work better.
            </p>
          )}
          <input
            ref={retake}
            type="file"
            accept="image/*"
            className="sr-only"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const { dataUrl, lowRes } = await resizeImage(file);
              retakePhoto(photo.id, dataUrl, lowRes);
            }}
          />
          <div className="mt-3 grid grid-cols-2 gap-2">
            {f.guard === "timeout" || f.guard === "unavailable" ? (
              <Button size="touch" onClick={() => retryPhoto(photo.id)}>
                Try again
              </Button>
            ) : (
              <Button size="touch" onClick={() => retake.current?.click()}>
                Retake photo
              </Button>
            )}
            <Button size="touch" variant="outline" onClick={() => removePhoto(photo.id)}>
              Delete
            </Button>
          </div>
          {describing ? (
            <DescribeForm
              photo={photo}
              onDone={() => {
                setDescribing(false);
                requestAnimationFrame(() =>
                  document.getElementById(`describe-${photo.id}`)?.focus(),
                );
              }}
            />
          ) : (
            <Button
              size="touch"
              variant="outline"
              id={`describe-${photo.id}`}
              className="mt-2 w-full"
              onClick={() => setDescribing(true)}
            >
              <Pencil aria-hidden /> Describe it myself
            </Button>
          )}
        </div>
      </article>
    );
  }

  const cost = lookupCost(f.type, f.severity);
  return (
    <article
      aria-label={`Photo ${index + 1}, ${f.title}`}
      className="rounded-3xl border bg-card p-3 shadow-[var(--shadow-card)]"
    >
      <div className="relative overflow-hidden rounded-2xl">
        <img
          src={photo.dataUrl}
          alt={`Photo ${index + 1}: ${f.title}`}
          className="aspect-[4/3] w-full object-cover"
        />
        <div className="absolute bottom-3 left-3">
          <GradeBadge range={f.range} />
        </div>
        {photo.confirmed && (
          <span className="pop absolute right-3 top-3 flex items-center gap-1 rounded-full bg-grade-a px-2.5 py-1 text-sm font-bold text-white shadow-sm">
            <Check className="size-4" aria-hidden /> Confirmed
          </span>
        )}
      </div>

      <h2 className="mt-3.5 px-1 text-xl font-extrabold leading-tight">{f.title}</h2>
      <p className="mt-1 px-1 text-base text-foreground/85">{f.reason}</p>

      <div className="mt-4">
        <GradeScale range={f.range} />
      </div>

      <div className="mt-4 grid grid-cols-[1fr_9.5rem] items-center gap-4">
        <dl className="space-y-3 text-sm">
          <div>
            <dt className="text-muted-foreground">How soon</dt>
            <dd className="font-semibold">{URGENCY_LABEL[f.urgency]}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">How bad</dt>
            <dd className="flex items-center gap-2 font-semibold">
              <SeverityDots value={f.severity} /> {f.severity} of 5
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{f.manual ? "Source" : "How sure we are"}</dt>
            <dd className="flex items-center gap-2 font-semibold capitalize">
              {f.manual ? (
                <span className="normal-case">Entered by you</span>
              ) : (
                <>
                  <ConfidenceBars level={f.confidence} /> {f.confidence}
                </>
              )}
            </dd>
          </div>
        </dl>
        <RiskMatrix severity={f.severity} urgency={f.urgency} />
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Score {risk(f.severity, f.urgency)} of 20: severity times urgency.
      </p>

      <div className="mt-4 rounded-2xl bg-muted p-3.5">
        <div className="flex items-baseline justify-between">
          <p className="text-sm text-muted-foreground">Typical repair</p>
          <p className="text-lg font-bold tabular-nums">{formatCost(cost)}</p>
        </div>
        {cost && (
          <div className="mt-0.5 flex items-baseline justify-between">
            <p className="text-sm text-muted-foreground">Average</p>
            <p className="text-sm font-semibold tabular-nums">{formatAvg(cost)}</p>
          </div>
        )}
        {cost && (
          <div className="mt-2">
            <CostBar low={cost.low} high={cost.high} />
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">{COST_TABLE_META.caption}</p>
      </div>

      {editing && photo.manual && <DescribeForm photo={photo} onDone={() => setEditing(false)} />}
      {editing && !photo.manual && (
        <div className="mt-4 space-y-3 rounded-2xl border bg-background p-3">
          <div className="space-y-1">
            <Label htmlFor={`type-${photo.id}`}>Defect type</Label>
            <Select
              value={f.type}
              onValueChange={(v) => patchPhoto(photo.id, { defect_type: v as DefectType })}
            >
              <SelectTrigger id={`type-${photo.id}`} className="h-11 bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {TAXONOMY.filter((t) => t.id !== "unclear").map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label htmlFor={`sev-${photo.id}`}>Severity</Label>
            <Select
              value={String(f.severity)}
              onValueChange={(v) => patchPhoto(photo.id, { severity: Number(v) })}
            >
              <SelectTrigger id={`sev-${photo.id}`} className="h-11 bg-background">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1, 2, 3, 4, 5].map((n) => (
                  <SelectItem key={n} value={String(n)}>
                    {n} of 5
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      <div className="mt-4 flex gap-2">
        <Button
          size="touch"
          className="flex-1"
          variant={photo.confirmed ? "secondary" : "default"}
          aria-pressed={photo.confirmed}
          onClick={() => patchPhoto(photo.id, { confirmed: !photo.confirmed })}
        >
          {photo.confirmed ? (
            <>
              <Check aria-hidden /> Confirmed
            </>
          ) : (
            "Confirm finding"
          )}
        </Button>
        <Button
          size="touch"
          variant="outline"
          aria-expanded={editing}
          onClick={() => setEditing(!editing)}
        >
          <Pencil aria-hidden /> {editing ? "Done" : "Edit"}
        </Button>
        <Button
          size="touch"
          variant="outline"
          onClick={() => removePhoto(photo.id)}
          aria-label="Delete finding"
        >
          <Trash2 aria-hidden />
        </Button>
      </div>
    </article>
  );
}

/** The user's own finding, for when the model could not read the photo or saw nothing wrong. */
function DescribeForm({ photo, onDone }: { photo: Photo; onDone: () => void }) {
  const id = photo.id;
  const [type, setType] = useState<DefectType | "">(photo.manual ? (photo.defect_type ?? "") : "");
  const [severity, setSeverity] = useState(photo.manual ? String(photo.severity ?? "") : "");
  const [urgency, setUrgency] = useState<Urgency | "">(photo.manual ? (photo.urgency ?? "") : "");
  const [note, setNote] = useState(photo.manual ? (photo.note ?? "") : "");
  // The button that opened this form is gone, so keyboard focus has to move into the form.
  useEffect(() => document.getElementById(`own-type-${id}`)?.focus(), [id]);
  return (
    <form
      className="mt-4 space-y-3 rounded-2xl border bg-background p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!type || !severity || !urgency) return;
        describePhoto(id, { defect_type: type, severity: Number(severity), urgency, note });
        onDone();
      }}
    >
      <Choice
        id={`own-type-${id}`}
        label="Defect type"
        value={type}
        onChange={(v) => setType(v as DefectType)}
        options={TAXONOMY.filter((t) => t.id !== "unclear").map((t) => [t.id, t.label])}
      />
      <Choice
        id={`own-sev-${id}`}
        label="How bad (5 is worst)"
        value={severity}
        onChange={setSeverity}
        options={["1", "2", "3", "4", "5"].map((n) => [n, `${n} of 5`])}
      />
      <Choice
        id={`own-urg-${id}`}
        label="How soon"
        value={urgency}
        onChange={(v) => setUrgency(v as Urgency)}
        options={Object.entries(URGENCY_LABEL)}
      />
      <div className="space-y-1">
        <Label htmlFor={`own-note-${id}`}>What you see (optional)</Label>
        <Input
          id={`own-note-${id}`}
          value={note}
          maxLength={160}
          onChange={(e) => setNote(e.target.value)}
          className="h-11 bg-background"
        />
      </div>
      <p className="text-sm text-muted-foreground">
        The report will say you entered this finding yourself.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button type="submit" size="touch" disabled={!type || !severity || !urgency}>
          Save
        </Button>
        <Button type="button" size="touch" variant="outline" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}

function Choice(props: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: [string, string][];
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={props.id}>{props.label}</Label>
      <Select value={props.value} onValueChange={props.onChange}>
        <SelectTrigger id={props.id} className="h-11 bg-background">
          <SelectValue placeholder="Choose one" />
        </SelectTrigger>
        <SelectContent>
          {props.options.map(([value, text]) => (
            <SelectItem key={value} value={value}>
              {text}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
