# TruthGuard AI

## Live site and project report

- [Open the live Vercel website](https://truthguard-ai-pi.vercel.app/)
- [Download the Word project report](./docs/Project-Documentation.docx?raw=true)

Developed by Mr E HEMANATHAN

Manual news-evidence workspace for recording sources, comparing support and disagreement, filtering evidence, and exporting a review.

[Open the GitHub Pages preview](https://technovalabsx.github.io/TruthGuard-AI/)

## Modules and functionality

- **Claim and evidence:** Capture a claim and source notes with direction, date, source type, and origin.
- **Review:** Edit evidence, filter by direction/date, and flag repeated origin labels without assigning a truth verdict.
- **Export and restore:** Download an evidence summary or use validated JSON backup and restore.

## Stack and tools

- HTML5 (page structure), CSS3 (responsive design), and vanilla JavaScript (behavior).
- Browser DOM, URL parsing, JSON import/export, and Blob downloads.
- GitHub for source control and GitHub Pages for this preview. No package installation or build is needed for the main frontend.

## Source files

| File | Purpose |
| --- | --- |
| `index.html` | Page structure and accessible controls |
| `style.css` | Layout, component styles, and responsive rules |
| `script.js` | Input handling, user interface logic, and feature modules |

## Functions and classes

| Key function | Responsibility |
| --- | --- |
| `normalizeEvidenceUrl()` | Validates and normalizes source links. |
| `validDate()` | Checks evidence date input. |
| `relatedOriginRows()` | Groups notes connected by source URL or recorded origin for manual review. |
| `displayOrder()` | Filters and orders evidence notes. |
| `validateBackup()` | Rejects malformed project imports. |
| `report()` | Formats the review for export. |

**CSS classes:** `.grid`, `.card`. **JavaScript:** the main app uses functions and browser events, not custom JavaScript classes.

<details>
<summary>Named functions in script.js</summary>

`safeUrl()`, `summarize()`, `report()`, `normalizeEvidenceUrl()`, `reportField()`, `urlKey()`, `validDate()`, `validateBackup()`, `displayOrder()`, `relatedOriginRows()`, `downloadFile()`, `resetEditor()`, `editEntry()`, `render()`

</details>

## Flow diagram

```mermaid
flowchart TD
    A["Write a claim"] --> B
    B["Add source metadata and observations"] --> C
    C["Compare evidence direction and origin"] --> D
    D["Review uncertainties"] --> E
    E["Export or back up"]
```

## Run locally

1. Clone this repository or use **Code → Download ZIP** and extract it.
2. Open the folder in VS Code. Serve it with a local static server (for example, VS Code Live Server or Python's built-in server if Python is installed).
3. Open the local address in a modern browser; no API key is required for the main frontend.

```bash
git clone https://github.com/TechNovaLabsX/TruthGuard-AI.git
cd TruthGuard-AI
python3 -m http.server 8000
```

For the Python command, open `http://localhost:8000`. Python serves the files only; it is not an application backend.

## How to use

1. Load the optional fictional sample in an empty tab or enter a claim. Add sources you independently checked, with notes and evidence direction.
2. Compare sources and flag repeated origin; use filters to focus your review.
3. Export your notes or create a backup on a trusted device.

## Tests

Run `node --test app.test.js` with a current Node.js version. These tests cover regression logic and simulated DOM events; they do not replace browser testing.

## Scope and data notes

This is not an automated news classifier. It does not fetch cited URLs, independently fact-check claims, or certify what is true.
