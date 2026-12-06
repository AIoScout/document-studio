# AIoScout Document Studio

[中文说明](README-zh.md)

A local-first browser tool for creating quotations, invoices and receipts. It uses the AIoScout brand palette and logo, with no account, backend or third-party runtime dependencies.

**Live app:** https://aioscout.github.io/document-studio/

## Features

- Quotation, invoice and receipt templates with a live A4 preview
- Chinese and English interface; document labels and generated PDFs remain in English
- Automatic calculations for discounts, tax, received amounts and balances
- Copy a quotation to an invoice, or an invoice to a receipt
- Editable company, client, bank and terms fields
- Company logo upload, currency selection and preview zoom
- Automatic draft storage in the current browser
- JSON backup and restore
- Responsive editing and preview on desktop and mobile
- Print or export through the browser's **Save as PDF** option

The default templates are blank and contain no real client or transaction details.

## Run locally

No dependency installation is required. Start the static server with:

```bash
npm run dev
```

Then open http://127.0.0.1:5173.

You can also run the server directly:

```bash
python3 -m http.server 5173 --bind 127.0.0.1
```

## Data and privacy

Document data is stored only in the current browser's `localStorage`. The app does not upload drafts, client details or generated documents to a server. Drafts are not shared between team members or synced between devices.

Clearing this site's browser data deletes the drafts. Export a JSON backup regularly for important documents. Avoid entering sensitive information on shared computers.

The interface language is also remembered in the current browser. Changing the interface language does not translate or modify document content.

## GitHub Pages deployment

The app is deployed at https://aioscout.github.io/document-studio/ by `.github/workflows/pages.yml`.

Every push to `main` triggers a deployment. The workflow publishes only `index.html`, `assets/` and `src/`; tests and documentation are not included in the site artifact. A deployment can also be started manually from the Actions tab.

GitHub Pages must be enabled for the repository with **GitHub Actions** as the source. The repository is public, because GitHub Pages is not available for private repositories on the GitHub Free plan.

## Tests

Run the unit tests:

```bash
npm test
```

With the development server running and Chrome installed, run the browser smoke test:

```bash
npm run test:browser
```

The tests cover calculations, translation dictionaries, editing, document conversion, draft persistence, language switching, preview scrolling, company settings, mobile layout and PDF generation. Screenshots and test PDFs are written to `/tmp/aioscout-document-visual/`.

## Brand assets

`assets/logo.svg` comes from the AIoScout design guideline. The default brand orange is `#f58331`, and technical labels use `#5b5ba8`.
