# Changelog

## 0.1.0-rc.1 (local candidate)

- Try the browser workflow without a model or backend. Demo sessions are isolated, PDFs are marked and email is disabled in demo mode.
- Reloading a page no longer starts analysis of photos awaiting Check. The client checks readiness and handles unreadable API responses.
- The single-photo API now uses the same optional text classification workflow as stored sessions. Malformed Ollama responses are handled defensively.
- Any photo can now be described by hand when the model cannot identify it. The report marks these findings as entered by the seller.
- A photo with no identified problem now says so without implying the area is undamaged. Very small photos show a warning before Check.
- The Check button counts only unchecked photos, reloading no longer flashes an empty-session message, and the PDF filename uses the local date.
- The photo regression script now encodes photos like the browser does and runs each one three times by default.
- Added regression coverage, a two-job CI workflow, a sample report and updated setup and data-handling guidance.

No deployment or data migration is included. The hosted demo was unavailable during review. Prices are provisional regional estimates. Model output needs human review. Test your chosen model and integrations before relying on this build.
