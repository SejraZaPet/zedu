import { worksheetDocumentTitle } from "@/lib/worksheet-kinds";
/**
 * Export pracovního listu do PDF přes nativní browser print engine.
 *
 * Strategie: vygenerujeme kompletní HTML dokument s vloženým QR kódem,
 * otevřeme nové okno a spustíme window.print(). Uživatel pak v print
 * dialogu zvolí "Uložit jako PDF" nebo Tisk.
 *
 * Výhody oproti html2pdf/html2canvas:
 *   - nativní render zvládá moderní CSS (flex, gap, color, font-size)
 *   - žádná omezení html2canvas
 *   - žádné serverové závislosti
 */

import QRCode from "qrcode";
import { renderWorksheetVariantHtml } from "./worksheet-print-renderer";
import type { WorksheetSpec } from "./worksheet-spec";

export interface PdfExportOptions {
  worksheetId: string;
  variantId?: string;
  includeAnswerKey?: boolean;
  includeNameField?: boolean;
  /** Verze pro učitele: připojí poznámky + klíč v odlišeném rámečku. */
  teacherVersion?: boolean;
  /** Poznámky pro učitele — použijí se POUZE při teacherVersion. */
  teacherNotes?: string;
  /** Umístění klíče v učitelské verzi (výchozí „end“ = dosavadní chování). */
  answerKeyPlacement?: "inline" | "end" | "both";
  /** Base URL for student link (default: window.location.origin). */
  baseUrl?: string;
  /** Napsané odpovědi žáka (jen žákovská verze) — vytisknou se na linkách. */
  answers?: Record<string, unknown> | null;
  /** Cesta (bez originu) pro QR odkaz — např. úkol místo samostatného listu. */
  qrPath?: string;
}

/**
 * Vygeneruje kompletní HTML dokument pro tisk (s QR v hlavičce).
 */
async function buildPrintHtml(
  spec: WorksheetSpec,
  options: PdfExportOptions,
  preview = false,
): Promise<string> {
  const variantId = options.variantId ?? spec.variants[0]?.variantId ?? "A";
  const baseUrl =
    options.baseUrl ??
    (typeof window !== "undefined" ? window.location.origin : "https://bezli.cz");
  const studentUrl = `${baseUrl}${options.qrPath ?? `/student/pracovni-list/${options.worksheetId}`}`;

  const specWithConfig: WorksheetSpec = {
    ...spec,
    renderConfig: {
      ...spec.renderConfig,
      includeAnswerKey: !!options.includeAnswerKey,
    },
  };

  const baseHtml = renderWorksheetVariantHtml(specWithConfig, variantId, {
    includeNameField: options.includeNameField,
    teacherVersion: !!options.teacherVersion,
    teacherNotes: options.teacherVersion ? options.teacherNotes : undefined,
    answerKeyPlacement: options.teacherVersion ? options.answerKeyPlacement : undefined,
    answers: options.teacherVersion ? null : options.answers ?? null,
  });

  const qrDataUrl = await QRCode.toDataURL(studentUrl, {
    margin: 1,
    width: 220,
    errorCorrectionLevel: "M",
  });

  const qrBlock = `
<div class="ws-qr-wrap">
  <img src="${qrDataUrl}" alt="QR online verze" />
  <div class="ws-qr-label">Pokračuj online →<br/>bezli.cz</div>
</div>`;

  // Explicitní místo mimo title-block: regex přes vnořené divy vkládal QR
  // dovnitř názvu, rozbíjel tabulkové záhlaví a nadhodnocoval jeho výšku.
  const htmlWithQr = baseHtml.replace("<!--ws-header-qr-->", qrBlock);

  if (!preview) return htmlWithQr;

  const previewScript = `<script>
window.addEventListener("load", async function () {
  document.body.dataset.wsRenderState = "loading";
  try {
  // Rozdělovat až po finálních rozměrech obrázků a písma.
  if (document.fonts) await document.fonts.ready;
  var sourcePage = document.querySelector(".ws-page");
  var sourceContent = sourcePage && sourcePage.querySelector(":scope > .ws-content");
  var sourceItems = sourceContent && sourceContent.querySelector(":scope > .ws-items");
  if (!sourcePage || !sourceContent || !sourceItems) throw new Error("Missing worksheet page");

  document.body.classList.add("ws-preview-paginated");
  var items = Array.from(sourceItems.children);
  sourceItems.replaceChildren();
  var pageHeight = sourceContent.clientHeight;

  function makePage(afterPage) {
    var page = document.createElement("div");
    page.className = sourcePage.className;
    var content = document.createElement("div");
    content.className = "ws-content";
    var list = document.createElement("div");
    list.className = "ws-items";
    content.appendChild(list);
    page.appendChild(content);
    afterPage.parentNode.insertBefore(page, afterPage.nextSibling);
    return { page: page, content: content, list: list };
  }

  // Rezerva 3 mm: tisk počítá písmo o pár bodů jinak než obrazovka,
  // bez rezervy by poslední řádek pro psaní přetekl na prázdnou stranu.
  var reserve = 3 * 96 / 25.4;
  var limit = pageHeight - reserve;
  var current = { page: sourcePage, content: sourceContent, list: sourceItems };
  function used() {
    var last = current.list.lastElementChild;
    if (!last) return 0;
    return last.getBoundingClientRect().bottom - current.content.getBoundingClientRect().top;
  }
  // Skupiny: nadpis (data-ws-keep-next) se vždy bere s následujícím blokem.
  var groups = [];
  var pending = [];
  items.forEach(function (item) {
    pending.push(item);
    if (!item.hasAttribute("data-ws-keep-next")) { groups.push(pending); pending = []; }
  });
  if (pending.length) groups.push(pending);
  groups.forEach(function (group) {
    var first = group[0];
    var forceNew = first.hasAttribute("data-ws-new-page");
    if (forceNew && current.list.children.length > 0) current = makePage(current.page);
    group.forEach(function (el) { current.list.appendChild(el); });
    if (used() > limit + 1 && current.list.children.length > group.length) {
      group.forEach(function (el) { current.list.removeChild(el); });
      current = makePage(current.page);
      group.forEach(function (el) { current.list.appendChild(el); });
    }
    // Celek delší než strana: nadpis zůstane s prvním blokem, další bloky skupiny se nepřesouvají.
    if (used() > limit + 1) current.page.classList.add("ws-page--overflow");
  });
  // Zalomení stránky na úplném konci nesmí vytvořit prázdnou stranu.
  // Blok učitele / klíč: vždy na novou poslední stránku, dlouhý klíč dělit po řádcích.
  var tail = sourceContent.querySelector(":scope > .ws-teacher-block") || sourceContent.querySelector(":scope > .ws-answer-key");
  if (tail) {
    tail.parentNode.removeChild(tail);
    var keyBox = tail.classList.contains("ws-answer-key") ? tail : tail.querySelector(".ws-answer-key");
    var rows = keyBox ? Array.from(keyBox.querySelectorAll(":scope > .ws-key-item")) : [];
    rows.forEach(function (r) { keyBox.removeChild(r); });
    current = makePage(current.page);
    current.content.appendChild(tail);
    var target = keyBox || tail;
    rows.forEach(function (r) {
      target.appendChild(r);
      var used = r.getBoundingClientRect().bottom - current.content.getBoundingClientRect().top;
      if (used > pageHeight + 1 && target.children.length > 1) {
        target.removeChild(r);
        current = makePage(current.page);
        var cont = document.createElement("div");
        cont.className = target.className + " ws-key-continued";
        current.content.appendChild(cont);
        target = cont;
        target.appendChild(r);
      }
    });
  }
  var pages = Array.from(document.querySelectorAll(".ws-page"));
  pages.forEach(function (pg) {
    var list = pg.querySelector(".ws-items");
    var hasContent = pg.querySelector(".ws-header, .ws-title-block, .ws-teacher-block, .ws-answer-key") ||
      (list && Array.from(list.children).some(function (c) { return c.getAttribute("data-ws-type") !== "page_break"; }));
    if (!hasContent && pages.length > 1) pg.parentNode.removeChild(pg);
  });
  pages = Array.from(document.querySelectorAll(".ws-page"));
  pages.forEach(function (pg, i) {
    pg.classList.toggle("ws-page--last", i === pages.length - 1);
    var end = document.createElement("div");
    end.className = "ws-page-end";
    end.setAttribute("aria-hidden", "true");
    end.textContent = "Konec strany " + (i + 1) + " z " + pages.length +
      (pg.classList.contains("ws-page--overflow") ? " · obsah je delší než strana" : "");
    pg.appendChild(end);
  });
  document.body.dataset.wsPageCount = String(pages.length);
  document.body.dataset.wsRenderState = "ready";
  } catch (_) { document.body.dataset.wsRenderState = "error"; }
});
</script>`;

  return htmlWithQr.replace("</body>", previewScript + "\n</body>");
}

/**
 * Otevře nové okno s pracovním listem a spustí print dialog.
 * Browser pak nabídne uživateli volbu "Uložit jako PDF" nebo Tisk.
 *
 * Signatura zachována kvůli zpětné kompatibilitě — interně ale nyní
 * používáme window.print() místo html2pdf.
 */
export async function downloadWorksheetPdf(
  spec: WorksheetSpec,
  options: PdfExportOptions,
): Promise<void> {
  // Tiskneme STEJNÝ dokument jako náhled (včetně rozdělení na stránky),
  // a to přes skrytý iframe v aktuální stránce — ne přes pop-up okno.
  // Pop-up okno sdílelo s aplikací jedno vlákno: dokud v něm visel
  // tiskový dialog (nebo zůstalo otevřené za aplikací), aplikace nereagovala.
  const html = await buildPrintHtml(spec, options, true);

  document.querySelectorAll("iframe[data-ws-print-frame]").forEach((el) => el.remove());

  const iframe = document.createElement("iframe");
  iframe.setAttribute("data-ws-print-frame", "true");
  iframe.setAttribute("aria-hidden", "true");
  iframe.tabIndex = -1;
  Object.assign(iframe.style, {
    position: "fixed",
    right: "0",
    bottom: "0",
    width: "210mm",
    height: "297mm",
    border: "0",
    opacity: "0",
    pointerEvents: "none",
    zIndex: "-1",
  } as Partial<CSSStyleDeclaration>);

  // Název souboru při „Uložit jako PDF“ bere prohlížeč z titulku stránky.
  const prevTitle = document.title;
  document.title = worksheetDocumentTitle(spec.header.title, spec.header.worksheetMode, spec.header.variantLabel);
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    document.title = prevTitle;
    iframe.remove();
  };

  await new Promise<void>((resolve, reject) => {
    iframe.onload = () => resolve();
    iframe.onerror = () => reject(new Error("Nepodařilo se připravit tisk."));
    iframe.srcdoc = html;
    document.body.appendChild(iframe);
  });

  const win = iframe.contentWindow;
  if (!win) {
    cleanup();
    throw new Error("Nepodařilo se připravit tisk.");
  }

  // Počkat na obrázky a dokončení rozdělení stránek (běží v load handleru).
  // Tisknout až po rozdělení: nerozdělený dokument tiskne jinak než náhled.
  const started = Date.now();
  while (Date.now() - started < 8000) {
    const state = iframe.contentDocument?.body?.dataset.wsRenderState;
    if (state === "ready" || state === "error") break;
    await new Promise((r) => setTimeout(r, 100));
  }

  win.addEventListener("afterprint", () => setTimeout(cleanup, 100), { once: true });
  try {
    win.focus();
    win.print();
  } catch (e) {
    console.error("[PDF] print() failed:", e);
    cleanup();
    throw e;
  }
  // Pojistka, kdyby prohlížeč afterprint nevyvolal.
  setTimeout(cleanup, 60_000);
}

/**
 * Pro náhled v editoru — vrátí blob URL s HTML dokumentem (s QR).
 * Iframe `src={url}` zobrazí "papírový" náhled díky @media screen pravidlům.
 */
export async function buildWorksheetPdfBlobUrl(
  spec: WorksheetSpec,
  options: PdfExportOptions,
): Promise<string> {
  const html = await buildPrintHtml(spec, options, true);
  const blob = new Blob([html], { type: "text/html" });
  return URL.createObjectURL(blob);
}

/**
 * Žákovská verze: vždy BEZ klíče odpovědí a BEZ poznámek pro učitele.
 * Klíče se ze specifikace odstraní ještě před vykreslením, takže se do HTML
 * nemohou dostat ani omylem.
 */
export function toStudentPrintSpec(spec: WorksheetSpec): WorksheetSpec {
  return {
    ...spec,
    answerKeys: {},
    renderConfig: { ...spec.renderConfig, includeAnswerKey: false },
  };
}

export async function buildStudentWorksheetHtml(
  spec: WorksheetSpec,
  worksheetId: string,
  answers?: Record<string, unknown> | null,
): Promise<string> {
  return buildPrintHtml(toStudentPrintSpec(spec), {
    worksheetId,
    answers: answers ?? null,
    includeAnswerKey: false,
    includeNameField: true,
    teacherVersion: false,
    teacherNotes: undefined,
  }, true);
}

/** Tisk / uložení do PDF pro žáka (prohlížeč nabídne „Uložit jako PDF"). */
export async function printStudentWorksheet(
  spec: WorksheetSpec,
  worksheetId: string,
  answers?: Record<string, unknown> | null,
  qrPath?: string,
): Promise<void> {
  return downloadWorksheetPdf(toStudentPrintSpec(spec), {
    worksheetId,
    qrPath,
    answers: answers ?? null,
    includeAnswerKey: false,
    includeNameField: true,
    teacherVersion: false,
    teacherNotes: undefined,
  });
}
