# Contributing to Disclosure

Start with the [local demo](README.md#try-the-local-demo). A useful first check is to add a sample photo, reload before pressing Check, then confirm a finding and inspect the PDF. Report the browser, mode, steps, expected result and actual result in a GitHub issue. Use synthetic images. Keep addresses, private reports, keys and real property photos out of issues and logs.

For a sensitive report, use GitHub private vulnerability reporting if enabled or ask the maintainers for a private channel without posting details.

## Before submitting a change

- From the root with the Python environment activated, run `python -m pytest -q`.
- From `frontend/`, run `bun install --frozen-lockfile`, `npm test` and `npm run build`. Set `NITRO_PRESET=node-server` for the Cloud Run target. Unset `VITE_MOCK_ANALYZER` before a normal build.
- Explain the failure and add a regression test where possible. For UI changes include a narrow-screen check. If changing categories, costs or grading, compare the browser and Python implementations and include sources for price changes.
- [Model evaluation](docs/technical-guide.md#how-we-test-changes-with-photos) is separate. Record the model tag, prompt and mismatches. Use a local model unless authorized to use a paid service.

## Cutting a release

Review the diff and licenses, test a clean checkout, run both suites and the Node build, and exercise demo and real inference through PDF export. Check that only confirmed findings appear and demo reports are marked. Document limitations in the changelog. After maintainer approval, tag the reviewed commit and publish the notes. Deployment is a separate decision.
