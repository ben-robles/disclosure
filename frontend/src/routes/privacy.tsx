import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/disclosure/AppShell";
import { PHOTO_PRIVACY } from "@/lib/disclosure/site";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy | Disclosure" },
      { name: "description", content: "What happens to your photos and details." },
      { property: "og:title", content: "Privacy | Disclosure" },
      { property: "og:description", content: "What happens to your photos and details." },
    ],
  }),
  component: Privacy,
});

const SECTIONS: [string, string][] = [
  [
    "Where your photos are analyzed",
    PHOTO_PRIVACY,
  ],
  [
    "Location and device data are removed",
    "Before analysis, each photo is resized and rebuilt from its pixels only. GPS, timestamps and device details are dropped.",
  ],
  [
    "Where your report lives",
    "This browser saves the current session, including resized photos and findings, when storage is available. Anyone using the same browser profile may see it. Download your PDF before closing the tab.",
  ],
  [
    "Emailing your report (optional)",
    "Email sends your address and PDF, including photos, to the server and its mail provider. The server uses recipient and network addresses in memory to limit repeat requests.",
  ],
  [
    "No accounts, no tracking",
    "There's nothing to sign up for, and we don't use analytics or advertising.",
  ],
  [
    "Deleting this session",
    "Open How it works and choose Delete this session. This clears the current browser session. Downloads and emails remain separate.",
  ],
  [
    "The contact form",
    "The form on the Contact page is a demo. It doesn't send your message anywhere.",
  ],
];

function Privacy() {
  return (
    <AppShell title="Privacy" lead="Where photos go and how to clear a session.">
      <div className="space-y-6">
        {SECTIONS.map(([h, p]) => (
          <section key={h}>
            <h2 className="text-lg font-bold">{h}</h2>
            <p className="mt-1 text-muted-foreground">{p}</p>
          </section>
        ))}
      </div>
    </AppShell>
  );
}
