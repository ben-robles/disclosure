# Changelog

## 0.1.0-rc.1 (local candidate)

- Try the browser workflow without a model or backend. Demo sessions are isolated, PDFs are marked and email is disabled in demo mode.
- Reloading a page no longer starts analysis of photos awaiting Check. The client checks readiness and handles unreadable API responses.
- The single-photo API now uses the same optional text classification workflow as stored sessions. Malformed Ollama responses are handled defensively.
- Added regression coverage, a two-job CI workflow, a sample report and updated setup and data-handling guidance.

No deployment or data migration is included. The hosted demo was unavailable during review. Prices are provisional regional estimates. Model output needs human review. Test your chosen model and integrations before relying on this build.
