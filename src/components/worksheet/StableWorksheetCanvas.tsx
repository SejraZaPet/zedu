import { Component, type ReactNode } from "react";
import type { WorksheetItem } from "@/lib/worksheet-spec";
import type { WorksheetEditorPage } from "@/lib/worksheet-editor-pagination";

interface Props {
  pages: WorksheetEditorPage[];
  renderHeader: () => ReactNode;
  renderItem: (item: WorksheetItem) => ReactNode;
  renderEmpty: () => ReactNode;
}
interface EditingSnapshot {
  element: HTMLElement;
  inputSelection?: [number | null, number | null, "forward" | "backward" | "none" | null];
  ranges: Range[];
}

/** Boundaries are siblings, never parents of items: React identity survives repagination. */
export class StableWorksheetCanvas extends Component<Props> {
  private root: HTMLDivElement | null = null;
  private observer: ResizeObserver | null = null;

  componentDidMount() {
    this.updatePageSpace();
    if (typeof ResizeObserver !== "undefined") {
      this.observer = new ResizeObserver(() => this.updatePageSpace());
      this.observeSegments();
    }
  }

  getSnapshotBeforeUpdate(): EditingSnapshot | null {
    const element = document.activeElement;
    if (!(element instanceof HTMLElement) || element === document.body) return null;
    const selection = document.getSelection();
    const ranges: Range[] = [];
    if (selection && element.isContentEditable) {
      for (let i = 0; i < selection.rangeCount; i++) ranges.push(selection.getRangeAt(i).cloneRange());
    }
    return {
      element,
      inputSelection: element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
        ? [element.selectionStart, element.selectionEnd, element.selectionDirection] : undefined,
      ranges,
    };
  }

  componentDidUpdate(_props: Props, _state: unknown, snapshot: EditingSnapshot | null) {
    this.updatePageSpace();
    this.observeSegments();
    if (!snapshot?.element.isConnected) return;
    const { element, inputSelection, ranges } = snapshot;
    if (document.activeElement !== element) element.focus({ preventScroll: true });
    if (inputSelection && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
      const [start, end, direction] = inputSelection;
      if (start !== null && end !== null) element.setSelectionRange(start, end, direction ?? undefined);
    }
    if (ranges.length) {
      const selection = document.getSelection();
      selection?.removeAllRanges();
      ranges.forEach((range) => selection?.addRange(range));
    }
  }

  componentWillUnmount() { this.observer?.disconnect(); }

  private observeSegments() {
    this.observer?.disconnect();
    this.root?.querySelectorAll<HTMLElement>(".worksheet-a4-segment:not(.worksheet-a4-end)")
      .forEach((node) => this.observer?.observe(node));
  }

  // Fills visible paper to A4, never decides page membership (print renderer does).
  private updatePageSpace() {
    if (!this.root) return;
    let start: HTMLElement | null = null;
    for (const segment of Array.from(this.root.children)) {
      if (!(segment instanceof HTMLElement)) continue;
      if (segment.classList.contains("worksheet-a4-start")) start = segment;
      if (segment.classList.contains("worksheet-a4-end") && start) {
        const used = segment.offsetTop - start.offsetTop;
        const remaining = Math.max(0, 297 * 96 / 25.4 - used);
        segment.style.setProperty("--ws-page-remainder", `${remaining}px`);
      }
    }
  }

  render() {
    const nodes: ReactNode[] = [];
    this.props.pages.forEach((page, pageIndex) => {
      nodes.push(<div key={`page-start-${pageIndex}`} data-page-start={pageIndex + 1}
        className="worksheet-a4-segment worksheet-a4-start">
        {pageIndex === 0 ? this.props.renderHeader() : null}
      </div>);
      page.items.forEach((item) => nodes.push(
        <div key={item.id} data-editor-item-id={item.id} data-editor-page={pageIndex + 1}
          className="worksheet-a4-segment worksheet-a4-item">{this.props.renderItem(item)}</div>,
      ));
      if (!page.items.length) nodes.push(<div key={`page-empty-${pageIndex}`} className="worksheet-a4-segment">{this.props.renderEmpty()}</div>);
      nodes.push(<div key={`page-end-${pageIndex}`} className="worksheet-a4-segment worksheet-a4-end" data-page-end={pageIndex + 1}>
        {page.hasOversizedItem && <div className="text-xs text-destructive">Tato položka přesahuje jednu tiskovou stranu.</div>}
        <span className="worksheet-page-number">Konec strany {pageIndex + 1} z {this.props.pages.length}</span>
      </div>);
    });
    return <div ref={(node) => { this.root = node; }} className="worksheet-stable-canvas mx-auto w-full min-[1100px]:w-max">{nodes}</div>;
  }
}
