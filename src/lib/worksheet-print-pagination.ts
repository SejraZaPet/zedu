export interface WorksheetPrintPageLayout {
  itemIds: string[];
  hasOversizedItem: boolean;
  usedMm: number;
}

export interface WorksheetPrintPaginationResult {
  pages: WorksheetPrintPageLayout[];
  /** Skutečná výška tiskového bloku včetně spodní mezery. */
  itemHeightsMm: Record<string, number>;
}

/**
 * Jediný pagination algoritmus pro tisk, PDF náhled i živé plátno editoru.
 *
 * Funkce je záměrně samostatná (bez odkazů na proměnné modulu): buildPrintHtml
 * vloží její zkompilovaný kód do tiskového iframe pomocí Function.toString().
 * Pracuje výhradně nad HTML/CSS z worksheet-print-renderer.
 */
export function paginateWorksheetPrintDocument(doc: Document): WorksheetPrintPaginationResult {
  var pxPerMm = 96 / 25.4;
  var reserveMm = 3;
  var sourcePage = doc.querySelector(".ws-page") as HTMLElement | null;
  var sourceContent = sourcePage && sourcePage.querySelector(":scope > .ws-content") as HTMLElement | null;
  var sourceItems = sourceContent && sourceContent.querySelector(":scope > .ws-items") as HTMLElement | null;
  if (!sourcePage || !sourceContent || !sourceItems) throw new Error("Missing worksheet page");

  doc.body.classList.add("ws-preview-paginated");
  var items = Array.from(sourceItems.children) as HTMLElement[];
  var itemHeightsMm: Record<string, number> = {};

  // Okraj uvnitř .ws-block nemusí být součástí jeho getBoundingClientRect().
  // Nulová značka za blokem změří skutečný prostor včetně spodní mezery.
  items.forEach(function (item) {
    var marker = doc.createElement("div");
    marker.setAttribute("aria-hidden", "true");
    marker.style.cssText = "display:block;height:0;margin:0;padding:0;border:0;";
    item.parentNode.insertBefore(marker, item.nextSibling);
    var height = marker.getBoundingClientRect().top - item.getBoundingClientRect().top;
    marker.remove();
    var id = item.getAttribute("data-ws-id");
    if (id) itemHeightsMm[id] = height / pxPerMm;
  });

  sourceItems.replaceChildren();
  var pageHeight = sourceContent.clientHeight;

  function makePage(afterPage: HTMLElement) {
    var page = doc.createElement("div");
    page.className = sourcePage.className.replace(/\bws-page--overflow\b/g, "").trim();
    var content = doc.createElement("div");
    content.className = "ws-content";
    var list = doc.createElement("div");
    list.className = "ws-items";
    content.appendChild(list);
    page.appendChild(content);
    afterPage.parentNode.insertBefore(page, afterPage.nextSibling);
    return { page: page, content: content, list: list };
  }

  var reserve = reserveMm * pxPerMm;
  var limit = pageHeight - reserve;
  var current = { page: sourcePage, content: sourceContent, list: sourceItems };

  function used() {
    var last = current.list.lastElementChild as HTMLElement | null;
    if (!last) return 0;
    return last.getBoundingClientRect().bottom - current.content.getBoundingClientRect().top;
  }

  // Nadpis se drží pouze s PRVNÍM následujícím blokem. Další blok je už
  // samostatná skupina, takže se do přesouvaného celku nic nenabaluje.
  var groups: HTMLElement[][] = [];
  var pending: HTMLElement[] = [];
  items.forEach(function (item) {
    pending.push(item);
    if (!item.hasAttribute("data-ws-keep-next")) {
      groups.push(pending);
      pending = [];
    }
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
    if (used() > limit + 1) current.page.classList.add("ws-page--overflow");
  });

  // Poznámky učitele / klíč: nová poslední strana, dlouhý klíč po řádcích.
  var tail = sourceContent.querySelector(":scope > .ws-teacher-block") || sourceContent.querySelector(":scope > .ws-answer-key");
  if (tail) {
    tail.parentNode.removeChild(tail);
    var keyBox = tail.classList.contains("ws-answer-key") ? tail : tail.querySelector(".ws-answer-key");
    var rows = keyBox ? Array.from(keyBox.querySelectorAll(":scope > .ws-key-item")) : [];
    rows.forEach(function (row) { keyBox.removeChild(row); });
    current = makePage(current.page);
    current.content.appendChild(tail);
    var target = keyBox || tail;
    rows.forEach(function (row) {
      target.appendChild(row);
      var rowUsed = row.getBoundingClientRect().bottom - current.content.getBoundingClientRect().top;
      if (rowUsed > pageHeight + 1 && target.children.length > 1) {
        target.removeChild(row);
        current = makePage(current.page);
        var cont = doc.createElement("div");
        cont.className = target.className + " ws-key-continued";
        current.content.appendChild(cont);
        target = cont;
        target.appendChild(row);
      }
    });
  }

  var pages = Array.from(doc.querySelectorAll(".ws-page")) as HTMLElement[];
  // Zalomení na úplném konci zůstane v editoru na předchozí straně, ale
  // samo o sobě nikdy nevytvoří prázdnou tiskovou stranu.
  if (pages.length > 1) {
    var trailing = pages[pages.length - 1];
    var trailingList = trailing.querySelector(".ws-items");
    var trailingChildren = trailingList ? Array.from(trailingList.children) : [];
    if (trailingChildren.length > 0 && trailingChildren.every(function (child) { return child.getAttribute("data-ws-type") === "page_break"; })) {
      var previousList = pages[pages.length - 2].querySelector(".ws-items");
      trailingChildren.forEach(function (child) { previousList.appendChild(child); });
      trailing.parentNode.removeChild(trailing);
      pages = Array.from(doc.querySelectorAll(".ws-page")) as HTMLElement[];
    }
  }
  pages.forEach(function (page) {
    var list = page.querySelector(".ws-items");
    var hasContent = page.querySelector(".ws-header, .ws-title-block, .ws-teacher-block, .ws-answer-key") ||
      (list && Array.from(list.children).some(function (child) { return child.getAttribute("data-ws-type") !== "page_break"; }));
    if (!hasContent && pages.length > 1) page.parentNode.removeChild(page);
  });

  pages = Array.from(doc.querySelectorAll(".ws-page")) as HTMLElement[];
  var result: WorksheetPrintPaginationResult = { pages: [], itemHeightsMm: itemHeightsMm };
  pages.forEach(function (page, index) {
    page.classList.toggle("ws-page--last", index === pages.length - 1);
    var list = page.querySelector(".ws-items");
    var last = list && list.lastElementChild as HTMLElement | null;
    var content = page.querySelector(".ws-content") as HTMLElement;
    var usedMm = last ? (last.getBoundingClientRect().bottom - content.getBoundingClientRect().top) / pxPerMm : 0;
    result.pages.push({
      itemIds: list ? Array.from(list.children).map(function (item) { return item.getAttribute("data-ws-id") || ""; }).filter(Boolean) : [],
      hasOversizedItem: page.classList.contains("ws-page--overflow"),
      usedMm: usedMm,
    });
    var end = doc.createElement("div");
    end.className = "ws-page-end";
    end.setAttribute("aria-hidden", "true");
    end.textContent = "Konec strany " + (index + 1) + " z " + pages.length +
      (page.classList.contains("ws-page--overflow") ? " · obsah je delší než strana" : "");
    page.appendChild(end);
  });
  doc.body.dataset.wsPageCount = String(pages.length);
  doc.body.dataset.wsPageLayout = JSON.stringify(result);
  return result;
}

/** Vloží do stejného tiskového HTML stejný algoritmus používaný editorem. */
export function withWorksheetPrintPagination(html: string): string {
  const script = `<script>
window.addEventListener("load", async function () {
  document.body.dataset.wsRenderState = "loading";
  try {
    if (document.fonts) await document.fonts.ready;
    var paginate = ${paginateWorksheetPrintDocument.toString()};
    paginate(document);
    document.body.dataset.wsRenderState = "ready";
  } catch (_) {
    document.body.dataset.wsRenderState = "error";
  }
});
</script>`;
  return html.replace("</body>", script + "\n</body>");
}
