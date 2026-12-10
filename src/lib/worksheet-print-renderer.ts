import { worksheetKindPrintLabel, worksheetDocumentTitle } from "@/lib/worksheet-kinds";
/**
 * Worksheet Print Renderer — converts WorksheetSpec → print-ready HTML + CSS.
 *
 * Features:
 *   - A4 portrait, system fonts only (no CDN)
 *   - break-inside:avoid on every item block
 *   - Dedicated answer spaces (lines, grid, blank)
 *   - Header with optional name / date / class fields
 *   - Separate answer key page
 *   - AAA print contrast
 */

import { isTableCellEditable, tableCellAnswer } from "@/lib/worksheet-table";
import { qrSvgDataUrl } from "@/lib/qr-inline";
import { normalizeMindMap, type MindMapNode } from "@/lib/mind-map";
import { normalizeMethodPhases, normalizePracticeExamples } from "@/lib/method-steps";
import { seededShuffleNonIdentity } from "@/lib/shuffle";
import type {
  WorksheetSpec,
  PrintDensity,
  WorksheetVariant,
  WorksheetItem,
  AnswerKeyEntry,
  AnswerSpace,
} from "./worksheet-spec";
import { getWriteLineCount, getWriteLineHeightMm, WRITE_LINE_HEIGHT_MM, answerSpaceHeightMm, answerSpaceLineCount, getBlankBoxHeightMm, blankBoxBackgroundCss } from "./worksheet-write-lines";


/**
 * Brand palette for print/PDF rendering.
 * Print engines (`html2pdf`, native print) don't reliably honour CSS
 * custom properties, so brand hex values live here as named constants —
 * update these to rebrand printed worksheets. Keep in sync with
 * `--primary` / `--secondary` in `src/index.css`.
 */
const BRAND_PRIMARY = "#0E8F9A";      // teal — headings, dividers, hotspot markers
const BRAND_SECONDARY = "#AD87C9";    // lavender — callout accents
const BRAND_TERTIARY = "#9B6CFF";     // vivid purple — secondary hotspot markers
const BRAND_INFO_ACCENT = "#6EC6D9";  // light teal — info callout border
const BRAND_INFO_SURFACE = "#ECFEFF"; // pale teal — info callout background


// ────────────────── Pagination Rules ──────────────────

export const WORKSHEET_PAGINATION_RULES = [
  "break-inside:avoid on .ws-item — never split a question across pages",
  "break-after:avoid on .ws-item-prompt — keep prompt with answer space",
  "orphans:2; widows:2 on paragraphs — no lonely lines",
  "break-before:page on .ws-answer-key — answer key starts on new page",
  "break-inside:avoid on .ws-matching-table — matching table stays whole",
  "break-inside:avoid on .ws-ordering-list — ordering list stays whole",
  "break-after:avoid on h2, h3 — headings stay with following content",
] as const;

// ────────────────── CSS ──────────────────

export function buildWorksheetCss(): string {
  return `
/* ═══ Bezli Worksheet Print — Workbook / Study Material (Brand Manual v1, sekce D) ═══ */

@page {
  size: A4 portrait;
  margin: 14mm 14mm 16mm 14mm;
}

* { box-sizing: border-box; margin: 0; padding: 0; }
html, body {
  margin: 0;
  padding: 0;
  background: #FFFFFF;
}

.ws-page,
.ws-content {
  font-family: "Lato", -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, "Helvetica Neue", Arial, sans-serif;
  font-size: 11pt;
  line-height: 1.5;
  color: #1A1F2C !important;
  background: #FFFFFF !important;
}

.ws-page {
  display: block;
  width: 100%;
  min-height: 297mm;
  background: #FFFFFF !important;
  opacity: 1 !important;
  visibility: visible !important;
}

.ws-page,
.ws-page *,
.ws-page *::before,
.ws-page *::after {
  -webkit-print-color-adjust: exact !important;
  print-color-adjust: exact !important;
  opacity: 1 !important;
  visibility: visible !important;
}

.ws-content {
  display: block;
  width: 100%;
  min-height: 273mm;
  padding: 0;
  overflow: visible;
}

.ws-items { display: block; width: 100%; }
.ws-block { display: block; }
.ws-block[data-ws-keep] { break-inside: avoid; page-break-inside: avoid; }
.ws-block[data-ws-keep-next], .ws-section-header { break-after: avoid; page-break-after: avoid; }
.ws-block[data-ws-new-page] { break-before: page; page-break-before: always; }
.ws-page-break { height: 0; }
.ws-spacer { display: block; width: 100%; }
.ws-page-end { display: none; }

/* ─── Hustota tisku (výchozí compact i bez třídy) ─── */
.ws-page {
  --ws-item-gap: 4mm;
  --ws-choice-pad: 0.5pt;
  --ws-choice-lh: 1.15;
  --ws-header-gap: 2pt;
  --ws-tf-gap: 5pt;
  --ws-order-pad: 5pt;
  --ws-order-box-top: 3pt;
  --ws-match-pad: 4pt;
  --ws-match-spacing: 2pt;
  --ws-prompt-size: 11pt;
  --ws-num-size: 12pt;
}
.ws-page.ws-density-normal {
  --ws-item-gap: 7mm;
  --ws-choice-pad: 1.5pt;
  --ws-choice-lh: 1.25;
  --ws-header-gap: 4pt;
  --ws-tf-gap: 6.5pt;
  --ws-order-pad: 6.5pt;
  --ws-order-box-top: 4.5pt;
  --ws-match-pad: 5pt;
  --ws-match-spacing: 3pt;
  --ws-prompt-size: 12pt;
  --ws-num-size: 14pt;
}
.ws-page.ws-density-loose {
  --ws-item-gap: 10mm;
  --ws-choice-pad: 3pt;
  --ws-choice-lh: 1.4;
  --ws-header-gap: 6pt;
  --ws-tf-gap: 8pt;
  --ws-order-pad: 8pt;
  --ws-order-box-top: 6pt;
  --ws-match-pad: 6pt;
  --ws-match-spacing: 4pt;
  --ws-prompt-size: 12pt;
  --ws-num-size: 14pt;
}

/* ─── Prázdné místo (blank_box) — nikdy nedělit mezi stránky ─── */
.ws-blank-box {
  display: block;
  break-inside: avoid;
  page-break-inside: avoid;
  margin: 0 0 var(--ws-item-gap, 4mm) 0;
}
.ws-blank-box-label { font-size: 10pt; margin: 0 0 4pt; color: #475569 !important; }
.ws-blank-box-area {
  display: block;
  border: 0.7pt solid #CBD5E1;
  border-radius: 2pt;
  background-color: #FFFFFF;
}

.ws-lesson-visual {
  display: block;
  margin: 8pt 0;
  break-inside: avoid;
  page-break-inside: avoid;
}
.ws-lesson-image { display: block; max-width: 100%; height: auto; border-radius: 6pt; }
.ws-image-caption { margin-top: 4pt; color: #64748B !important; font-size: 8.5pt; line-height: 1.35; }
.ws-image-text { display: table; width: 100%; table-layout: fixed; }
.ws-image-text-media, .ws-image-text-copy { display: table-cell; width: 50%; vertical-align: top; }
.ws-image-text-media { padding-right: 9pt; }
.ws-image-text-copy { padding-left: 9pt; white-space: pre-wrap; font-size: 10pt; line-height: 1.5; }
.ws-image-text-right .ws-image-text-media { float: right; padding-right: 0; padding-left: 9pt; }
.ws-image-text-right .ws-image-text-copy { padding-left: 0; padding-right: 9pt; }
.ws-gallery { display: grid; gap: 7pt; align-items: start; }
.ws-gallery figure { margin: 0; text-align: center; break-inside: avoid; }
.ws-gallery img { display: block; width: 100%; height: auto; max-height: 180pt; object-fit: contain; border-radius: 6pt; }
.ws-callout { display: table; width: 100%; border-left: 3pt solid #94A3B8; border-radius: 6pt; padding: 9pt 11pt; background: #F8FAFC !important; }
.ws-callout-icon, .ws-callout-content { display: table-cell; vertical-align: top; }
.ws-callout-icon { width: 24pt; padding-right: 7pt; font-size: 14pt; }
.ws-callout-title { margin: 0 0 3pt; font-size: 10.5pt; font-weight: 700; }
.ws-callout-text { margin: 0; font-size: 9.5pt; line-height: 1.5; white-space: pre-wrap; }

/* ─── D.1 Header ─── */
.ws-header {
  display: block;
  margin-bottom: 4mm;
  padding-bottom: 3mm;
  border-bottom: 1pt solid #94A3B8;
}
.ws-header-top {
  display: table;
  width: 100%;
  margin-bottom: 3pt;
}
.ws-title-block {
  display: table-cell;
  vertical-align: top;
  width: 75%;
  padding-right: 8pt;
}
.ws-kind-label {
  display: inline-block;
  font-size: 9pt;
  font-weight: 800;
  letter-spacing: 0.12em;
  color: #1A1F2C !important;
  border: 1.2pt solid #1A1F2C;
  border-radius: 3pt;
  padding: 1pt 5pt;
  margin-bottom: 3pt;
}
.ws-eyebrow {
  display: block;
  font-size: 8.5pt;
  font-weight: 600;
  color: #64748B !important;

  margin-bottom: 2pt;
}
.ws-title {
  display: block;
  font-size: 21pt;
  font-weight: 700;
  color: #1A1F2C !important;
  line-height: 1.1;
  margin: 0 0 2pt 0;
  letter-spacing: -0.01em;
}
.ws-subtitle {
  display: block;
  font-size: 10pt;
  font-weight: 600;
  color: #64748B !important;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  margin-bottom: 2pt;
}
.ws-qr-wrap {
  display: table-cell;
  vertical-align: top;
  text-align: right;
  width: 34%;
  white-space: nowrap;
}
.ws-qr-item {
  display: inline-block;
  vertical-align: top;
  text-align: center;
  margin-left: 4pt;
}
.ws-qr-item img,
.ws-qr-wrap > img,
.ws-qr-placeholder {
  display: block;
  width: 36pt;
  height: 36pt;
  border: 1pt solid #E5E7EB;
  border-radius: 4pt;
  padding: 1pt;
  background: #FFFFFF !important;
  box-sizing: border-box;
}
.ws-qr-placeholder {
  border-style: dashed;
  font-size: 6pt;
  color: #94A3B8 !important;
  line-height: 1.15;
  padding: 10pt 2pt;
  text-align: center;
}
.ws-qr-label {
  display: block;
  margin-top: 2pt;
  font-size: 6.5pt;
  font-weight: 600;
  color: #64748B !important;
  line-height: 1.2;
  max-width: 42pt;
  white-space: normal;
  text-align: center;
}

/* ─── Student fields ─── */
.ws-fields-strip {
  display: block;
  margin: 3pt 0 0 0;
  padding-top: 3pt;
  border-top: 0.5pt solid #E5E7EB;
}
.ws-field {
  display: inline-block;
  margin-right: 22pt;
  font-size: 9pt;
  color: #64748B !important;
  white-space: nowrap;
}
.ws-field-label {
  display: inline-block;
  margin-right: 6pt;
  font-weight: 600;
  color: #1A1F2C !important;
}
.ws-field-line {
  display: inline-block;
  min-width: 110pt;
  border-bottom: 1pt solid #1A1F2C;
  height: 11pt;
  vertical-align: bottom;
}

/* ─── Instructions ─── */
.ws-instructions {
  display: block;
  margin: 8mm 0 6mm 0;
  padding: 6pt 0 6pt 12pt;
  border-left: 2pt solid ${BRAND_SECONDARY};
  font-size: 10pt;
  color: #475569 !important;
  font-style: italic;
  line-height: 1.6;
}

/* ─── D.2 Question Block (BEZ rámečku) ─── */
.ws-item {
  display: block;
  break-inside: avoid;
  page-break-inside: avoid;
  margin-bottom: var(--ws-item-gap, 4mm);
  background: #FFFFFF !important;
  color: #1A1F2C !important;
  overflow: visible;
}
.ws-item-header {
  display: block;
  margin-bottom: var(--ws-header-gap, 2pt);
  padding-bottom: 0;
}
.ws-item-num {
  display: inline-block;
  width: 18pt;
  font-size: var(--ws-num-size, 12pt);
  font-weight: 700;
  color: #7C3AED !important;
  vertical-align: top;
  line-height: 1.3;
}
.ws-item-prompt,
.ws-item .prompt {
  display: inline;
  font-size: var(--ws-prompt-size, 11pt);
  font-weight: 700;
  color: #1A1F2C !important;
  background: transparent !important;
  line-height: 1.4;
  break-after: avoid;
  page-break-after: avoid;
}
.ws-item-points {
  display: inline-block;
  float: right;
  margin-top: 4pt;
  font-size: 8.5pt;
  color: #94A3B8 !important;
  font-weight: 500;
}

/* ─── D.3 MCQ — text markers A) B) (NE kruhy) ─── */
.ws-choices {
  list-style: none;
  padding: 0;
  margin: 2pt 0 0 18pt;
}
.ws-choices.ws-choices--2col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 8mm;
}
.ws-choices li {
  display: block;
  padding: var(--ws-choice-pad, 0.5pt) 0;
  font-size: 11pt;
  line-height: var(--ws-choice-lh, 1.15);
  color: #1A1F2C !important;
  break-inside: avoid;
}
.ws-choice-box {
  display: inline-block;
  width: 3mm;
  height: 3mm;
  border: 0.6pt solid #64748B;
  border-radius: 0.6mm;
  margin-right: 4pt;
  vertical-align: -0.4mm;
  background: #FFFFFF !important;
}
.ws-choice-marker {
  display: inline-block;
  min-width: 14pt;
  margin-right: 3pt;
  font-size: 11pt;
  font-weight: 700;
  color: #7C3AED !important;
  vertical-align: baseline;
}

/* ─── D.4 True/False ─── */
.ws-tf-options {
  display: block;
  margin: var(--ws-tf-gap, 5pt) 0 0 18pt;
}
.ws-tf-option {
  display: inline-block;
  margin-right: 32pt;
  font-size: 11pt;
  color: #1A1F2C !important;
  vertical-align: middle;
}
.ws-tf-box {
  display: inline-block;
  width: 14pt;
  height: 14pt;
  border: 1.5pt solid #1A1F2C;
  border-radius: 2pt;
  background: #FFFFFF !important;
  margin-right: 6pt;
  vertical-align: middle;
}

/* ─── D.5 Fill blanks ─── */
.ws-blank-text {
  display: block;
  margin: 6pt 0 0 18pt;
  font-size: 11pt;
  line-height: 2.2;
  color: #1A1F2C !important;
}
.ws-blank-slot {
  display: inline-block;
  min-width: 90pt;
  border-bottom: 1.5pt solid ${BRAND_PRIMARY};
  margin: 0 4pt;
  height: 16pt;
  vertical-align: bottom;
}

/* ─── D.6 Offline activity (levý border, NE barevný card) ─── */
.ws-offline-activity {
  display: block;
  margin: 6pt 0 0 18pt;
  padding: 8pt 12pt;
  border-left: 2pt solid #94A3B8;
  background: #FFFFFF !important;
  break-inside: avoid;
  page-break-inside: avoid;
}
.ws-offline-badge {
  display: block;
  font-size: 9pt;
  font-weight: 700;
  color: #475569 !important;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  margin-bottom: 4pt;
}
.ws-offline-meta {
  display: block;
  font-size: 9.5pt;
  font-weight: 400;
  color: #475569 !important;
}
.ws-offline-meta > span {
  display: inline-block;
  margin-right: 18pt;
}

/* ─── Matching ─── */
.ws-matching-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0 var(--ws-match-spacing, 2pt);
  margin: 6pt 0 0 18pt;
  break-inside: avoid;
  page-break-inside: avoid;
}
.ws-matching-table th {
  font-size: 8pt;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: #64748B !important;
  font-weight: 700;
  text-align: left;
  padding: 2pt 10pt 4pt;
}
.ws-matching-table td {
  padding: var(--ws-match-pad, 4pt) 10pt;
  font-size: 10pt;
  background: #FFFFFF !important;
  border-bottom: 0.5pt solid #E5E7EB;
  vertical-align: middle;
  color: #1A1F2C !important;
}
.ws-matching-table td.ws-match-answer {
  background: #FFFFFF !important;
  border-bottom: 1pt solid ${BRAND_PRIMARY};
  min-width: 100pt;
}

/* ─── Content table ─── */
.ws-content-table {
  width: 100%;
  border-collapse: collapse;
}
.ws-content-table th {
  border: 1px solid #333;
  padding: 5px 7px;
  font-size: 10pt;
  font-weight: 700;
  text-align: left;
  background: #F3F4F6 !important;
}
.ws-content-table tbody tr,
.ws-content-table tbody td {
  height: 10mm;
}
.ws-content-table td {
  border: 1px solid #333;
  padding: 2mm 7px;
  font-size: 10pt;
  vertical-align: top;
}

/* ─── Ordering ─── */
.ws-ordering-list {
  list-style: none;
  padding: 0;
  margin: 6pt 0 0 18pt;
  break-inside: avoid;
  page-break-inside: avoid;
}
.ws-ordering-list li {
  display: block;
  padding: var(--ws-order-pad, 5pt) 0 var(--ws-order-pad, 5pt) 36pt;
  font-size: 11pt;
  position: relative;
  border-bottom: 0.5pt solid #E5E7EB;
  color: #1A1F2C !important;
}
.ws-order-box {
  display: inline-block;
  position: absolute;
  left: 0;
  top: var(--ws-order-box-top, 3pt);
  width: 24pt;
  height: 22pt;
  border: 1.5pt solid #1A1F2C;
  border-radius: 2pt;
  background: #FFFFFF !important;
}

/* ─── Answer Space ─── */
.ws-answer-space {
  display: block;
  margin: 8pt 0 0 18pt;
  position: relative;
}
.ws-answer-lines { display: block; width: 100%; }
.ws-answer-line {
  display: block;
  height: ${WRITE_LINE_HEIGHT_MM}mm;
  border-bottom: 0.7pt solid #94A3B8;
  margin: 0;
}
.ws-answer-grid {
  display: block;
  border: 0.7pt solid #E5E7EB;
  border-radius: 0;
  background: #FFFFFF !important;
}
.ws-answer-blank {
  display: block;
  border: 0.7pt dashed #94A3B8;
  background: #FAFAFA !important;
  position: relative;
  padding: 12pt;
}
.ws-answer-label {
  position: absolute;
  top: 4pt;
  right: 8pt;
  font-size: 7pt;
  color: #94A3B8 !important;
  font-weight: 500;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}

/* ─── Answer Key ─── */
.ws-answer-key {
  break-before: page;
  page-break-before: always;
  padding-top: 8pt;
}
body.ws-preview-paginated .ws-answer-key {
  break-before: auto !important;
  page-break-before: auto !important;
}
.ws-answer-key h2 {
  font-size: 18pt;
  font-weight: 700;
  color: #1A1F2C !important;
  border-bottom: 1.5pt solid #1A1F2C;
  padding-bottom: 6pt;
  margin-bottom: 12pt;
  letter-spacing: -0.01em;
}
.ws-key-item {
  display: block;
  width: 100%;
  min-width: 0;
  padding: 4pt 0;
  margin-bottom: 0;
  border-bottom: 0.5pt solid #E5E7EB;
  background: #FFFFFF !important;
  break-inside: avoid;
  page-break-inside: avoid;
}
.ws-key-line {
  display: block;
  width: 100%;
  min-width: 0;
  font-size: 10.5pt;
  line-height: 1.35;
  overflow-wrap: anywhere;
}
.ws-key-num {
  display: inline;
  font-weight: 700;
  color: ${BRAND_PRIMARY} !important;
}
.ws-key-prompt {
  display: inline;
  color: #475569 !important;
}
.ws-key-arrow {
  display: inline;
  color: #94A3B8 !important;
  padding: 0 2pt;
}
.ws-key-answer {
  display: inline;
  color: #1A1F2C !important;
  font-weight: 700;
}
.ws-key-explanation {
  display: block;
  margin: 2pt 0 0 14pt;
  color: #64748B !important;
  font-size: 9pt;
  line-height: 1.4;
}

/* ─── D.7 Footer ─── */
.ws-footer {
  display: block;
  margin-top: 16mm;
  padding-top: 6pt;
  border-top: 0.5pt solid #E5E7EB;
  font-size: 8pt;
  color: #94A3B8 !important;
  text-align: left;
}
.ws-footer-meta {
  display: block;
  margin-top: 2pt;
}

/* ─── Pagination ─── */
h2, h3 { break-after: avoid; page-break-after: avoid; }
p, li { orphans: 2; widows: 2; }

/* ─── @media screen — pro náhled v iframe ─── */
@media screen {
  html, body {
    background: #F8FAFC;
    margin: 0;
    padding: 0;
  }
  .ws-page {
    position: relative;
    background: #FFFFFF;
    width: 210mm;
    min-height: 297mm;
    margin: 20px auto;
    padding: 14mm 14mm 16mm;
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  }
  body.ws-preview-paginated .ws-page {
    height: 297mm;
    min-height: 297mm;
    overflow: hidden;
    margin-bottom: 20px;
  }
  body.ws-preview-paginated .ws-content {
    height: 267mm;
    min-height: 267mm;
    overflow: hidden;
  }
  .ws-content {
    max-width: 100%;
    margin: 0;
  }
  /* Hranice strany v náhledu (jen obrazovka). */
  body.ws-preview-paginated .ws-page-end {
    display: block;
    position: absolute;
    left: 0;
    right: 0;
    bottom: 4mm;
    text-align: center;
    font: 600 8pt/1.2 "Lato", Arial, sans-serif;
    color: #64748B;
    letter-spacing: 0.02em;
  }
  body.ws-preview-paginated .ws-page--overflow .ws-page-end { color: #B42318; }
}

/* ─── @media print — pro window.print() ─── */
@media print {
  @page {
    size: A4;
    margin: 14mm 14mm 16mm 14mm;
  }

  html, body {
    background: #FFFFFF !important;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
    color-adjust: exact !important;
    margin: 0 !important;
    padding: 0 !important;
  }

  .ws-page {
    background: #FFFFFF !important;
    box-shadow: none !important;
    margin: 0 !important;
    padding: 0 !important;
    width: auto !important;
    min-height: 0 !important;
  }

  .ws-content {
    max-width: 100% !important;
    padding: 0 !important;
    /* Tisková plocha A4 je 267 mm – nic nenutit na výšku, jinak vznikne prázdná strana. */
    min-height: 0 !important;
  }
  .ws-page-end { display: none !important; }

  /* Skrýt všechny "no-print" elementy */
  .no-print, .print-controls {
    display: none !important;
  }

  a { color: inherit; text-decoration: none; }

  /* Zachovat brand barvy */
  .ws-item-num, .ws-choice-marker, .ws-key-num {
    color: ${BRAND_PRIMARY} !important;
  }
  .ws-blank-slot {
    border-bottom: 1.5pt solid ${BRAND_PRIMARY} !important;
  }
  .ws-instructions {
    border-left: 2pt solid ${BRAND_SECONDARY} !important;
  }

  /* Page breaks */
  .ws-item, .ws-offline-activity, .ws-matching-table, .ws-ordering-list, .ws-blank-box {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .ws-answer-key {
    break-before: page;
    page-break-before: always;
  }
  h1, h2, h3 {
    break-after: avoid;
    page-break-after: avoid;
  }
  p, li {
    orphans: 2;
    widows: 2;
  }
  /* Stránky rozdělené stejně jako v náhledu v aplikaci → tisk = náhled 1:1 */
  body.ws-preview-paginated .ws-page {
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
    break-after: page;
    page-break-after: always;
  }
  /* V rozděleném dokumentu stránky zalamuje skript, ne atribut bloku. */
  body.ws-preview-paginated .ws-block[data-ws-new-page] { break-before: auto; page-break-before: auto; }
  body.ws-preview-paginated .ws-page.ws-page--last,
  body.ws-preview-paginated .ws-page:last-of-type {
    break-after: auto;
    page-break-after: auto;
  }
  body.ws-preview-paginated .ws-content {
    height: auto !important;
    min-height: 0 !important;
    overflow: visible !important;
  }
}
`;
}

// ────────────────── HTML Builders ──────────────────

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function stripHtml(value: string): string {
  return value.replace(/<br\s*\/?>/gi, "\n").replace(/<\/p>/gi, "\n").replace(/<[^>]+>/g, " ").replace(/\n\s+/g, "\n").trim();
}

function safeCssColor(value?: string): string | null {
  if (!value) return null;
  const color = value.trim();
  return /^(#[0-9a-f]{3,8}|hsl\([\d.]+(?:deg)?\s*,?\s*[\d.]+%\s*,?\s*[\d.]+%(?:\s*\/\s*[\d.]+%?)?\)|rgb\([\d.]+\s*,?\s*[\d.]+\s*,?\s*[\d.]+(?:\s*\/\s*[\d.]+%?)?\))$/i.test(color)
    ? color
    : null;
}

function pointsLabel(n: number): string {
  if (n === 1) return "bod";
  if (n >= 2 && n <= 4) return "body";
  return "bodů";
}

function renderHeader(spec: WorksheetSpec, _variant: WorksheetVariant): string {
  const h = spec.header;

  const fields: string[] = [];
  if (h.studentNameField) {
    fields.push(`<div class="ws-field"><span class="ws-field-label">Jméno:</span><span class="ws-field-line">&nbsp;</span></div>`);
  }
  if (h.dateField) {
    fields.push(`<div class="ws-field"><span class="ws-field-label">Datum:</span><span class="ws-field-line">&nbsp;</span></div>`);
  }
  if (h.classField) {
    fields.push(`<div class="ws-field"><span class="ws-field-label">Třída:</span><span class="ws-field-line">&nbsp;</span></div>`);
  }

  // Eyebrow: jen ROČNÍK (předmět patří do footeru — Manual D.1)
  const eyebrow = h.gradeBand && h.gradeBand.trim().length > 0
    ? `<div class="ws-eyebrow">${esc(h.gradeBand)}</div>`
    : "";

  const subtitle = h.subtitle && h.subtitle.trim().length > 0
    ? `<div class="ws-subtitle">${esc(h.subtitle)}</div>`
    : "";

  // QR kódy v pravé horní části záhlaví (max. 5), prázdné url = placeholder.
  const qrList = (h.qrCodes ?? []).slice(0, 5);
  const qrBlock = qrList.length
    ? `<div class="ws-qr-wrap">${qrList
        .map((q) => {
          const url = (q?.url ?? "").trim();
          const img = url
            ? `<img src="${qrSvgDataUrl(url, 150)}" alt="QR ${esc(q?.label ?? "")}" />`
            : `<div class="ws-qr-placeholder">Sem vlož odkaz</div>`;
          const label = q?.label ? `<span class="ws-qr-label">${esc(q.label)}</span>` : "";
          return `<div class="ws-qr-item">${img}${label}</div>`;
        })
        .join("")}</div>`
    : "";

  return `
<div class="ws-header">
  <div class="ws-header-top">
    <div class="ws-title-block">
      ${worksheetKindPrintLabel(h.worksheetMode) ? `<div class="ws-kind-label" data-kind="${esc(h.worksheetMode)}">${esc(worksheetKindPrintLabel(h.worksheetMode))}</div>` : ""}
      ${eyebrow}
      <h1 class="ws-title">${esc(h.title)}</h1>
      ${subtitle}
    </div>
    ${qrBlock}
    <!--ws-header-qr-->
  </div>
  ${fields.length ? `<div class="ws-fields-strip">${fields.join("")}</div>` : ""}
  ${h.instructions ? `<div class="ws-instructions">${esc(h.instructions)}</div>` : ""}
</div>`;
}

function renderAnswerSpace(space: AnswerSpace): string {
  if (space.type === "none" || space.heightMm <= 0) return "";

  const hStyle = `height:${answerSpaceHeightMm(space)}mm`;

  switch (space.type) {
    case "lines": {
      const count = answerSpaceLineCount(space);
      const lines = Array.from({ length: count }, () => `<div class="ws-answer-line"></div>`).join("");
      return `<div class="ws-answer-space ws-answer-lines" style="${hStyle}">${lines}</div>`;
    }
    case "grid":
      return `<div class="ws-answer-space ws-answer-grid" style="${hStyle}"></div>`;
    case "blank":
      return `<div class="ws-answer-space ws-answer-blank" style="${hStyle}"><span class="ws-answer-label">Místo pro odpověď</span></div>`;
    default:
      return "";
  }
}

const CHOICE_LETTERS = "ABCDEFGHIJKLMNOP";

// Labely musí odpovídat OFFLINE_MODE_LABELS / GROUP_SIZE_LABELS v worksheet-defaults.ts
const OFFLINE_MODE_PRINT_LABELS: Record<string, string> = {
  discussion: "Diskuse",
  group_work: "Skupinová práce",
  practical: "Praktická aktivita",
  observation: "Pozorování",
  reflection: "Reflexe",
};
const GROUP_SIZE_PRINT_LABELS: Record<string, string> = {
  individual: "Jednotlivec",
  pair: "Dvojice",
  small_group: "Malá skupina (3–5)",
  class: "Celá třída",
};

/** Typy položek, které v tisku skutečně zobrazují pořadové číslo otázky. */
const NUMBERED_ITEM_TYPES = new Set([
  "mcq",
  "true_false",
  "fill_blank",
  "matching",
  "ordering",
  "short_answer",
  "open_answer",
  "offline_activity",
]);

/**
 * Spočítá "zobrazená" pořadová čísla – číslují se jen typy, které číslo
 * v tisku skutečně vykreslují (layoutové/poznámkové bloky číslo nemají,
 * takže syrové itemNumber by dělalo v číslování díry).
 * Vrací mapu interní itemNumber → zobrazené pořadové číslo.
 */
function computeDisplayNumbers(items: WorksheetItem[]): Map<number, number> {
  const map = new Map<number, number>();
  let display = 0;
  for (const it of items) {
    if (NUMBERED_ITEM_TYPES.has(it.type)) {
      display += 1;
      map.set(it.itemNumber, display);
    }
  }
  return map;
}

/** Krátké možnosti (3–4, každá ≤ 38 znaků) se tisknou ve dvou sloupcích. */
export function mcqColumns(choices: string[]): 1 | 2 {
  if (choices.length < 3 || choices.length > 4) return 1;
  return choices.every((c) => String(c ?? "").length <= 38) ? 2 : 1;
}

/** Typy, které tisk váže k následujícímu bloku (nadpis nikdy osamocený na konci strany). */
const KEEP_WITH_NEXT_TYPES = new Set<string>(["section_header"]);

/**
 * Obal bloku s daty pro rozdělení stran (sdíleno tiskem, PDF i náhledem).
 * Obal nemá vlastní okraje, vzhled bloku se nemění.
 */
function renderItem(item: WorksheetItem, showPoints: boolean, displayNumber?: number): string {
  const attrs = [`class="ws-block"`, `data-ws-type="${esc(item.type)}"`, `data-ws-id="${esc(item.id)}"`];
  if (item.startOnNewPage || item.type === "page_break") attrs.push("data-ws-new-page");
  if (item.keepTogether) attrs.push("data-ws-keep");
  if (KEEP_WITH_NEXT_TYPES.has(item.type)) attrs.push("data-ws-keep-next");
  return `<div ${attrs.join(" ")}>${renderItemInner(item, showPoints, displayNumber)}</div>`;
}

function renderItemInner(item: WorksheetItem, showPoints: boolean, displayNumber?: number): string {
  const pointsHtml = showPoints && item.points > 0
    ? `<span class="ws-item-points">${item.points} ${pointsLabel(item.points)}</span>`
    : "";

  let body = "";
  const key = printInlineKeys?.get(item.id) ?? null;
  /** Typ už odpověď vyznačil přímo v obsahu (nepřidávat obecný řádek). */
  let keyShown = false;

  switch (item.type) {
    case "mcq": {
      const choices = item.choices ?? [];
      const cls = mcqColumns(choices) === 2 ? "ws-choices ws-choices--2col" : "ws-choices";
      const ok = key ? correctChoiceIndexes(key.correctAnswer, choices) : new Set<number>();
      keyShown = ok.size > 0;
      body = `<ol class="${cls}">${choices
        .map((c, i) => ok.has(i)
          ? `<li class="ws-key-correct"><span class="ws-choice-box ws-choice-box--on" aria-hidden="true">✕</span><span class="ws-choice-marker">${CHOICE_LETTERS[i]})</span> ${esc(c)}</li>`
          : `<li><span class="ws-choice-box" aria-hidden="true"></span><span class="ws-choice-marker">${CHOICE_LETTERS[i]})</span> ${esc(c)}</li>`)
        .join("")}</ol>`;
      break;
    }

    case "true_false": {
      const tv = key ? isTrueAnswer(inlineKeyText(key)) : null;
      keyShown = tv !== null;
      const opt = (label: string, on: boolean) => on
        ? `<label class="ws-tf-option ws-key-correct"><span class="ws-tf-box ws-choice-box--on">✕</span> ${label}</label>`
        : `<label class="ws-tf-option"><span class="ws-tf-box"></span> ${label}</label>`;
      body = `<div class="ws-tf-options">
        ${opt("Pravda", tv === true)}
        ${opt("Nepravda", tv === false)}
      </div>`;
      break;
    }

    case "fill_blank":
      if (item.blankText) {
        const words = key ? (Array.isArray(key.correctAnswer) ? key.correctAnswer : [key.correctAnswer]).map(String) : [];
        let wi = 0;
        keyShown = words.length > 0;
        body = `<div class="ws-blank-text">${esc(item.blankText).replace(/___/g, () => {
          const w = words[wi++];
          return w ? `<span class="ws-blank-slot ws-key-fill">${esc(w)}</span>` : '<span class="ws-blank-slot">&nbsp;</span>';
        })}</div>`;
      }
      break;

    case "matching": {
      // Prázdné páry se jen nezobrazí; specifikace zůstává beze změny.
      const pairs = (item.matchPairs ?? []).filter(
        (p) => !!p && !!(p.left ?? "").trim() && !!(p.right ?? "").trim(),
      );
      if (pairs.length) {
        // Pravý sloupec musí být zamíchaný, jinak jsou správné páry přímo proti sobě.
        const shuffled = seededShuffleNonIdentity(
          pairs.map((p) => p.right),
          item.id,
        );
        const rows = pairs
          .map((p, i) => `<tr><td>${i + 1}. ${esc(p.left)}</td><td class="ws-match-answer">&nbsp;</td><td>${esc(shuffled[i])}</td></tr>`)
          .join("");
        body = `<table class="ws-matching-table">
          <thead><tr><th>Pojem</th><th>Odpověď</th><th>Definice</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>`;
        if (key) {
          keyShown = true;
          body += `<div class="ws-inline-key"><span class="ws-inline-key-label">Správné dvojice:</span> ${pairs.map((p) => `<span class="ws-inline-key-answer">${esc(p.left)} → ${esc(p.right)}</span>`).join("; ")}</div>`;
        }
      }
      break;
    }

    case "ordering":
      if (item.orderItems?.length) {
        const lis = item.orderItems
          .map((o) => `<li><span class="ws-order-box"></span><span>${esc(o)}</span></li>`)
          .join("");
        body = `<ul class="ws-ordering-list">${lis}</ul>`;
      }
      if (key) {
        keyShown = true;
        const seq = Array.isArray(key.correctAnswer) ? key.correctAnswer : [key.correctAnswer];
        body += `<div class="ws-inline-key"><span class="ws-inline-key-label">Správné pořadí:</span> <span class="ws-inline-key-answer">${seq.map((s, i) => `${i + 1}. ${esc(String(s))}`).join(" · ")}</span></div>`;
      }
      break;

    case "short_answer":
    case "open_answer":
      // prompt + answer space only
      break;

    case "offline_activity": {
      const mode = item.offlineMode ?? "discussion";
      const group = item.groupSize ?? "class";
      const dur = item.durationMin && item.durationMin > 0 ? `${item.durationMin} min` : "";
      body = `<div class="ws-offline-activity">
        <div class="ws-offline-badge">${esc(OFFLINE_MODE_PRINT_LABELS[mode] ?? mode)}</div>
        <div class="ws-offline-meta">
          <span>Skupina: ${esc(GROUP_SIZE_PRINT_LABELS[group] ?? group)}</span>
          ${dur ? `<span>Čas: ${esc(dur)}</span>` : ""}
        </div>
      </div>`;
      break;
    }

    case "page_break":
      return `<div class="ws-page-break" aria-hidden="true"></div>`;
    case "spacer": {
      const mm = Math.min(100, Math.max(5, Number(item.spacerMm) || 10));
      return `<div class="ws-spacer" aria-hidden="true" style="height:${mm}mm;"></div>`;
    }
    case "section_header":
      return `<div class="ws-section-header" style="font-size:14pt;font-weight:bold;margin:16px 0 8px;border-bottom:2px solid #333;padding-bottom:4px;">${esc(item.prompt)}</div>`;

    case "write_lines": {
      const n = getWriteLineCount(item);
      const style = item.lineStyle ?? "dotted";
      const lineMm = getWriteLineHeightMm(item);
      const written = printAnswers?.[item.id];
      if (typeof written === "string" && written.trim()) {
        return `<div style="margin:8px 0;">${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;">${esc(item.prompt)}</p>` : ""}${writtenLinesHtml(written, n, style, lineMm)}</div>`;
      }
      const lines = Array.from({ length: n })
        .map(() => `<div class="ws-write-line" style="border-bottom:1px ${style} #999;height:${lineMm}mm;box-sizing:border-box;"></div>`)
        .join("");
      return `<div style="margin:8px 0;">${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;">${esc(item.prompt)}</p>` : ""}${lines}</div>`;
    }

    case "instruction_box": {
      const palette: Record<string, { bg: string; bd: string }> = {
        blue: { bg: "#EBF5FF", bd: "#93C5FD" },
        yellow: { bg: "#FEF9C3", bd: "#FDE047" },
        green: { bg: "#DCFCE7", bd: "#86EFAC" },
        purple: { bg: "#F3E8FF", bd: "#D8B4FE" },
      };
      const icons: Record<string, string> = { info: "ℹ", video: "▶", write: "✎", discuss: "💬", group: "👥" };
      const v = palette[item.instructionVariant ?? "blue"];
      const ic = icons[item.instructionIcon ?? "info"];
      return `<div style="background:${v.bg};border:1px solid ${v.bd};border-radius:8px;padding:10px;margin:8px 0;display:flex;gap:8px;align-items:flex-start;"><span style="font-size:14pt;">${ic}</span><p style="font-size:10pt;margin:0;">${esc(item.prompt)}</p></div>`;
    }

    case "two_boxes": {
      const tbv = printAnswers?.[item.id];
      const boxContent = (c?: string, side?: 0 | 1) => {
        const m = c?.match(/^lines:(\d+)$/);
        const w = Array.isArray(tbv) && side !== undefined ? String(tbv[side] ?? "") : "";
        if (m && w.trim()) return writtenLinesHtml(w, parseInt(m[1], 10), "dotted");
        if (m) {
          const n = parseInt(m[1], 10);
          return Array.from({ length: n })
            .map(() => `<div class="ws-write-line" style="border-bottom:1px dotted #999;height:${WRITE_LINE_HEIGHT_MM}mm;box-sizing:border-box;"></div>`)
            .join("");
        }
        return `<p style="font-size:10pt;margin:0;white-space:pre-wrap;">${esc(c ?? "")}</p>`;
      };
      return `<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:8px 0;">
        <div style="border:1px solid #ccc;border-radius:8px;padding:10px;"><h4 style="font-weight:bold;font-size:11pt;margin:0 0 6px;">${esc(item.leftTitle ?? "")}</h4>${boxContent(item.leftContent, 0)}</div>
        <div style="border:1px solid #ccc;border-radius:8px;padding:10px;"><h4 style="font-weight:bold;font-size:11pt;margin:0 0 6px;">${esc(item.rightTitle ?? "")}</h4>${boxContent(item.rightContent, 1)}</div>
      </div>`;
    }

    case "blank_box": {
      const h = getBlankBoxHeightMm(item);
      const written = printAnswers?.[item.id];
      const label = item.prompt?.trim() ? `<p class="ws-blank-box-label">${esc(item.prompt.trim())}</p>` : "";
      const text = typeof written === "string" && written.trim()
        ? `<div style="padding:4pt;font-size:11pt;line-height:${WRITE_LINE_HEIGHT_MM}mm;white-space:pre-wrap;">${esc(written)}</div>`
        : "";
      return `<div class="ws-blank-box" data-type="blank_box">${label}<div class="ws-blank-box-area" style="height:${h}mm;${blankBoxBackgroundCss(item.blankStyle)}">${text}</div></div>`;
    }

    case "qr_link": {
      const url = item.qrUrl ?? "";
      const qrImg = url
        ? `<img src="${qrSvgDataUrl(url, 150)}" width="100" height="100" alt="QR" />`
        : `<div style="width:100px;height:100px;background:#eee;display:flex;align-items:center;justify-content:center;font-size:10pt;color:#999;">QR</div>`;
      return `<div style="display:flex;gap:12px;align-items:center;border:1px solid #ccc;border-radius:8px;padding:10px;margin:8px 0;">${qrImg}<div><p style="font-size:11pt;margin:0 0 4px;font-weight:500;">${esc(item.prompt)}</p>${url ? `<p style="font-size:9pt;margin:0;color:#666;word-break:break-all;">${esc(url)}</p>` : ""}</div></div>`;
    }

    case "flow_steps": {
      const steps = item.flowSteps ?? [];
      const horizontal = item.flowDirection === "horizontal";
      const sep = horizontal ? "→" : "↓";
      const boxes = steps
        .map(
          (s, i) =>
            `<div style="display:${horizontal ? "inline-block" : "block"};border:2px solid #7c3aed;border-radius:8px;padding:6px 12px;font-size:10pt;font-weight:500;margin:2px;">${esc(s)}</div>${
              i < steps.length - 1
                ? `<div style="display:${horizontal ? "inline-block" : "block"};font-size:14pt;color:#999;margin:${horizontal ? "0 4px" : "2px 0"};">${sep}</div>`
                : ""
            }`,
        )
        .join("");
      return `<div style="text-align:center;margin:8px 0;">${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;">${esc(item.prompt)}</p>` : ""}${boxes}</div>`;
    }

    case "mind_map": {
      const map = normalizeMindMap(item.mindMap);
      const given = printAnswers?.[item.id];
      const filled = Array.isArray(given) ? given.map((v) => String(v ?? "")) : [];
      let bi = 0;
      const label = (n: MindMapNode) => {
        if (!n.blank) return esc(n.text);
        const v = (filled[bi++] ?? "").trim();
        return v ? esc(v) : `<span style="display:inline-block;min-width:32mm;border-bottom:1px solid #555;">&nbsp;</span>`;
      };
      const sub = (n: MindMapNode): string =>
        n.children.length
          ? `<ul style="margin:2px 0 0 0;padding-left:14px;border-left:1.5px solid #9aa;list-style:none;">${n.children
              .map((c) => `<li style="margin:3px 0;font-size:9.5pt;">${label(c)}${sub(c)}</li>`)
              .join("")}</ul>`
          : "";
      const rootLabel = label(map.root);
      const branches = map.root.children
        .map((b) => `<div style="border:1.5px solid #7c3aed;border-radius:8px;padding:5px 8px;break-inside:avoid;"><div style="font-weight:600;font-size:10pt;">${label(b)}</div>${sub(b)}</div>`)
        .join("");
      return `<div style="margin:10px 0;page-break-inside:avoid;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;">${esc(item.prompt)}</p>` : ""}
        <div style="text-align:center;margin-bottom:6px;"><span style="display:inline-block;border:2px solid #2f7fa3;border-radius:12px;padding:5px 14px;font-weight:700;font-size:11pt;">${rootLabel}</span></div>
        <div style="display:grid;grid-template-columns:repeat(${Math.min(3, Math.max(1, map.root.children.length))},1fr);gap:6px;">${branches}</div>
        ${printInlineKeys?.get(item.id) ? renderInlineKey(item, printInlineKeys.get(item.id)!, false) : ""}
      </div>`;
    }

    case "method_steps": {
      const phases = normalizeMethodPhases(item.methodPhases);
      if (phases.length === 0) return "";
      const given = printAnswers?.[item.id];
      const filled = Array.isArray(given) ? given.map((v) => String(v ?? "")) : [];
      let ai = 0;
      const cards = phases
        .map((p, i) => {
          const answerable = p.answerMode !== "none";
          const answer = answerable ? (filled[ai++] ?? "").trim() : "";
          const space = !answerable
            ? ""
            : answer
              ? `<p style="font-size:10pt;margin:6px 0 0;white-space:pre-wrap;">${esc(answer)}</p>`
              : p.answerMode === "lines"
                ? `<div style="margin-top:8px;">${[0, 1, 2].map(() => `<div style="border-bottom:1px solid #999;height:7mm;"></div>`).join("")}</div>`
                : `<div style="margin-top:8px;border:1px solid #bbb;border-radius:6px;min-height:14mm;"></div>`;
          return `<div style="border:1.5px solid #2f7fa3;border-radius:8px;padding:7px 10px;margin:6px 0;break-inside:avoid;">
            <div style="display:flex;justify-content:space-between;gap:8px;"><span style="font-weight:600;font-size:10pt;">${i + 1}. ${esc(p.title || "Fáze")}</span>${p.points > 0 ? `<span style="font-size:9pt;color:#555;">${p.points} b.</span>` : ""}</div>
            ${p.task ? `<p style="font-size:10pt;margin:4px 0 0;white-space:pre-wrap;">${esc(p.task)}</p>` : ""}
            ${space}
          </div>`;
        })
        .join("");
      return `<div style="margin:10px 0;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 4px;">${esc(item.prompt)}</p>` : ""}
        ${item.methodName ? `<p style="font-size:9pt;margin:0 0 4px;color:#555;">Metoda: ${esc(item.methodName)}</p>` : ""}
        ${item.methodIntro ? `<p style="font-size:10pt;margin:0 0 6px;white-space:pre-wrap;">${esc(item.methodIntro)}</p>` : ""}
        ${cards}
      </div>`;
    }

    case "practice_examples": {
      const examples = normalizePracticeExamples(item.practiceExamples);
      if (examples.length === 0) return "";
      const given = printAnswers?.[item.id];
      const filled = Array.isArray(given) ? given.map((v) => String(v ?? "")) : [];
      let ai = 0;
      const cards = examples
        .map((e, i) => {
          const hasQuestion = !!(e.question ?? "").trim();
          const answer = hasQuestion ? (filled[ai++] ?? "").trim() : "";
          const space = !hasQuestion
            ? ""
            : answer
              ? `<p style="font-size:10pt;margin:6px 0 0;white-space:pre-wrap;">${esc(answer)}</p>`
              : `<div style="margin-top:8px;">${[0, 1].map(() => `<div style="border-bottom:1px solid #999;height:7mm;"></div>`).join("")}</div>`;
          return `<div style="border:1px solid #bbb;border-radius:8px;padding:7px 10px;margin:6px 0;break-inside:avoid;">
            <div style="display:flex;justify-content:space-between;gap:8px;"><span style="font-weight:600;font-size:10pt;">${i + 1}. ${esc(e.title || "Příklad")}</span>${e.points > 0 ? `<span style="font-size:9pt;color:#555;">${e.points} b.</span>` : ""}</div>
            ${e.situation ? `<p style="font-size:10pt;margin:4px 0 0;white-space:pre-wrap;">${esc(e.situation)}</p>` : ""}
            ${hasQuestion ? `<p style="font-size:10pt;margin:6px 0 0;font-weight:500;">${esc(e.question!)}</p>` : ""}
            ${space}
          </div>`;
        })
        .join("");
      return `<div style="margin:10px 0;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;">${esc(item.prompt)}</p>` : ""}
        ${cards}
      </div>`;
    }

    case "table": {
      const rows = item.tableRows ?? [];
      if (rows.length === 0) return "";
      const [head, ...rest] = rows;
      const thead = `<thead><tr>${head
        .map((c) => `<th>${esc(c)}</th>`)
        .join("")}</tr></thead>`;
      const tableAns = printAnswers?.[item.id];
      const tbody = `<tbody>${rest
        .map((r, ri) => `<tr>${r
          .map((c, ci) => {
            const filled = isTableCellEditable(item, ri + 1, ci) ? tableCellAnswer(item, tableAns, ri + 1, ci).trim() : "";
            return `<td>${esc(filled || c)}</td>`;
          })
          .join("")}</tr>`)
        .join("")}</tbody>`;
      return `<div style="margin:10px 0;page-break-inside:avoid;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 5px;">${esc(item.prompt)}</p>` : ""}
        <table class="ws-content-table">${thead}${tbody}</table>
        ${item.tableCaption ? `<p style="font-size:9pt;color:#555;margin:4px 0 0;">${esc(item.tableCaption)}</p>` : ""}
        ${printInlineKeys?.get(item.id) ? renderInlineKey(item, printInlineKeys.get(item.id)!, false) : ""}
      </div>`;
    }

    case "image": {
      if (!item.imageUrl) return "";
      const widths = { full: "100%", medium: "50%", small: "33.333%" } as const;
      const alignment = item.imageAlignment === "left" ? "margin-right:auto" : item.imageAlignment === "right" ? "margin-left:auto" : "margin-left:auto;margin-right:auto";
      return `<figure class="ws-lesson-visual" style="width:${widths[item.imageWidth ?? "full"]};${alignment};text-align:${item.imageAlignment ?? "center"};">
        <img class="ws-lesson-image" src="${esc(item.imageUrl)}" alt="${esc(item.imageAlt ?? item.imageCaption ?? "")}" />
        ${item.imageCaption ? `<figcaption class="ws-image-caption">${esc(item.imageCaption)}</figcaption>` : ""}
      </figure>`;
    }

    case "image_text": {
      const media = item.imageUrl ? `<div class="ws-image-text-media"><img class="ws-lesson-image" src="${esc(item.imageUrl)}" alt="${esc(item.imageAlt ?? "")}" /></div>` : "";
      const copy = `<div class="ws-image-text-copy">${esc(stripHtml(item.imageText ?? ""))}</div>`;
      return `<div class="ws-lesson-visual ws-image-text ${item.imagePosition === "right" ? "ws-image-text-right" : ""}">${item.imagePosition === "right" ? `${copy}${media}` : `${media}${copy}`}</div>`;
    }

    case "gallery": {
      const columns = item.galleryColumns === 2 || item.galleryColumns === 4 ? item.galleryColumns : 3;
      const images = (item.galleryImages ?? []).filter((image) => image.url).map((image) => `<figure>
        <img src="${esc(image.url)}" alt="${esc(image.alt ?? image.caption ?? "")}" />
        ${image.caption ? `<figcaption class="ws-image-caption">${esc(image.caption)}</figcaption>` : ""}
      </figure>`).join("");
      return images ? `<div class="ws-lesson-visual ws-gallery" style="grid-template-columns:repeat(${columns},minmax(0,1fr));">${images}</div>` : "";
    }

    case "callout": {
      const palettes: Record<string, { bg: string; accent: string; icon: string }> = {
        note: { bg: "#F1F5F9", accent: "#94A3B8", icon: "📝" },
        info: { bg: "#F1F5F9", accent: "#94A3B8", icon: "ℹ️" },
        warning: { bg: "#FEF2F2", accent: "#EF4444", icon: "⚠️" },
        tip: { bg: "#F0FDFA", accent: BRAND_PRIMARY, icon: "💡" },
        remember: { bg: "#F0FDFA", accent: BRAND_PRIMARY, icon: "🧠" },
        custom: { bg: "#F8FAFC", accent: "#94A3B8", icon: "📌" },
      };
      const palette = palettes[item.calloutVariant ?? "note"] ?? palettes.note;
      const bg = safeCssColor(item.calloutBackgroundColor) ?? palette.bg;
      const accent = safeCssColor(item.calloutAccentColor) ?? palette.accent;
      return `<div class="ws-lesson-visual ws-callout" style="background:${bg} !important;border-left-color:${accent};">
        <div class="ws-callout-icon">${palette.icon}</div>
        <div class="ws-callout-content">
          ${item.calloutTitle ? `<h4 class="ws-callout-title">${esc(item.calloutTitle)}</h4>` : ""}
          <p class="ws-callout-text">${esc(stripHtml(item.calloutText ?? item.prompt ?? ""))}</p>
        </div>
      </div>`;
    }

    case "lesson_reference": {
      return `<div style="border-left:3px solid ${BRAND_INFO_ACCENT};background:${BRAND_INFO_SURFACE};border-radius:0 8px 8px 0;padding:10px 12px;margin:8px 0;">
        ${item.prompt ? `<p style="font-size:9pt;text-transform:uppercase;letter-spacing:0.05em;color:#0e7490;margin:0 0 4px;font-weight:600;">${esc(item.prompt)}</p>` : ""}
        <div style="font-size:10pt;white-space:pre-wrap;color:#0f172a;">${esc(item.lessonRefContent ?? "")}</div>
      </div>`;
    }

    case "crossword": {
      const cols = item.crosswordCols ?? 12;
      const rows = item.crosswordRows ?? 10;
      const entries = item.crosswordEntries ?? [];
      const occ: Array<Array<{ letter: string; number?: number } | null>> = Array.from(
        { length: rows },
        () => Array.from({ length: cols }, () => null),
      );
      entries.forEach((e) => {
        const word = (e.answer || "").toUpperCase();
        for (let i = 0; i < word.length; i++) {
          const r = e.direction === "across" ? e.row : e.row + i;
          const c = e.direction === "across" ? e.col + i : e.col;
          if (r < rows && c < cols) {
            if (!occ[r][c]) occ[r][c] = { letter: word[i] };
            if (i === 0) occ[r][c] = { ...occ[r][c]!, number: e.number };
          }
        }
      });
      const gridHtml = occ
        .map(
          (row) =>
            `<tr>${row
              .map(
                (cell) =>
                  cell
                    ? `<td style="width:22px;height:22px;border:1px solid #555;text-align:left;vertical-align:top;font-size:7pt;padding:1px;">${cell.number ?? ""}</td>`
                    : `<td style="width:22px;height:22px;border:none;background:#fff;"></td>`,
              )
              .join("")}</tr>`,
        )
        .join("");
      const across = entries.filter((e) => e.direction === "across")
        .map((e) => `<li><b>${e.number}.</b> ${esc(e.clue)}</li>`).join("");
      const down = entries.filter((e) => e.direction === "down")
        .map((e) => `<li><b>${e.number}.</b> ${esc(e.clue)}</li>`).join("");
      return `<div style="margin:8px 0;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;font-weight:500;">${esc(item.prompt)}</p>` : ""}
        <table style="border-collapse:collapse;">${gridHtml}</table>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:6px;font-size:9pt;">
          <div><p style="font-weight:600;margin:0 0 4px;">Vodorovně</p><ol style="margin:0;padding-left:18px;list-style:none;">${across}</ol></div>
          <div><p style="font-weight:600;margin:0 0 4px;">Svisle</p><ol style="margin:0;padding-left:18px;list-style:none;">${down}</ol></div>
        </div>
      </div>`;
    }

    case "word_search": {
      const size = item.wordSearchSize ?? 12;
      const words = item.wordSearchWords ?? [];
      const seed = item.id.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
      const rand = (n: number, off = 0) => {
        const x = Math.sin(seed + off) * 10000;
        return Math.floor((x - Math.floor(x)) * n);
      };
      const grid: string[][] = Array.from({ length: size }, () => Array.from({ length: size }, () => ""));
      words.forEach((w, wi) => {
        const word = w.toUpperCase();
        const row = (wi * 2) % size;
        const col = rand(Math.max(1, size - word.length), wi);
        for (let i = 0; i < word.length && col + i < size; i++) grid[row][col + i] = word[i];
      });
      const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!grid[r][c]) grid[r][c] = alphabet[rand(26, r * size + c)];
        }
      }
      const gridHtml = grid
        .map((row) => `<tr>${row.map((ch) => `<td style="width:18px;height:18px;border:1px solid #aaa;text-align:center;font-family:monospace;font-size:9pt;">${ch}</td>`).join("")}</tr>`)
        .join("");
      return `<div style="margin:8px 0;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;font-weight:500;">${esc(item.prompt)}</p>` : ""}
        <table style="border-collapse:collapse;">${gridHtml}</table>
        <p style="font-size:9pt;margin:6px 0 0;"><b>Hledej:</b> ${words.map((w) => esc(w)).join(" · ")}</p>
      </div>`;
    }

    case "sorting": {
      const cats = item.sortingCategories ?? [];
      const its = item.sortingItems ?? [];
      const pool = its.map((it) => `<span style="display:inline-block;padding:3px 8px;margin:2px;background:#f1f5f9;border-radius:6px;font-size:9pt;">${esc(it.text)}</span>`).join("");
      const boxes = cats.map((c) =>
        `<div style="border:1px solid #ccc;border-radius:8px;padding:8px;min-height:90px;">
          <h4 style="font-size:10pt;font-weight:600;margin:0 0 4px;">${esc(c.label)}</h4>
          ${Array.from({ length: 5 }).map(() => `<div style="border-bottom:1px dotted #aaa;height:18px;margin-bottom:1px;"></div>`).join("")}
        </div>`,
      ).join("");
      return `<div style="margin:8px 0;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;font-weight:500;">${esc(item.prompt)}</p>` : ""}
        <div style="border:1px dashed #aaa;border-radius:6px;padding:6px;margin-bottom:6px;font-size:9pt;"><b>Položky:</b> ${pool}</div>
        <div style="display:grid;grid-template-columns:repeat(${Math.max(1, cats.length)},1fr);gap:8px;">${boxes}</div>
      </div>`;
    }

    case "flashcards": {
      const cards = item.flashcards ?? [];
      const cells = cards.map((c) =>
        `<div style="border:1.5px dashed #888;border-radius:8px;padding:8px;font-size:9pt;">
          <p style="font-weight:600;margin:0 0 4px;">${esc(c.front)}</p>
          <p style="color:#475569;margin:0;">${esc(c.back)}</p>
        </div>`,
      ).join("");
      return `<div style="margin:8px 0;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;font-weight:500;">${esc(item.prompt)}</p>` : ""}
        <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;">${cells}</div>
      </div>`;
    }

    case "image_label": {
      const rows = item.imageLabels ?? [];
      const dots = rows.map((r) =>
        `<div style="position:absolute;left:${r.xPercent}%;top:${r.yPercent}%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:${BRAND_INFO_ACCENT};color:#fff;font-weight:bold;font-size:10pt;text-align:center;line-height:22px;border:2px solid #fff;box-shadow:0 0 0 1px #333;">${r.number}</div>`,
      ).join("");
      const imgHtml = item.imageUrl
        ? `<div style="position:relative;display:inline-block;max-width:100%;"><img src="${esc(item.imageUrl)}" alt="${esc(item.imageAlt ?? "")}" style="max-height:260px;border:1px solid #ccc;border-radius:6px;display:block;" />${dots}</div>`
        : `<div style="width:280px;height:170px;background:#eee;display:grid;place-items:center;color:#888;font-size:9pt;border:1px dashed #aaa;border-radius:6px;">Bez obrázku</div>`;
      // Word bank — shuffled when item.imageShuffleWords !== false
      const answers = rows.map((r) => r.answer).filter(Boolean);
      const shuffle = item.imageShuffleWords !== false;
      const bank = shuffle
        ? answers
            .map((a) => ({ a, k: Math.sin((item.id.length + a.length) * 9301 + a.charCodeAt(0)) }))
            .sort((x, y) => x.k - y.k)
            .map((o) => o.a)
        : answers;
      const bankHtml = bank.length
        ? `<div style="margin:6px 0 8px;padding:6px 8px;border:1px dashed #888;border-radius:6px;font-size:10pt;background:#f8fafc;">
            <b>Nápověda — slova k použití:</b> ${bank.map(esc).join(" &nbsp;·&nbsp; ")}
          </div>`
        : "";
      const list = rows.map((r) =>
        `<li style="margin:3px 0;"><b>${r.number}.</b> <span style="display:inline-block;border-bottom:1px solid #555;min-width:55%;height:14pt;"></span></li>`,
      ).join("");
      return `<div style="margin:8px 0;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;font-weight:500;">${esc(item.prompt)}</p>` : ""}
        ${imgHtml}
        ${bankHtml}
        <ol style="margin:4px 0 0;padding-left:18px;font-size:10pt;list-style:none;">${list}</ol>
      </div>`;
    }

    case "image_hotspot": {
      const rows = item.imageHotspots ?? [];
      const dots = rows.map((r) =>
        `<div style="position:absolute;left:${r.xPercent}%;top:${r.yPercent}%;transform:translate(-50%,-50%);width:22px;height:22px;border-radius:50%;background:${BRAND_TERTIARY};color:#fff;font-weight:bold;font-size:10pt;text-align:center;line-height:22px;border:2px solid #fff;box-shadow:0 0 0 1px #333;">${r.number}</div>`,
      ).join("");
      const imgHtml = item.imageUrl
        ? `<div style="position:relative;display:inline-block;max-width:100%;"><img src="${esc(item.imageUrl)}" alt="${esc(item.imageAlt ?? "")}" style="max-height:240px;border:1px solid #ccc;border-radius:6px;display:block;" />${dots}</div>`
        : `<div style="width:280px;height:170px;background:#eee;display:grid;place-items:center;color:#888;font-size:9pt;border:1px dashed #aaa;border-radius:6px;">Bez obrázku</div>`;
      const list = rows.map((r) =>
        `<li><b>${r.number}.</b> ${esc(r.question)}</li>`,
      ).join("");
      return `<div style="margin:8px 0;">
        ${item.prompt ? `<p style="font-size:10pt;margin:0 0 6px;font-weight:500;">${esc(item.prompt)}</p>` : ""}
        ${imgHtml}
        <ol style="margin:8px 0 0;padding-left:18px;font-size:10pt;list-style:none;">${list}</ol>
      </div>`;
    }
  }

  // Pro fill_blank schovej prompt — text už je součástí blank-text
  const showPrompt = item.type !== "fill_blank";

  // Obrázek u otázky (pod prompt, před body a answer space). Typy které mají
  // vlastní rendering obrázku (image_label/image_hotspot) už returnovaly výše,
  // takže sem dojdeme jen pro typy s běžným prompt+body layoutem.
  const imageHtml = item.imageUrl
    ? `<div style="margin:6pt 0 0 18pt;"><img src="${esc(item.imageUrl)}" alt="${esc(item.imageAlt ?? "")}" style="max-height:240px;max-width:100%;border:1px solid #ccc;border-radius:6px;display:block;" /></div>`
    : "";

  return `
<div class="ws-item">
  <div class="ws-item-header">
    ${showPrompt ? `<span class="ws-item-prompt prompt">${esc(item.prompt)}</span>` : ""}
    ${pointsHtml}
  </div>
  ${imageHtml}
  ${body}
  ${renderAnswerSpace(item.answerSpace)}
  ${key ? renderInlineKey(item, key, keyShown) : ""}
</div>`;
}

function renderAnswerKey(
  variantId: string,
  keys: AnswerKeyEntry[],
  displayNumbers?: Map<number, number>,
  prompts?: Map<string, string>,
  choices?: Map<string, string[]>,
): string {
  if (!keys?.length) return "";

  const rows = keys
    .map((k) => {
      const ans = mcqKeyAnswer(k.correctAnswer, choices?.get(k.itemId));
      const num = displayNumbers?.get(k.itemNumber) ?? k.itemNumber;
      const raw = (prompts?.get(k.itemId) ?? "").trim().replace(/:\s*$/, "");
      const label = raw.length > 60 ? `${raw.slice(0, 60)}…` : raw;
      return `
<div class="ws-key-item">
  <div class="ws-key-line">${num ? `<span class="ws-key-num">${esc(String(num))}.</span> ` : ""}${label ? `<span class="ws-key-prompt">${esc(label)}</span> <span class="ws-key-arrow">→</span> ` : ""}<span class="ws-key-answer">${esc(ans)}</span></div>
  ${k.explanation ? `<div class="ws-key-explanation">${esc(k.explanation)}</div>` : ""}
</div>`;
    })
    .join("");

  return `
<div class="ws-answer-key">
  <h2>Klíč odpovědí — Varianta ${esc(variantId)}</h2>
  ${rows}
</div>`;
}

/** U výběru z možností doplní písmeno: „B) text“. Ostatní beze změny. */
export function mcqKeyAnswer(correct: string | string[], choices?: string[]): string {
  const fmt = (a: string) => {
    if (!choices?.length) return a;
    const t = String(a).trim();
    let idx = choices.findIndex((c) => c.trim() === t);
    if (idx < 0 && /^[A-Za-z]\)?$/.test(t)) {
      const li = CHOICE_LETTERS.indexOf(t[0].toUpperCase());
      if (li >= 0 && li < choices.length) idx = li;
    }
    return idx >= 0 ? `${CHOICE_LETTERS[idx]}) ${choices[idx]}` : a;
  };
  return Array.isArray(correct) ? correct.map(fmt).join(", ") : fmt(correct);
}

function renderFooter(spec: WorksheetSpec): string {
  return `<div class="ws-footer">
  Bezli · ${esc(spec.header.title)}
</div>`;
}


/** Odpovědi žáka pro psací bloky během jednoho vykreslení (jen žákovský tisk). */
let printAnswers: Record<string, unknown> | null = null;

/** Klíč u otázek během jednoho vykreslení — nastavuje se JEN pro učitelskou verzi. */
let printInlineKeys: Map<string, AnswerKeyEntry> | null = null;

/** Indexy správných možností u výběru (text i písmeno). */
function correctChoiceIndexes(correct: string | string[], choices: string[]): Set<number> {
  const out = new Set<number>();
  for (const a of Array.isArray(correct) ? correct : [correct]) {
    const t = String(a ?? "").trim();
    let idx = choices.findIndex((c) => String(c).trim() === t);
    if (idx < 0 && /^[A-Za-z]\)?$/.test(t)) {
      const li = CHOICE_LETTERS.indexOf(t[0].toUpperCase());
      if (li >= 0 && li < choices.length) idx = li;
    }
    if (idx >= 0) out.add(idx);
  }
  return out;
}

function isTrueAnswer(v: string): boolean | null {
  const t = v.trim().toLowerCase();
  if (["true", "pravda", "ano", "p", "1"].includes(t)) return true;
  if (["false", "nepravda", "ne", "n", "0"].includes(t)) return false;
  return null;
}

/** Obecný řádek odpovědi + vzorová odpověď (otevřené) + vysvětlení. */
function renderInlineKey(item: WorksheetItem, k: AnswerKeyEntry, alreadyShown: boolean): string {
  const ans = inlineKeyText(k).trim();
  const open = item.type === "short_answer" || item.type === "open_answer";
  let out = "";
  if (!alreadyShown && ans) {
    out += open
      ? `<div class="ws-inline-key ws-inline-key--model"><div class="ws-inline-key-label">Vzorová odpověď${item.points > 0 ? ` (${item.points} ${pointsLabel(item.points)})` : ""}:</div><div class="ws-inline-key-answer">${esc(ans)}</div>${k.rubric ? `<div class="ws-inline-key-expl">Hodnocení: ${esc(k.rubric)}</div>` : ""}</div>`
      : `<div class="ws-inline-key"><span class="ws-inline-key-label">Odpověď:</span> <span class="ws-inline-key-answer">${esc(item.type === "mcq" ? mcqKeyAnswer(k.correctAnswer, item.choices) : ans)}</span></div>`;
  }
  if (k.explanation) out += `<div class="ws-inline-key-expl">${esc(k.explanation)}</div>`;
  return out;
}

function inlineKeyText(k: AnswerKeyEntry): string {
  return Array.isArray(k.correctAnswer) ? k.correctAnswer.join(", ") : String(k.correctAnswer ?? "");
}

/** Napsaný text na linkách; linky navíc se doplní prázdné. */
function writtenLinesHtml(text: string, minLines: number, style: string, hMm = WRITE_LINE_HEIGHT_MM): string {
  const rows = text.split(/\n/);
  const n = Math.max(minLines, rows.length);
  return Array.from({ length: n })
    .map((_, i) => `<div class="ws-write-line" style="border-bottom:1px ${style} #999;min-height:${hMm}mm;box-sizing:border-box;font-size:11pt;white-space:pre-wrap;">${esc(rows[i] ?? "")}</div>`)
    .join("");
}

/** Třída hustoty tisku; starší listy bez pole → compact. */
export function printDensityOf(spec: Pick<WorksheetSpec, "header">): PrintDensity {
  const d = spec.header?.printDensity;
  return d === "normal" || d === "loose" ? d : "compact";
}
function densityClass(spec: Pick<WorksheetSpec, "header">): string {
  return `ws-density-${printDensityOf(spec)}`;
}

export interface WorksheetPrintOptions {
  /** Napsané odpovědi žáka (write_lines / two_boxes) — vytisknou se na linkách. */
  answers?: Record<string, unknown> | null;
  paper?: "A4";
  includeNameField?: boolean;
  /** Verze pro učitele — poznámky + klíč v odlišeném bloku na konci. */
  teacherVersion?: boolean;
  /** Poznámky pro učitele; vykreslí se jen při teacherVersion. */
  teacherNotes?: string;
  /** Kde je klíč v učitelské verzi. Výchozí „end“ = dosavadní chování. */
  answerKeyPlacement?: AnswerKeyPlacement;
}

export type AnswerKeyPlacement = "inline" | "end" | "both";

const INLINE_KEY_CSS = `
.ws-key-correct { font-weight: 700 !important; color: #166534 !important; }
.ws-choice-box--on { border: 1pt solid #1A1F2C !important; background: #DCFCE7 !important; color: #1A1F2C !important; font-size: 8pt; line-height: 3mm; text-align: center; font-weight: 700; }
.ws-key-fill { font-weight: 700; color: #1D4ED8 !important; text-decoration: underline; padding: 0 3pt; }
.ws-inline-key { margin: 3pt 0 0 18pt; font-size: 10pt; color: #1A1F2C !important; break-inside: avoid; }
.ws-inline-key--model { border: 1pt solid #166534; border-left-width: 3pt; border-radius: 3pt; padding: 4pt 6pt; background: #F0FDF4 !important; }
.ws-inline-key-label { font-weight: 700; color: #166534 !important; }
.ws-inline-key-answer { font-weight: 700; }
.ws-inline-key-expl { margin: 2pt 0 0 18pt; font-size: 8.5pt; color: #475569 !important; font-style: italic; }
`;

const TEACHER_BLOCK_CSS = `
.ws-teacher-block {
  break-before: page;
  page-break-before: always;
  margin-top: 12pt;
  border: 2pt dashed #B45309;
  background: #FFF7E6 !important;
  border-radius: 6pt;
  padding: 12pt 14pt;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.ws-teacher-banner {
  display: inline-block;
  background: #B45309 !important;
  color: #FFFFFF !important;
  font-size: 9pt;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  padding: 3pt 8pt;
  border-radius: 3pt;
  margin-bottom: 8pt;
}
.ws-teacher-block h2 { font-size: 15pt; font-weight: 700; color: #1A1F2C !important; margin: 6pt 0 6pt; }
.ws-teacher-notes { font-size: 11pt; line-height: 1.5; white-space: pre-wrap; color: #1A1F2C !important; }
.ws-teacher-notes h3 { font-size: 12pt; font-weight: 700; margin: 8pt 0 2pt; }
body.ws-preview-paginated .ws-teacher-block { break-before: auto !important; page-break-before: auto !important; }
.ws-teacher-block .ws-answer-key { break-before: auto !important; page-break-before: auto !important; margin-top: 10pt; }
`;

function renderTeacherNotesHtml(notes: string): string {
  // "## Nadpis" → h3, zbytek jako předformátovaný text.
  return notes
    .split(/\n/)
    .map((line) => {
      const m = line.match(/^#{1,3}\s+(.*)$/);
      return m ? `<h3>${esc(m[1])}</h3>` : esc(line);
    })
    .join("\n")
    .replace(/<\/h3>\n/g, "</h3>");
}

function renderTeacherBlock(notes: string | undefined, answerKeyHtml: string): string {
  const hasNotes = !!notes && notes.trim().length > 0;
  return `
<div class="ws-teacher-block">
  <div class="ws-teacher-banner">Verze pro učitele · nedávat žákům</div>
  <h2>Poznámky pro učitele</h2>
  <div class="ws-teacher-notes">${hasNotes ? renderTeacherNotesHtml(notes!.trim()) : "<em>Bez poznámek.</em>"}</div>
  ${answerKeyHtml}
</div>`;
}

/**
 * Render a single variant of WorksheetSpec to a complete HTML document for print.
 */
export function renderWorksheetVariantHtml(
  spec: WorksheetSpec,
  variantId: string,
  options?: WorksheetPrintOptions,
): string {
  const variant = spec.variants.find((v) => v.variantId === variantId);
  if (!variant) throw new Error(`Variant "${variantId}" not found`);

  // Override name field if requested
  const specCopy: WorksheetSpec = options?.includeNameField !== undefined
    ? { ...spec, header: { ...spec.header, studentNameField: options.includeNameField } }
    : spec;

  const css = buildWorksheetCss();
  const header = renderHeader(specCopy, variant);
  const showPointsEffective = specCopy.renderConfig.showPoints && specCopy.renderConfig.pointsEnabled !== false;
  const displayNumbers = computeDisplayNumbers(variant.items);
  printAnswers = options?.answers ?? null;
  const placement: AnswerKeyPlacement = options?.answerKeyPlacement ?? "end";
  const inlineKey = !!options?.teacherVersion && placement !== "end";
  printInlineKeys = inlineKey
    ? new Map((spec.answerKeys[variantId] ?? []).map((k) => [k.itemId, k]))
    : null;
  let items: string;
  try {
    items = variant.items
      .map((it) => renderItem(it, showPointsEffective, displayNumbers.get(it.itemNumber)))
      .join("\n");
  } finally {
    printAnswers = null;
    printInlineKeys = null;
  }
  const keyAtEnd = !(options?.teacherVersion && placement === "inline");
  const rawKey = keyAtEnd && (specCopy.renderConfig.includeAnswerKey || options?.teacherVersion)
    ? renderAnswerKey(variantId, spec.answerKeys[variantId] ?? [], displayNumbers, new Map((spec.variants.find((v) => v.variantId === variantId)?.items ?? []).map((it) => [it.id, it.prompt ?? ""])), new Map((spec.variants.find((v) => v.variantId === variantId)?.items ?? []).filter((it) => it.type === "mcq" && it.choices?.length).map((it) => [it.id, it.choices as string[]])))
    : "";
  const answerKey = options?.teacherVersion
    ? renderTeacherBlock(options.teacherNotes, rawKey)
    : rawKey;

  return `<!DOCTYPE html>
<html lang="cs">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(worksheetDocumentTitle(specCopy.header.title, specCopy.header.worksheetMode, specCopy.header.variantLabel))}</title>
<style>${css}${options?.teacherVersion ? TEACHER_BLOCK_CSS : ""}${inlineKey ? INLINE_KEY_CSS : ""}</style>
</head>
<body>

<div class="ws-page ${densityClass(specCopy)}">
  <div class="ws-content">
${header}

<div class="ws-items">
${items}
</div>

${answerKey}
  </div>
</div>

</body>
</html>`;
}

/**
 * Render variant content as a fragment (no <html>/<head>/<body>).
 * Returns separate styleTag + bodyHtml so it can be injected safely
 * into an existing DOM node (e.g. a div for html2canvas/html2pdf).
 */
export function renderWorksheetVariantFragment(
  spec: WorksheetSpec,
  variantId: string,
  options?: WorksheetPrintOptions,
): { styleTag: string; bodyHtml: string; documentTitle: string } {
  const variant = spec.variants.find((v) => v.variantId === variantId);
  if (!variant) throw new Error(`Variant "${variantId}" not found`);

  const specCopy: WorksheetSpec = options?.includeNameField !== undefined
    ? { ...spec, header: { ...spec.header, studentNameField: options.includeNameField } }
    : spec;

  const css = buildWorksheetCss();
  const header = renderHeader(specCopy, variant);
  const showPointsEffective = specCopy.renderConfig.showPoints && specCopy.renderConfig.pointsEnabled !== false;
  const displayNumbers = computeDisplayNumbers(variant.items);
  const items = variant.items
    .map((it) => renderItem(it, showPointsEffective, displayNumbers.get(it.itemNumber)))
    .join("\n");
  const answerKey = specCopy.renderConfig.includeAnswerKey
    ? renderAnswerKey(variantId, spec.answerKeys[variantId] ?? [], displayNumbers, new Map((spec.variants.find((v) => v.variantId === variantId)?.items ?? []).map((it) => [it.id, it.prompt ?? ""])), new Map((spec.variants.find((v) => v.variantId === variantId)?.items ?? []).filter((it) => it.type === "mcq" && it.choices?.length).map((it) => [it.id, it.choices as string[]])))
    : "";

  const bodyHtml = `
<div class="ws-page ${densityClass(specCopy)}">
  <div class="ws-content">
${header}

<div class="ws-items">
${items}
</div>

${answerKey}
  </div>
</div>`;

  return {
    styleTag: `<style>${css}</style>`,
    bodyHtml,
    documentTitle: `${esc(specCopy.header.title)}${specCopy.header.variantLabel ? ` — ${esc(specCopy.header.variantLabel)}` : ""}`,
  };
}

/**
 * Render ALL variants into separate HTML documents.
 */
export function renderAllVariants(
  spec: WorksheetSpec,
  options?: WorksheetPrintOptions,
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const v of spec.variants) {
    result[v.variantId] = renderWorksheetVariantHtml(spec, v.variantId, options);
  }
  return result;
}

// ────────────────── Exported Spec for JSON consumption ──────────────────

export const WORKSHEET_PRINT_SPEC = {
  printCss: "buildWorksheetCss() — @page A4, system fonts, break-inside:avoid per item, AAA contrast",
  printHtml: "renderWorksheetVariantHtml() — full <!DOCTYPE html> with header, items, answer spaces, optional answer key",
  paginationRules: [...WORKSHEET_PAGINATION_RULES],
  paperConfig: {
    format: "A4",
    widthMm: 210,
    heightMm: 297,
    orientation: "portrait",
    marginMm: { top: 18, right: 16, bottom: 22, left: 16 },
    contentWidthMm: 178,
  },
  fonts: "system-ui (Segoe UI, -apple-system, Helvetica Neue, Arial) — no CDN",
  contrast: "body #1e293b on #fff, headings #0f172a, muted #475569 — AAA print",
} as const;
