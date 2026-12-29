# Disclosure

Turn photos of visible home damage into a PDF you can share with a buyer, seller or repair professional. Review each suggestion, correct mistakes and decide which findings belong in the report.

**[Try the local demo](#try-the-local-demo)** · [Sample PDF](docs/sample-report.pdf) · [Technical guide](docs/technical-guide.md) · [Contribute](CONTRIBUTING.md)

<img src="docs/review.png" alt="Disclosure demo showing a sample finding for review" width="350">

The demo uses a synthetic image and preset results. The original Cloud Run deployment was unavailable when checked in December 2026.

## What the report means

- Gemma 4 suggests a category, description, severity and urgency. A photo can miss hidden damage or lead to a wrong diagnosis. Check every suggestion.
- Code assigns grades. The worst confirmed grade sets the overall grade. Repair ranges come from an **unverified DC/MD/VA metro lookup table** in USD. Get local quotes before budgeting.
- Use the PDF as a record of observations alongside an official form. It cannot replace an inspection or legal advice.

## Try the local demo

Use Node.js 22 or 24 and Bun 1.4.5. No Python, GPU, API key or model download is needed for this walkthrough.

```sh
git clone https://github.com/ben-robles/disclosure
cd disclosure/frontend
bun install --frozen-lockfile
```

Run **one** command in that folder and open the local URL Vite prints.

| Shell | Command |
| --- | --- |
| PowerShell | `$env:VITE_MOCK_ANALYZER="1"; npm run dev` |
| macOS / Linux | `VITE_MOCK_ANALYZER=1 npm run dev` |

Start a report, choose a non-sensitive sample image, press **Check**, select **See what we found**, confirm a finding and download the PDF. Preset findings ignore image content. Stop Vite with Ctrl+C and open a fresh terminal before switching modes.

## Analyze photos locally

Install Python 3.12 and [Ollama](https://ollama.com/download). Start Ollama and run these commands at the repository root. On Windows use `py -3.12` in place of `python3.12`.

```sh
python3.12 -m venv .venv
ollama pull gemma4:e4b
```

**PowerShell**

```powershell
.\.venv\Scripts\python -m pip install -r requirements.txt
$env:DISCLOSURE_MODEL = "gemma4:e4b"
.\.venv\Scripts\python -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000
```

**macOS / Linux**

```sh
.venv/bin/python -m pip install -r requirements.txt
DISCLOSURE_MODEL=gemma4:e4b .venv/bin/python -m uvicorn app.main:create_app --factory --host 127.0.0.1 --port 8000
```

In a second terminal run `npm run dev` from `frontend/` after the Bun install above. Open Vite's URL. Port 8000 serves only the FastAPI backend. If analysis is unavailable, check [API health](http://127.0.0.1:8000/api/health), compare the configured tag with `ollama list` and check for overrides in `.env`. The optional TypeSafe text check and SMTP email delivery require separate configuration.

## Where photos go

The React app stores sessions in browser local storage. In real mode, checking, retrying or retaking a photo sends resized photos to the Python API, which re-encodes them without EXIF before sending them to the configured Ollama service. Use local Ollama and leave optional integrations off for local processing. Details visible in the picture can still identify a home.

PDF creation happens in the browser. Email sends the PDF and recipient address to the backend and mail provider. Deleting a session leaves downloaded and emailed copies intact. The separate stored-session API saves data on the server. See [privacy and architecture](docs/technical-guide.md#privacy).

## Project

Ben Robles, Nathaniel Lee and Matthew Li built Disclosure at [GDG AI for Good – Housing at Virginia Tech](https://codingjam.dev/jam/40031) in October 2026. The [photo regression results](docs/test-results.md) document specific model runs, including errors. They do not establish accuracy on other homes.

[MIT](LICENSE) covers the code. Downloaded model weights have separate terms. See the [photo manifest](assets/test_photos/test_photos.csv) and [credits](assets/test_photos/ATTRIBUTION.md) for image licenses.
