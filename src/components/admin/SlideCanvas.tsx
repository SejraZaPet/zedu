import { isHeroBannerSlide } from "@/lib/hero-banner-slide";
import { useRef, useState, useEffect, useCallback } from "react";
import { ArrowUp, ArrowDown, Trash2, ImageIcon, GripVertical, Move, RotateCw, Video as VideoIcon, Music } from "lucide-react";
import { LessonBlock, CALLOUT_STYLES } from "@/components/LessonBlockRenderer";
import type { Block } from "@/lib/textbook-config";
import { MediaPickerDialog } from "@/components/media/MediaPickerDialog";
import DOMPurify from "dompurify";
import ShapeRenderer from "@/components/blocks/ShapeRenderer";
import ActivitySpecPreview from "@/components/presentation/ActivitySpecPreview";
import SlideDrawingLayer, { type DrawingStroke } from "@/components/admin/SlideDrawingLayer";
import { READABLE_SCALE_FLOOR } from "@/lib/blocks-to-slides";
import { combinedProjectorFontScale } from "@/lib/projector-font-scale";

import { STAGE_W, STAGE_H } from "@/lib/slide-stage";
import { fitCardGrid } from "@/lib/slide-card-grid-fit";
import { getPresentationTheme, themeStageStyle } from "@/lib/presentation-themes";
import { getSlideIcon } from "@/lib/slide-icons";
import {
  applyFrameDrag,
  clampBlockFrame,
  getBlockFrame,
  getBlockRotation,
  getGroupChildren,
  normalizeRotation,
  snapFrame,
  snapFrameToGrid,
  EMPTY_GUIDES,
  type BlockFrame,
  type FrameHandle,
  type SnapGuides,
} from "@/lib/block-frame";


import {
  slideBackgroundOverrideStyle,

  slideTextStyle,
} from "@/lib/slide-typography";
import { gradientCss } from "@/lib/slide-gradient";
import { getActivitySlideAppearance } from "@/lib/activity-slide-appearance";
import { blockContrastClass, headlineColorsForBackground, headlineTextStyle, resolveSlideIsDark } from "@/lib/slide-contrast";
import { blockBackgroundSlideColor, blockBackgroundStyle } from "@/lib/block-backgrounds";
import { getGroupChildHeight } from "@/lib/slide-groups";
import { slideTransitionMatchKey } from "@/lib/slide-transitions";
import SlideBlockAnimationView from "@/components/presentation/editor/SlideBlockAnimationView";
import { slideClickAnimations } from "@/lib/slide-block-animations";


const BLOCK_PLACEHOLDER = "Klikni pro psaní…";



export type SlideLayout =
  | "full"
  | "two-cols"
  | "three-cols"
  | "img-left"
  | "img-right"
  | "title-only";

export const SLIDE_LAYOUTS: { value: SlideLayout; label: string }[] = [
  { value: "full", label: "Celá šířka" },
  { value: "two-cols", label: "Dva sloupce" },
  { value: "three-cols", label: "Tři sloupce" },
  { value: "img-left", label: "Obrázek vlevo" },
  { value: "img-right", label: "Obrázek vpravo" },
  { value: "title-only", label: "Pouze nadpis" },
];

export { STAGE_W, STAGE_H } from "@/lib/slide-stage";

interface BodyProps {
  slide: any;
  /** Vizuální téma prezentace; když chybí, bere se ze slidu. */
  themeId?: string;
  editable?: boolean;
  darkMode?: boolean;
  /** Soukromý učitelský/editorový náhled řešení; projekce a žák vždy false. */
  showCorrectAnswers?: boolean;
  revealStep?: number;
  /** Editor: 0 = klidná úprava; vyšší číslo spustí nový náhled. */
  animationPreviewKey?: number;
  /** Projekce/telefon: počet odhalených klikacích skupin. Bez hodnoty je všechen obsah vidět. */
  animationRevealCount?: number;
  /** Vypnutí pro tisk, PDF a miniatury. Výchozí je true mimo editor. */
  animateBlocks?: boolean;
  /** Relační A+/A− v procentech; násobí vlastní fontScale snímku. */
  projectorFontScale?: number;
  /** Přeplněný obsah se na projekci posouvá místo dalšího zmenšování. */
  allowContentScroll?: boolean;
  contentScrollTop?: number;
  onContentScroll?: React.UIEventHandler<HTMLDivElement>;
  onChangeHeadline?: (v: string) => void;
  onChangeBlock?: (blockId: string, patch: Partial<Block> | ((b: Block) => Block)) => void;
  onMoveBlock?: (blockId: string, dir: "up" | "down") => void;
  onDeleteBlock?: (blockId: string) => void;
  onChangeHeroImage?: (url: string) => void;
  /** Režim kreslení tužkou nad slidem. */
  drawMode?: boolean;
  drawColor?: string;
  drawWidth?: number;
  onAddStroke?: (stroke: DrawingStroke) => void;
  /** Přesun bloku přetažením: cílem je index v rámci celého slidu. */
  onReorderBlock?: (blockId: string, toIndex: number) => void;
  /** ID právě vybraného bloku (viditelný rámeček). */
  selectedBlockId?: string | null;
  /** Víceprvkový výběr (fáze 3). Když chybí, použije se `selectedBlockId`. */
  selectedBlockIds?: string[];
  onSelectBlock?: (blockId: string | null, opts?: { additive?: boolean }) => void;
  /** Výběr více bloků naráz (rámečkem přes prázdnou plochu). */
  onSelectBlocks?: (blockIds: string[]) => void;

  /**
   * Sdílený ref na cleanup právě aktivního gesta (drag bloku i pan plátna).
   * Předává ho `SlideCanvas`, aby se pan a block-drag vzájemně ukončovaly.
   */
  gestureCleanupRef?: React.MutableRefObject<(() => void) | null>;
}


interface CanvasProps extends BodyProps {
  /** When true (default), scale stage to fit container. Otherwise renders at native 1600×900. */
  fit?: boolean;
  /** Ruční zoom nad rámec "fit" (1 = 100 % velikosti po autofitu). */
  zoom?: number;
  /** Pevné škálování (1 = 100 % skutečné velikosti). Vypíná autofit i pan/wheel zoom. */
  absoluteScale?: number | null;
  /** Posun plátna v CSS pixelech od středu. */
  pan?: { x: number; y: number };
  onZoomChange?: (zoom: number) => void;
  onPanChange?: (pan: { x: number; y: number }) => void;
  /** Průhledná scéna – pod snímkem je vidět pozadí celé hry. */
  transparentStage?: boolean;
}



/* ---------- Inline-editable atoms ---------- */

function EditableText({
  value,
  onCommit,
  className,
  editable,
  placeholder,
  multiline,
  html,
  style,
}: {
  value: string;
  onCommit: (v: string) => void;
  className?: string;
  editable?: boolean;
  placeholder?: string;
  multiline?: boolean;
  html?: boolean;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const sanitizedValue = html ? DOMPurify.sanitize(value || "") : value || "";
  const [isEmpty, setIsEmpty] = useState(() => !(html ? sanitizedValue : value));
  /**
   * Psaní se zapne až dvojklikem (jako v Canvě) – jeden klik jen vybere blok,
   * takže fungují klávesy Delete a Ctrl+C/Ctrl+V nad celým blokem.
   */
  const [typing, setTyping] = useState(false);
  useEffect(() => {
    if (!typing) return;
    const el = ref.current;
    if (!el) return;
    el.focus();
    // Kurzor se nastaví na konec obsahu, aby byl vždy vidět a šlo hned psát.
    try {
      const sel = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      sel?.removeAllRanges();
      sel?.addRange(range);
    } catch {
      /* ignore */
    }
  }, [typing]);


  useEffect(() => {
    setIsEmpty(!(html ? sanitizedValue : value));
  }, [html, sanitizedValue, value]);

  const checkEmpty = useCallback(() => {
    if (!ref.current) return;
    setIsEmpty(!ref.current.innerText?.trim());
  }, []);

  if (!editable) {
    // Mimo editor se nikdy nekreslí placeholder – prosvítal by přes reálný
    // obsah v živé projekci jako "duchový" text.
    return (
      html ? (
        <div
          className={className}
          style={style}
          dangerouslySetInnerHTML={{ __html: sanitizedValue }}
        />
      ) : (
        <div className={className} style={{ whiteSpace: multiline ? "pre-wrap" : undefined, ...style }}>
          {value || null}
        </div>
      )
    );
  }


  return (
    <div className="relative">
      <div
        ref={ref}
        data-editable-text="true"
        contentEditable={typing}
        suppressContentEditableWarning
        tabIndex={typing ? undefined : 0}
        role={typing ? "textbox" : undefined}
        title={typing ? undefined : "Klikni pro psaní (Enter také začne psát)"}

        style={{
          ...(html ? {} : { whiteSpace: multiline ? "pre-wrap" : undefined }),
          minHeight: "1.2em",
          minWidth: isEmpty ? "6ch" : undefined,
          caretColor: "currentColor",
          ...style,
        }}
        onInput={checkEmpty}
        onDoubleClick={() => setTyping(true)}
        onPointerDown={(e) => {
          if (typing) e.stopPropagation();
        }}
        onMouseDown={(e) => {
          // Prázdný text jde psát hned prvním klikem; u naplněného textu
          // stačí druhý klik (první klik vybírá blok kvůli Delete/Ctrl+C).
          if (!typing && (isEmpty || e.detail >= 2)) {
            e.stopPropagation();
            setTyping(true);
          }
        }}
        onBlur={(e) => {
          checkEmpty();
          setTyping(false);
          onCommit(html ? e.currentTarget.innerHTML : e.currentTarget.innerText);
        }}
        onKeyDown={(e) => {
          if (!typing) {
            if (e.key === "Enter" || e.key === "F2") {
              e.preventDefault();
              e.stopPropagation();
              setTyping(true);
            }
            return;
          }
          if (e.key === "Escape") {
            (e.currentTarget as HTMLElement).blur();
            return;
          }
          if (!multiline && e.key === "Enter") {
            e.preventDefault();
            (e.currentTarget as HTMLElement).blur();
          }
        }}
        className={`${className || ""} cursor-text rounded px-1 -mx-1 outline-none focus:ring-2 focus:ring-primary focus:bg-white/5 hover:bg-white/5 transition-colors`}
        {...(html
          ? { dangerouslySetInnerHTML: { __html: sanitizedValue } }
          : { children: value || "" })}
      />
      {isEmpty && !typing && placeholder && (
        <span className="pointer-events-none absolute left-1 top-0 whitespace-nowrap text-current/40 italic text-sm select-none opacity-50">
          {placeholder}
        </span>
      )}
    </div>

  );
}

function BlockShell({
  editable,
  index,
  total,
  blockId,
  selected,
  onSelect,
  onMove,
  onDelete,
  onDragStart,
  children,
}: {
  editable?: boolean;
  index: number;
  total: number;
  blockId: string;
  selected?: boolean;
  onSelect?: () => void;
  onMove?: (dir: "up" | "down") => void;
  onDelete?: () => void;
  onDragStart?: (e: React.PointerEvent) => void;
  children: React.ReactNode;
}) {
  const [showFormatHint, setShowFormatHint] = useState(true);

  useEffect(() => {
    if (!selected) return;
    setShowFormatHint(true);
    const t = setTimeout(() => setShowFormatHint(false), 3000);
    return () => clearTimeout(t);
  }, [selected, blockId]);

  if (!editable) return <>{children}</>;
  return (
    <div
      data-slide-block-id={blockId}
      onPointerDown={onSelect}
      className={`group relative rounded-lg p-1 -m-1 transition-colors ${
        selected ? "ring-2 ring-primary bg-white/10" : "hover:ring-1 hover:ring-white/30 hover:bg-white/5"
      }`}

    >
      {children}
      {onDragStart && (
        <button
          type="button"
          onPointerDown={onDragStart}
          title="Přetáhnout pro změnu pořadí"
          aria-label="Přetáhnout blok"
          className="absolute -left-7 top-1 cursor-grab touch-none rounded bg-background/90 p-1 opacity-0 shadow-sm transition-opacity group-hover:opacity-100"
        >
          <GripVertical className="h-3.5 w-3.5 text-foreground" />
        </button>
      )}
      <div className={`absolute top-1 right-1 transition-opacity flex gap-1 bg-background/90 border border-border rounded-md shadow-sm p-0.5 ${selected ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
        <button
          type="button"
          disabled={index === 0}
          onPointerDown={stopControlPointer}
          onClick={() => onMove?.("up")}
          className="p-1 rounded hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed inline-flex items-center justify-center [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
          title="Nahoru"
        >
          <ArrowUp className="w-3.5 h-3.5 text-foreground" />
        </button>
        <button
          type="button"
          disabled={index === total - 1}
          onPointerDown={stopControlPointer}
          onClick={() => onMove?.("down")}
          className="p-1 rounded hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed inline-flex items-center justify-center [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
          title="Dolů"
        >
          <ArrowDown className="w-3.5 h-3.5 text-foreground" />
        </button>
        <button
          type="button"
          onPointerDown={stopControlPointer}
          onClick={onDelete}
          aria-label="Smazat blok"
          data-testid="block-delete"
          className="p-1 rounded hover:bg-destructive/10 text-destructive inline-flex items-center justify-center [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
          title="Smazat"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      {selected && showFormatHint && (
        <div className="absolute top-0 right-0 flex items-center gap-1 text-[10px] text-white/60 bg-white/10 px-1 py-0.5 rounded pointer-events-none select-none">
          <span>Formátování ↑</span>
        </div>
      )}
    </div>
  );
}

/** Decentní placeholder, když se obrázek slidu nepodaří načíst. */
function SlideImageFallback({ className = "" }: { className?: string }) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-2 rounded-[var(--slide-radius,0.75rem)] border border-dashed border-current/30 bg-current/5 p-4 text-center ${className}`}
    >
      <ImageIcon className="h-8 w-8 opacity-50" aria-hidden />
      <span className="text-base opacity-70">Obrázek se nepodařilo načíst</span>
    </div>
  );
}

/** Obrázek na slidu s plynulou změnou velikosti tažením za pravý dolní roh. */

function ResizableSlideImage({
  block,
  editable,
  framed,
  onChange,
}: {
  block: Block;
  editable?: boolean;
  /** Blok je volně umístěný – velikost řeší rámec, obrázek vyplní celou plochu. */
  framed?: boolean;
  onChange?: (patch: (b: Block) => Block) => void;
}) {
  const p = block.props || {};
  const [imgFailed, setImgFailed] = useState(false);
  const presetWidth = p.width === "small" ? 420 : p.width === "medium" ? 760 : 1200;
  const width: number = Number(p.widthPx) > 0 ? Number(p.widthPx) : presetWidth;
  const align = p.alignment || "center";
  const wrapperAlign = align === "left" ? "mr-auto" : align === "right" ? "ml-auto" : "mx-auto";
  const dragRef = useRef<{ startX: number; startW: number } | null>(null);


  const onPointerMove = useCallback((e: PointerEvent) => {
    const st = dragRef.current;
    if (!st || !onChange) return;
    const next = Math.max(120, Math.min(1500, st.startW + (e.clientX - st.startX)));
    onChange((b) => ({ ...b, props: { ...b.props, widthPx: Math.round(next) } }));
  }, [onChange]);

  const stopDrag = useCallback(() => {
    dragRef.current = null;
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", stopDrag);
  }, [onPointerMove]);

  // Volně umístěný obrázek vyplní celý rámec – velikost se mění výhradně
  // přes 8 úchytů rámce, takže se nikdy neuřízne kvůli dvojímu měřítku.
  if (framed) {
    const fit = p.objectFit === "cover" ? "cover" : "contain";
    return (
      <figure className="flex h-full w-full flex-col">
        {imgFailed ? (
          <SlideImageFallback className="min-h-0 w-full flex-1" />
        ) : (
          <span className="relative block min-h-0 w-full flex-1 overflow-hidden rounded-[var(--slide-radius,0.75rem)]">
            <img
              src={p.url}
              alt={p.alt || p.caption || ""}
              className={p.crop ? "absolute max-w-none" : "h-full w-full"}
              style={p.crop ? (() => {
                const c = p.crop; const visibleW = Math.max(1, 100 - Number(c.left || 0) - Number(c.right || 0)); const visibleH = Math.max(1, 100 - Number(c.top || 0) - Number(c.bottom || 0));
                return { width: `${10000 / visibleW}%`, height: `${10000 / visibleH}%`, left: `${-Number(c.left || 0) * 100 / visibleW}%`, top: `${-Number(c.top || 0) * 100 / visibleH}%`, objectFit: "fill" as const, opacity: p.opacity, transform: `${p.flipH ? "scaleX(-1)" : ""} ${p.flipV ? "scaleY(-1)" : ""}` };
              })() : { objectFit: fit, opacity: p.opacity, transform: `${p.flipH ? "scaleX(-1)" : ""} ${p.flipV ? "scaleY(-1)" : ""}` }}
              draggable={false}
              onError={() => setImgFailed(true)}
            />
          </span>
        )}
        {p.caption && <figcaption className="mt-2 text-center text-lg opacity-70">{p.caption}</figcaption>}
      </figure>
    );
  }

  return (
    <figure className={`relative ${wrapperAlign}`} style={{ width }}>
      {imgFailed ? (
        <SlideImageFallback className="aspect-video w-full" />
      ) : (
        <img
          src={p.url}
          alt={p.alt || p.caption || ""}
          className="w-full rounded-[var(--slide-radius,0.75rem)] object-contain"
          draggable={false}
          onError={() => setImgFailed(true)}
        />
      )}
      {p.caption && <figcaption className="mt-2 text-center text-lg opacity-70">{p.caption}</figcaption>}


      {editable && (
        <span
          role="slider"
          aria-label="Změnit velikost obrázku"
          aria-valuenow={width}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
              e.preventDefault();
              const delta = e.key === "ArrowRight" ? 40 : -40;
              onChange?.((b) => ({
                ...b,
                props: { ...b.props, widthPx: Math.max(120, Math.min(1500, width + delta)) },
              }));
            }
          }}
          onPointerDown={(e) => {
            e.preventDefault();
            e.stopPropagation();
            dragRef.current = { startX: e.clientX, startW: width };
            window.addEventListener("pointermove", onPointerMove);
            window.addEventListener("pointerup", stopDrag);
          }}
          className="absolute -bottom-2 -right-2 h-6 w-6 cursor-nwse-resize touch-none rounded-full border-2 border-primary bg-background shadow"
        />
      )}
    </figure>
  );
}

/**
 * Obal bloku s vlastním pozadím boxu (barva nebo přechod).
 * Platí v editoru i v projekci, aby vzhled zůstal stejný všude.
 */
function EditableBlock(props: {
  block: Block;
  editable?: boolean;
  showCorrectAnswers?: boolean;
  asCard?: boolean;
  framed?: boolean;
  onChange?: (patch: Partial<Block> | ((b: Block) => Block)) => void;
}) {
  const p = (props.block.props || {}) as Record<string, any>;
  const grad = gradientCss(p.boxGradient);
  const solid = p.boxBackground && p.boxBackground !== "none" ? p.boxBackground : null;
  const lessonBackground = blockBackgroundStyle(p);
  const inner = <EditableBlockInner {...props} />;
  if (!grad && !solid && !lessonBackground) return inner;
  return (
    <div
      className={grad || solid ? "h-full w-full rounded-[var(--slide-radius,0.75rem)] p-4" : "w-full"}
      data-box-background={grad ? "gradient" : solid ? "solid" : undefined}
      data-box-gradient={grad || undefined}
      data-lesson-background={lessonBackground ? "true" : undefined}
      style={{
        ...lessonBackground,
        backgroundImage: grad || undefined,
        backgroundColor: grad ? "transparent" : solid || undefined,
        border: p.boxBorderColor ? `2px solid ${p.boxBorderColor}` : undefined,
      }}
    >
      {inner}
    </div>
  );
}

function EditableBlockInner({
  block,
  editable,
  showCorrectAnswers = false,
  asCard,
  framed,
  onChange,
}: {
  block: Block;
  editable?: boolean;
  showCorrectAnswers?: boolean;
  asCard?: boolean;
  /** Blok je ve volné vrstvě (má `frame`). */
  framed?: boolean;
  onChange?: (patch: Partial<Block> | ((b: Block) => Block)) => void;
}) {
  const update = (patch: Partial<Block> | ((b: Block) => Block)) => onChange?.(patch);

  if (block.type === "activity" && (block as any).renderAs === "activity-preview") {
    return <div className="h-full w-full overflow-hidden"><ActivitySpecPreview spec={block.props} revealAnswers={showCorrectAnswers} showEditorHint={!!editable} /></div>;
  }

  // Skupina spojených prvků – potomci mají rámce relativní k rámci skupiny,
  // takže se s ní posouvají, scalují i otáčejí jako jeden celek.
  if (block.type === ("group" as Block["type"])) {
    const children = getGroupChildren(block) as Block[];
    return (
      <div className="relative h-full w-full">
        {children.map((child, i) => {
          const cf = getBlockFrame(child) || { x: 0, y: 0, w: 100, h: 100 };
          const rot = getBlockRotation(child);
          return (
            <div
              key={child.id || i}
              className="absolute overflow-hidden"
              style={{
                left: `${cf.x}%`,
                top: `${cf.y}%`,
                width: `${cf.w}%`,
                height: `${cf.h}%`,
                transform: rot ? `rotate(${rot}deg)` : undefined,
                transformOrigin: "center center",
                zIndex: typeof child.zIndex === "number" ? child.zIndex : i + 1,
              }}
            >
              <EditableBlock block={child} showCorrectAnswers={showCorrectAnswers} framed />
            </div>
          );
        })}
      </div>
    );
  }


  if (block.type === "paragraph") {
    const value = block.props?.text || "";
    const isHtml = /<[^>]+>/.test(value);
    return (
      <div className={asCard && !blockBackgroundStyle(block.props) ? "bg-card rounded-[var(--slide-radius,0.75rem)] p-4 border border-border" : ""}>
        <EditableText
          editable={editable}
          multiline
          html={isHtml}
          value={value}
          placeholder={BLOCK_PLACEHOLDER}
          className="text-[2rem] text-foreground leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_strong]:font-semibold"
          style={slideTextStyle(block.props)}
          onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, text: v } }))}
        />
      </div>
    );
  }

  if (block.type === "heading") {
    const level = block.props?.level || 2;
    // Projekční měřítko ~1,6× proti učebnici: scéna 1600×900 se v editoru
    // i na projektoru zmenšuje, takže velikosti z učebnice by byly nečitelné.
    const cls =
      level === 1
        ? "text-[3.75rem] font-semibold"
        : level === 2
          ? "text-[3.25rem] font-semibold"
          : level === 3
            ? "text-[2.75rem] font-semibold"
            : "text-[2.25rem] font-semibold";
    const value = block.props?.text || "";
    const isHtml = /<[^>]+>/.test(value);
    return (
      <EditableText
        editable={editable}
        html={isHtml}
        value={value}
        placeholder={BLOCK_PLACEHOLDER}
        className={`font-heading text-foreground ${cls} [&_*]:font-heading [&_strong]:font-semibold`}
        style={slideTextStyle(block.props)}
        onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, text: v } }))}
      />
    );
  }

  if (block.type === "bullet_list") {
    const items: string[] = block.props?.items || [];
    const revealMode = !!block.props?.revealMode;
    const revealToggle = editable ? (
      <label data-editor-only="reveal-toggle" className="absolute bottom-full left-0 z-10 mb-1 flex items-center gap-2 whitespace-nowrap rounded bg-black/60 px-1.5 py-0.5 text-xs text-white/90 select-none">
        <input
          type="checkbox"
          className="h-3.5 w-3.5"
          checked={revealMode}
          onChange={(e) => update((b) => ({ ...b, props: { ...b.props, revealMode: e.target.checked } }))}
        />
        Postupné odkrývání odrážek při prezentaci
      </label>
    ) : null;
    if (block.props?.html) {
      const addHtmlBullet = () =>
        update((b) => {
          const cur = String(b.props?.html || "");
          const next = /<\/ul>\s*$/i.test(cur)
            ? cur.replace(/<\/ul>\s*$/i, "<li><br></li></ul>")
            : /<li[\s>]/i.test(cur)
              ? `${cur}<li><br></li>`
              : `<ul>${cur ? `<li>${cur}</li>` : ""}<li><br></li></ul>`;
          return { ...b, props: { ...b.props, html: next } };
        });
      return (
        <div className={`relative ${asCard && !blockBackgroundStyle(block.props) ? "bg-card rounded-[var(--slide-radius,0.75rem)] p-4 border border-border" : ""}`}>
          {revealToggle}
          <EditableText
            editable={editable}
            multiline
            html
            value={block.props.html}
            placeholder={BLOCK_PLACEHOLDER}
            className="text-[2rem] text-foreground leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:mb-3"
            style={slideTextStyle(block.props)}
            onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, html: v } }))}
          />
          {editable && (
            <button
              type="button"
              data-no-block-drag
              onClick={addHtmlBullet}
              className="ml-6 text-xs text-purple-300 hover:text-purple-200"
            >
              + Přidat odrážku
            </button>
          )}
        </div>
      );
    }

    const addItemAfter = (index: number) =>
      update((b) => {
        const cur: string[] = Array.isArray(b.props?.items) ? [...b.props.items] : [];
        cur.splice(index + 1, 0, "");
        return { ...b, props: { ...b.props, items: cur } };
      });

    return (
      <div className={`relative ${asCard && !blockBackgroundStyle(block.props) ? "bg-card rounded-[var(--slide-radius,0.75rem)] p-4 border border-border" : ""}`}>
        {revealToggle}
        <ul className="space-y-2" style={slideTextStyle(block.props)}>
          {items.length === 0 && editable && (
            <li className="flex items-start gap-3 text-[2rem] text-foreground">
              <span className="mt-1 flex-shrink-0 text-current">•</span>
              <EditableText
                editable={editable}
                value=""
                placeholder={BLOCK_PLACEHOLDER}
                className="flex-1"
                onCommit={(v) => {
                  if (v.trim()) update((b) => ({ ...b, props: { ...b.props, items: [v] } }));
                }}
              />
            </li>
          )}
          {items.map((item, i) => (
            <li key={i} className="flex items-start gap-3 text-[2rem] text-foreground">
              <span className="mt-1 flex-shrink-0 text-current">•</span>
              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1" onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    // Enter potvrdí text (blur) a hned přidá další odrážku.
                    setTimeout(() => addItemAfter(i), 0);
                  }
                }}>
                  <EditableText
                    editable={editable}
                    value={item}
                    placeholder={BLOCK_PLACEHOLDER}
                    className="flex-1"
                    onCommit={(v) =>
                      update((b) => {
                        const cur: string[] = Array.isArray(b.props?.items) ? [...b.props.items] : [];
                        cur[i] = v;
                        return { ...b, props: { ...b.props, items: cur } };
                      })
                    }
                  />
                </div>
                {editable && items.length > 1 && (
                  <button
                    type="button"
                    data-no-block-drag
                    onClick={() =>
                      update((b) => ({
                        ...b,
                        props: {
                          ...b.props,
                          items: (Array.isArray(b.props?.items) ? b.props.items : []).filter(
                            (_: string, j: number) => j !== i,
                          ),
                        },
                      }))
                    }
                    className="opacity-40 hover:opacity-100 text-sm"
                    title="Smazat odrážku"
                  >
                    ×
                  </button>
                )}
              </div>
            </li>
          ))}
          {editable && items.length > 0 && (
            <li>
              <button
                type="button"
                data-no-block-drag
                onClick={() => addItemAfter(items.length - 1)}
                className="text-xs text-purple-300 hover:text-purple-200 ml-6"
              >
                + Přidat odrážku
              </button>
            </li>
          )}
        </ul>
      </div>
    );

  }

  if (block.type === "quote") {
    const value = block.props?.text || "";
    const isHtml = /<[^>]+>/.test(value);
    return (
      <blockquote className="border-l-4 border-primary pl-4 py-2 italic text-foreground">
        <EditableText
          editable={editable}
          multiline
          html={isHtml}
          value={value}
          placeholder={BLOCK_PLACEHOLDER}
          className="text-[2.25rem] leading-relaxed"
          style={slideTextStyle(block.props)}
          onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, text: v } }))}
        />
        {editable && (
          <EditableText
            editable={editable}
            value={block.props?.author || ""}
            placeholder="Autor citace…"
            className="mt-2 block text-sm not-italic text-muted-foreground"
            onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, author: v } }))}
          />
        )}
      </blockquote>
    );
  }

  if (block.type === "callout") {
    const value = block.props?.text || "";
    const isHtml = /<[^>]+>/.test(value);
    const kind = block.props?.calloutType || "note";
    const ct = CALLOUT_STYLES[kind] || CALLOUT_STYLES.note;
    return (
      <div data-callout-type={kind} className={`rounded-lg border-l-4 ${ct.border} ${ct.bg} p-4 flex gap-3 !text-foreground [&_*]:!text-foreground`}>
        <span className="text-[2rem] flex-shrink-0 leading-none">{ct.icon}</span>
        <EditableText
          editable={editable}
          multiline
          html={isHtml}
          value={value}
          placeholder={BLOCK_PLACEHOLDER}
          className="flex-1 text-[2rem] leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-2 [&_mark]:bg-primary/30"
          style={slideTextStyle(block.props)}
          onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, text: v } }))}
        />
      </div>
    );
  }

  if (block.type === "image_text") {
    const p = block.props || {};
    const imageRight = p.imagePosition === "right";
    return (
      <div className={`grid h-full min-h-0 grid-cols-2 items-stretch gap-6 ${imageRight ? "[&>*:first-child]:order-2" : ""}`}>
        <div className="min-h-0 overflow-hidden rounded-[var(--slide-radius,0.75rem)] bg-muted/30">
          {p.imageUrl ? <img src={p.imageUrl} alt="" className="h-full max-h-[500px] w-full object-cover" /> : <SlideImageFallback className="h-full" />}
        </div>
        <EditableText editable={editable} multiline html={/<[^>]+>/.test(p.text || "")} value={p.text || ""} placeholder={BLOCK_PLACEHOLDER} className="self-center text-[2rem] leading-relaxed text-foreground" style={slideTextStyle(p)} onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, text: v } }))} />
      </div>
    );
  }

  if (block.type === "two_column") {
    const p = block.props || {};
    const column = (key: "left" | "right") => (
      <EditableText editable={editable} multiline html value={p[key] || ""} placeholder={BLOCK_PLACEHOLDER} className="min-w-0 text-[2rem] leading-relaxed text-foreground [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_h2]:text-[2.75rem] [&_h3]:text-[2.35rem] [&_h2]:font-semibold [&_h3]:font-semibold" style={slideTextStyle(p)} onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, [key]: v } }))} />
    );
    return <div className="grid grid-cols-2 gap-8">{column("left")}{column("right")}</div>;
  }

  if (block.type === "gallery") {
    const p = block.props || {};
    const images: { url?: string; caption?: string }[] = Array.isArray(p.images) ? p.images : [];
    const columns = Math.min(4, Math.max(2, Number(p.columns) || 3));
    return (
      <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
        {images.filter((image) => image.url).map((image, index) => (
          <figure key={`${image.url}-${index}`} className="min-w-0 text-center">
            <img src={image.url} alt={image.caption || ""} className="h-52 w-full rounded-[var(--slide-radius,0.75rem)] bg-muted/30 object-contain" />
            <EditableText editable={editable} value={image.caption || ""} placeholder="Popisek…" className="mt-2 text-[1.35rem] text-foreground/80" onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, images: images.map((img, i) => i === index ? { ...img, caption: v } : img) } }))} />
          </figure>
        ))}
      </div>
    );
  }

  if (block.type === "video") {
    const url = block.props?.url;
    if (!url) {
      return (
        <div className="flex min-h-[300px] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-white/40 p-6 text-center text-white">
          <VideoIcon className="h-12 w-12" />
          <span className="text-xl text-white/80">
            Klikněte na „Více možností“ v pravém panelu a vložte URL videa
          </span>
        </div>
      );
    }
    return (
      <figure className="w-full text-white">
        <video controls src={url} className="w-full rounded-lg" style={{ minHeight: "300px", maxHeight: "500px" }} />
        {block.props?.caption && (
          <figcaption className="mt-2 text-center text-xl text-white/80">{block.props.caption}</figcaption>
        )}
      </figure>
    );
  }

  if (block.type === "audio") {
    const url = block.props?.url;
    if (!url) {
      return (
        <div className="flex min-h-[100px] flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-white/40 p-4 text-center text-white">
          <Music className="h-10 w-10" />
          <span className="text-xl text-white/80">Vložte URL zvuku v pravém panelu</span>
        </div>
      );
    }
    return (
      <figure className="w-full text-white">
        <audio controls src={url} className="w-full" style={{ minHeight: "80px", fontSize: "1.5rem" }} />
        {block.props?.caption && (
          <figcaption className="mt-2 text-center text-xl text-white/80">{block.props.caption}</figcaption>
        )}
      </figure>
    );
  }



  if (block.type === "image" && block.props?.icon && !block.props?.url) {
    const Icon = getSlideIcon(block.props.icon);
    if (Icon) {
      const align = block.props.alignment || "center";
      const size = block.props.width === "small" ? 72 : block.props.width === "medium" ? 128 : 200;
      return (
        <div
          className={asCard ? "bg-white/10 p-4 border border-white/15" : ""}
          style={asCard ? { borderRadius: "var(--slide-radius, 0.75rem)" } : undefined}
        >
          <figure
            className={align === "left" ? "text-left" : align === "right" ? "text-right" : "text-center"}
          >
            <Icon
              style={{ color: block.props.iconColor || "var(--slide-primary, currentColor)", width: size, height: size }}
              className="inline-block"
              aria-hidden={!block.props.caption}
            />
            {block.props.caption && (
              <figcaption className="text-lg opacity-70 mt-2">{block.props.caption}</figcaption>
            )}
          </figure>
        </div>
      );
    }
  }

  if (block.type === "image" && block.props?.url) {
    return (
      <div
        className={`${asCard ? "bg-white/10 p-4 border border-white/15" : ""} ${framed ? "h-full w-full" : ""}`}
        style={asCard ? { borderRadius: "var(--slide-radius, 0.75rem)" } : undefined}
      >
        <ResizableSlideImage
          block={block}
          editable={editable}
          framed={framed}
          onChange={(patch) => update(patch)}
        />
      </div>
    );
  }

  if (block.type === "table") {
    const headers: string[] = Array.isArray(block.props?.headers) ? block.props.headers : [];
    const rows: string[][] = Array.isArray(block.props?.rows) ? block.props.rows : [];
    const colCount = Math.max(headers.length, ...rows.map((r) => r.length), 1);
    const setTable = (nextHeaders: string[], nextRows: string[][]) =>
      update((b) => ({ ...b, props: { ...b.props, headers: nextHeaders, rows: nextRows } }));

    return (
      <div
        className={asCard && !blockBackgroundStyle(block.props) ? "bg-card p-4 border border-border" : ""}
        style={asCard ? { borderRadius: "var(--slide-radius, 0.75rem)" } : undefined}
      >
        <div className="overflow-x-auto">
          <table data-lesson-table="true" className="w-full border-collapse text-[1.625rem] !text-foreground">
            {headers.length > 0 && (
              <thead>
                <tr>
                  {headers.map((h, ci) => (
                    <th
                      key={ci}
                      className="border !border-border !bg-muted px-4 py-3 text-left text-[1.625rem] font-semibold !text-foreground"
                    >
                      <EditableText
                        editable={editable}
                        value={h}
                        placeholder={editable ? "Záhlaví…" : undefined}
                        onCommit={(v) => {
                          const next = [...headers];
                          next[ci] = v;
                          setTable(next, rows);
                        }}
                      />
                    </th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {rows.map((row, ri) => (
                <tr key={ri}>
                  {Array.from({ length: colCount }).map((_, ci) => (
                    <td
                      key={ci}
                      className="border !border-border bg-card px-4 py-3 align-top text-[1.625rem] !text-foreground"
                    >
                      <EditableText
                        editable={editable}
                        value={row[ci] ?? ""}
                        placeholder={editable ? BLOCK_PLACEHOLDER : undefined}
                        onCommit={(v) => {
                          const nextRows = rows.map((r, j) => {
                            if (j !== ri) return r;
                            const nr = Array.from({ length: colCount }, (__, k) => r[k] ?? "");
                            nr[ci] = v;
                            return nr;
                          });
                          setTable(headers, nextRows);
                        }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {editable && (
          <div className="mt-2 flex gap-3" data-no-block-drag>
            <button
              type="button"
              className="text-sm text-purple-300 hover:text-purple-200"
              onClick={() =>
                setTable(headers, [...rows, Array.from({ length: colCount }, () => "")])
              }
            >
              + řádek
            </button>
            <button
              type="button"
              className="text-sm text-purple-300 hover:text-purple-200"
              onClick={() =>
                setTable(
                  headers.length > 0 ? [...headers, ""] : headers,
                  rows.map((r) => [...Array.from({ length: colCount }, (_, k) => r[k] ?? ""), ""]),
                )
              }
            >
              + sloupec
            </button>
          </div>
        )}
      </div>
    );
  }

  // Tvary vykreslujeme přímo jako SVG – ať jdou upravovat z plovoucí lišty.
  // Karty (card_grid) – editovatelné přímo na plátně včetně přidání/odebrání karty.
  if (block.type === "card_grid" && editable) {
    type CardData = { title?: string; text?: string; mode?: string; items?: string[] };
    const cards: CardData[] = Array.isArray(block.props?.cards) ? block.props.cards : [];
    const columns = Number(block.props?.columns) === 3 ? 3 : 2;
    const patchCards = (fn: (list: CardData[]) => CardData[]) =>
      update((b) => ({
        ...b,
        props: {
          ...b.props,
          cards: fn(Array.isArray(b.props?.cards) ? [...b.props.cards] : []),
        },
      }));

    return (
      <div>
        <div className={`grid gap-4 ${columns === 3 ? "grid-cols-1 md:grid-cols-3" : "grid-cols-1 md:grid-cols-2"}`}>
          {cards.map((card, i) => (
            <div key={i} className="relative rounded-lg border border-border bg-card p-5">
              <button
                type="button"
                data-no-block-drag
                title="Smazat kartu"
                onClick={() => patchCards((list) => list.filter((_, j) => j !== i))}
                className="absolute right-1 top-1 rounded px-1 text-sm text-muted-foreground opacity-40 hover:bg-muted hover:opacity-100"
              >
                ×
              </button>
              <EditableText
                editable
                value={card.title || ""}
                placeholder="Název karty…"
                className="font-heading mb-2 pr-5 text-[2.25rem] font-semibold text-card-foreground"
                onCommit={(v) =>
                  patchCards((list) => {
                    list[i] = { ...list[i], title: v };
                    return list;
                  })
                }
              />
              {card.mode === "bullets" ? (
                <ul className="list-inside list-disc space-y-2 text-[1.75rem] text-muted-foreground">
                  {(card.items?.length ? card.items : [""]).map((item, ii) => (
                    <li key={ii} className="flex items-start gap-2">
                      <span>•</span>
                      <EditableText
                        editable
                        value={item}
                        placeholder="Položka…"
                        className="flex-1"
                        onCommit={(v) =>
                          patchCards((list) => {
                            const its = [...(list[i]?.items || [])];
                            its[ii] = v;
                            list[i] = { ...list[i], items: its };
                            return list;
                          })
                        }
                      />
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      data-no-block-drag
                      className="text-xs text-primary hover:underline"
                      onClick={() =>
                        patchCards((list) => {
                          list[i] = { ...list[i], items: [...(list[i]?.items || []), ""] };
                          return list;
                        })
                      }
                    >
                      + Přidat bod
                    </button>
                  </li>
                </ul>
              ) : (
                <EditableText
                  editable
                  multiline
                  value={card.text || ""}
                  placeholder="Text karty…"
                  className="text-sm text-muted-foreground"
                  onCommit={(v) =>
                    patchCards((list) => {
                      list[i] = { ...list[i], text: v };
                      return list;
                    })
                  }
                />
              )}
            </div>
          ))}
          <button
            type="button"
            data-no-block-drag
            onClick={() => patchCards((list) => [...list, { title: "", text: "", mode: "text" }])}
            className="flex min-h-[100px] items-center justify-center rounded-lg border-2 border-dashed border-border/70 p-5 text-sm text-muted-foreground hover:border-primary hover:text-primary"
          >
            + Přidat kartu
          </button>
        </div>
      </div>
    );
  }

  // Karty při promítání: velké písmo podle množství obsahu, karty vyplní výšku snímku.
  if (block.type === "card_grid" && !editable) {
    const cards: Array<{ title?: string; text?: string; mode?: string; items?: string[] }> =
      Array.isArray(block.props?.cards) ? block.props.cards : [];
    const fit = fitCardGrid(cards, Number(block.props?.columns));
    return (
      <div
        data-slide-card-grid="true"
        className="grid w-full gap-6"
        style={{ gridTemplateColumns: `repeat(${fit.columns}, minmax(0, 1fr))` }}
      >
        {cards.map((card, i) => (
          <div
            key={i}
            className="flex flex-col rounded-lg border border-border bg-card p-8"
            style={{ minHeight: fit.cardMinHeight }}
          >
            <h4
              className="font-heading mb-4 font-semibold leading-tight text-card-foreground"
              style={{ fontSize: `${fit.titleRem}rem` }}
            >
              {card.title}
            </h4>
            {card.mode === "bullets" ? (
              <ul className="list-disc space-y-3 pl-[1.2em] leading-snug text-card-foreground" style={{ fontSize: `${fit.bodyRem}rem` }}>
                {(card.items || []).map((item, ii) => <li key={ii}>{item}</li>)}
              </ul>
            ) : card.text ? (
              <p className="whitespace-pre-wrap leading-snug text-card-foreground" style={{ fontSize: `${fit.bodyRem}rem` }}>
                {card.text}
              </p>
            ) : null}
          </div>
        ))}
      </div>
    );
  }

  if (block.type === "shape") {

    const p = (block.props || {}) as Record<string, any>;
    return (
      <div className={framed ? "relative h-full w-full" : "relative"}>
        <ShapeRenderer
          shapeKind={p.shapeKind}
          fillColor={p.fillColor}
          fillOpacity={p.fillOpacity}
          strokeColor={p.strokeColor}
          strokeOpacity={p.strokeOpacity}
          strokeWidth={p.strokeWidth}
          borderRadius={p.borderRadius}
          cornerRadiusPx={p.cornerRadiusPx}
          fillGradient={p.fillGradient}
          height={Number(p.height) || 160}
          fill={framed}
        />
        {p.text && <div className="absolute inset-0 flex items-center overflow-hidden p-[8%]"><EditableText editable={editable} multiline html={/<[^>]+>/.test(p.text)} value={p.text} placeholder="Text tvaru" className="w-full text-[2rem] leading-relaxed [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6" style={slideTextStyle(p)} onCommit={(v) => update((b) => ({ ...b, props: { ...b.props, text: v } }))} /></div>}
      </div>
    );
  }

  // Ikony jsou v datech `image` s `props.icon`.
  const needsPanelHint =
    editable && block.type === "image" && !!(block.props as any)?.icon;



  // Fallback (accordion, rovnice, video, zvuk…): use existing renderer
  return (
    <div
      className={`${asCard ? "bg-white/10 p-4 border border-white/15" : ""} ${needsPanelHint ? "group/panel relative" : ""}`}
      style={{
        fontSize: "2rem",
        lineHeight: 1.5,
        ...(asCard ? { borderRadius: "var(--slide-radius, 0.75rem)" } : {}),
      }}
    >
      <LessonBlock
        block={block}
        blockIndex={0}
        isTeacher={false}
        activityAppearance={
          block.type === "activity"
            ? { ...getActivitySlideAppearance((block.props as any)?.slideAppearance), colors: (block.props as any)?.colors }
            : undefined
        }
      />
      {needsPanelHint && (
        <div className="pointer-events-none absolute inset-0 hidden items-center justify-center rounded-lg bg-black/50 group-hover/panel:flex">
          <span className="rounded-md bg-white/90 px-3 py-1 text-sm font-medium text-slate-900">
            ✏️ Upravit v panelu
          </span>
        </div>
      )}
    </div>
  );
}


function splitIntoColumns<T>(arr: T[], n: number): T[][] {
  const cols: T[][] = Array.from({ length: n }, () => []);
  arr.forEach((item, i) => cols[i % n].push(item));
  return cols;
}

/**
 * Ovládací tlačítka prvku (koš, nahoru/dolů) nesmí na pointerdown vybrat
 * prvek: výběr otevře panel vlastností, který na tabletu překryje plátno
 * a následný click by koš nikdy nedostal.
 */
export function stopControlPointer(e: React.PointerEvent) {
  e.stopPropagation();
}

function HeroImageSlot({
  url,
  editable,
  onChange,
  banner = false,
}: {
  url?: string;
  editable?: boolean;
  onChange?: (url: string) => void;
  /** Celá šířka, zachovaný poměr stran, bez ořezu. */
  banner?: boolean;
}) {
  const [heroFailed, setHeroFailed] = useState(false);
  const content = url ? (
    heroFailed ? (
      <SlideImageFallback className="h-full w-full" />
    ) : (
      <img
        src={url}
        alt=""
        data-testid={banner ? "slide-hero-banner" : undefined}
        className={banner ? "block w-full h-auto max-h-[560px] object-contain rounded-2xl mx-auto" : "w-full h-full object-cover rounded-2xl"}
        onError={() => setHeroFailed(true)}
      />
    )

  ) : (
    <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-white/40 border-2 border-dashed border-white/20 rounded-2xl">
      <ImageIcon className="w-16 h-16" />
      <span className="text-lg">Bez obrázku</span>
    </div>
  );

  if (!editable) return content;

  return (
    <MediaPickerDialog
      imageOnly
      onPick={(picked) => onChange?.(picked)}
      trigger={
        <button type="button" className="w-full h-full relative group">
          {content}
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 group-hover:opacity-100 rounded-2xl text-white text-sm font-medium transition-opacity">
            {url ? "Změnit obrázek" : "Vybrat obrázek"}
          </span>
        </button>
      }
    />
  );
}

/* ---------- Volné umístění bloku (opt-in) ---------- */

/**
 * Minimální pohyb myši (px), po kterém se flow-blok povýší do volné vrstvy.
 * 1px = blok se chová jako absolutně pozicovaný ihned po zahájení tažení,
 * ale samotný klik (bez pohybu) pořád jen vybere blok / spustí psaní.
 */
const PROMOTE_THRESHOLD = 5;

/**
 * Je daný `contenteditable` prvek právě v režimu editace textu?
 * Pokud ano, tažení myší uvnitř znamená OZNAČOVÁNÍ TEXTU – drag bloku
 * se v takovém případě nesmí spustit vůbec. Blok se pak posouvá jen
 * za okraj / rukojeti nebo po kliknutí mimo text (odfokusování).
 */
function isTextEditingActive(editableTarget: HTMLElement | null): boolean {
  if (!editableTarget) return false;
  if (typeof document === "undefined") return false;
  const active = document.activeElement as HTMLElement | null;
  if (!active) return false;
  return active === editableTarget || editableTarget.contains(active);
}



const HANDLES: { handle: FrameHandle; className: string; cursor: string }[] = [
  { handle: "nw", className: "left-0 top-0 -translate-x-1/2 -translate-y-1/2", cursor: "nwse-resize" },
  { handle: "n", className: "left-1/2 top-0 -translate-x-1/2 -translate-y-1/2", cursor: "ns-resize" },
  { handle: "ne", className: "right-0 top-0 translate-x-1/2 -translate-y-1/2", cursor: "nesw-resize" },
  { handle: "e", className: "right-0 top-1/2 translate-x-1/2 -translate-y-1/2", cursor: "ew-resize" },
  { handle: "se", className: "right-0 bottom-0 translate-x-1/2 translate-y-1/2", cursor: "nwse-resize" },
  { handle: "s", className: "left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2", cursor: "ns-resize" },
  { handle: "sw", className: "left-0 bottom-0 -translate-x-1/2 translate-y-1/2", cursor: "nesw-resize" },
  { handle: "w", className: "left-0 top-1/2 -translate-x-1/2 -translate-y-1/2", cursor: "ew-resize" },
];

/** Blok s vlastním rámcem – absolutně pozicovaný nad lineárním obsahem slidu. */
function FreeFrameBlock({
  block,
  frame,
  rotation = 0,
  zIndex,
  editable,
  selected,
  layerRef,
  onSelect,
  onChangeFrame,
  onChangeRotation,
  onDelete,
  beginGesture,
  endGesture,
  otherFrames = [],
  onGuides,
  beginMultiMove,
  children,
}: {
  block: Block;
  frame: BlockFrame;
  /** Rotace bloku ve stupních (0 = bez rotace). */
  rotation?: number;
  zIndex: number;
  editable?: boolean;
  selected?: boolean;
  layerRef: React.RefObject<HTMLDivElement>;
  onSelect?: (opts?: { additive?: boolean }) => void;
  onChangeFrame?: (frame: BlockFrame) => void;
  onChangeRotation?: (deg: number) => void;
  onDelete?: () => void;
  /** Registrace gesta do sdíleného refu na úrovni slidu (viz SlideBody). */
  beginGesture: (cleanup: () => void) => void;
  endGesture: (cleanup: () => void) => void;
  /** Rámce ostatních bloků slidu – kandidáti na přichycení. */
  otherFrames?: BlockFrame[];
  /** Hlášení aktivních vodítek nahoru do SlideBody. */
  onGuides?: (guides: SnapGuides | null) => void;
  /**
   * Zahájí společný posun celého výběru. Vrací funkci, která posune všechny
   * vybrané bloky o zadaný delta (v % plochy slidu) se zachováním rozestupů.
   */
  beginMultiMove?: () => ((dxPct: number, dyPct: number) => void) | null;
  children: React.ReactNode;
}) {
  // Lokální ref drží jen *vlastní* běžící gesto kvůli úklidu při unmountu;
  // koordinaci napříč bloky řeší sdílený ref v SlideBody.
  const ownDragCleanupRef = useRef<(() => void) | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => () => ownDragCleanupRef.current?.(), []);


  const startDrag =
    (handle: FrameHandle, threshold = 0, onActivate?: () => void) =>
    (e: React.PointerEvent) => {
      if (!editable || !onChangeFrame || (block as any).locked) return;
      if (threshold === 0) e.preventDefault();
      e.stopPropagation();
      onSelect?.({ additive: e.shiftKey && handle === "move" });
      const rect = layerRef.current?.getBoundingClientRect();
      if (!rect || !rect.width || !rect.height) return;
      const startX = e.clientX;
      const startY = e.clientY;
      const startFrame = frame;
      const pointerId = e.pointerId;
      const dragTarget = e.currentTarget as HTMLElement;
      // Společný posun výběru (2+ bloků) – zachovává relativní rozestupy.
      const multiMove = handle === "move" ? beginMultiMove?.() ?? null : null;
      let active = threshold === 0;
      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== pointerId) return;
        const px = ev.clientX - startX;
        const py = ev.clientY - startY;
        if (!active) {
          if (Math.abs(px) < threshold && Math.abs(py) < threshold) return;
          active = true;
          onActivate?.();
        }
        ev.preventDefault();
        // U rotovaného bloku je potřeba převést pohyb myši do lokálních osí rámce,
        // aby úchyty resize táhly tam, kam uživatel míří.
        let mx = px;
        let my = py;
        if (handle !== "move" && rotation) {
          const rad = (-rotation * Math.PI) / 180;
          mx = px * Math.cos(rad) - py * Math.sin(rad);
          my = px * Math.sin(rad) + py * Math.cos(rad);
        }
        const dx = (mx / rect.width) * 100;
        const dy = (my / rect.height) * 100;
        if (multiMove) {
          multiMove(dx, dy);
          return;
        }
        const raw = applyFrameDrag(startFrame, handle, dx, dy);
        // Alt = volné umístění (bez přichytávání), Shift = mřížka po 1 %,
        // jinak přichytávání k okrajům/středům slidu i ostatních bloků.
        // U rotovaného bloku přichytávání nedává smysl (hrany nejsou vodorovné).
        if (ev.altKey || rotation) {
          onGuides?.(null);
          onChangeFrame(raw);
          return;
        }
        if (ev.shiftKey) {
          onGuides?.(null);
          onChangeFrame(snapFrameToGrid(raw, handle, 1));
          return;
        }
        const snapped = snapFrame(raw, handle, otherFrames);
        onGuides?.(snapped.guides.v.length || snapped.guides.h.length ? snapped.guides : null);
        onChangeFrame(snapped.frame);
      };
      const cleanup = () => {
        dragTarget.removeEventListener("pointermove", move);
        dragTarget.removeEventListener("pointerup", finish);
        dragTarget.removeEventListener("pointercancel", finish);
        dragTarget.removeEventListener("lostpointercapture", finish);
        window.removeEventListener("blur", cleanup);
        if (dragTarget.hasPointerCapture?.(pointerId)) dragTarget.releasePointerCapture(pointerId);
        if (ownDragCleanupRef.current === cleanup) ownDragCleanupRef.current = null;
        onGuides?.(null);
        endGesture(cleanup);
      };

      const finish = (ev: PointerEvent) => {
        if (ev.pointerId === pointerId) cleanup();
      };

      // Ukončí případné předchozí gesto na JAKÉMKOLIV bloku slidu.
      beginGesture(cleanup);
      ownDragCleanupRef.current = cleanup;
      dragTarget.setPointerCapture?.(pointerId);
      dragTarget.addEventListener("pointermove", move);
      dragTarget.addEventListener("pointerup", finish);
      dragTarget.addEventListener("pointercancel", finish);
      dragTarget.addEventListener("lostpointercapture", finish);
      window.addEventListener("blur", cleanup);
    };


  const BODY_DRAG_BAILOUT =
    'button, a, input, textarea, select, [data-no-block-drag], [role="slider"]';

  const startBodyDrag = (e: React.PointerEvent) => {
    if (!editable) return;
    if ((block as any).locked) {
      e.stopPropagation();
      onSelect?.();
      return;
    }
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest(BODY_DRAG_BAILOUT)) {
      e.stopPropagation();
      onSelect?.();
      return;
    }
    const editableTarget = target.closest('[contenteditable]') as HTMLElement | null;
    // Kurzor už je v textu → uživatel označuje text, nikoliv táhne blok.
    if (isTextEditingActive(editableTarget)) {
      e.stopPropagation();
      onSelect?.();
      return;
    }
    startDrag("move", 5, () => {
      editableTarget?.blur();
      window.getSelection?.()?.removeAllRanges();
    })(e);
  };



  /** Tažení za horní úchyt otáčí blok kolem jeho středu. */
  const startRotate = (e: React.PointerEvent) => {
    if (!editable || !onChangeRotation || (block as any).locked) return;
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    onSelect?.();
    const rect = rootRef.current?.getBoundingClientRect();
    if (!rect) return;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const angleAt = (x: number, y: number) => (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
    const startAngle = angleAt(e.clientX, e.clientY);
    const startRotation = rotation;
    const pointerId = e.pointerId;
    const dragTarget = e.currentTarget as HTMLElement;

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      ev.preventDefault();
      let next = startRotation + (angleAt(ev.clientX, ev.clientY) - startAngle);
      // Shift = přichytávání po 15°.
      if (ev.shiftKey) next = Math.round(next / 15) * 15;
      onChangeRotation(normalizeRotation(next));
    };
    const cleanup = () => {
      dragTarget.removeEventListener("pointermove", move);
      dragTarget.removeEventListener("pointerup", finish);
      dragTarget.removeEventListener("pointercancel", finish);
      dragTarget.removeEventListener("lostpointercapture", finish);
      window.removeEventListener("blur", cleanup);
      if (dragTarget.hasPointerCapture?.(pointerId)) dragTarget.releasePointerCapture(pointerId);
      if (ownDragCleanupRef.current === cleanup) ownDragCleanupRef.current = null;
      endGesture(cleanup);
    };
    const finish = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) cleanup();
    };

    beginGesture(cleanup);
    ownDragCleanupRef.current = cleanup;
    dragTarget.setPointerCapture?.(pointerId);
    dragTarget.addEventListener("pointermove", move);
    dragTarget.addEventListener("pointerup", finish);
    dragTarget.addEventListener("pointercancel", finish);
    dragTarget.addEventListener("lostpointercapture", finish);
    window.addEventListener("blur", cleanup);
  };

  const nudge = (e: React.KeyboardEvent) => {
    if (!onChangeFrame || (block as any).locked) return;
    const step = e.shiftKey ? 5 : 1;
    const map: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    };
    const delta = map[e.key];
    if (!delta) return;
    e.preventDefault();
    // Při výběru více bloků posouváme celý výběr se zachováním rozestupů.
    const multiMove = beginMultiMove?.();
    if (multiMove) {
      multiMove(delta[0], delta[1]);
      return;
    }
    onChangeFrame(applyFrameDrag(frame, "move", delta[0], delta[1]));
  };


  const rotateKeys = (e: React.KeyboardEvent) => {
    if (!onChangeRotation) return;
    const step = e.shiftKey ? 15 : 1;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onChangeRotation(normalizeRotation(rotation - step));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onChangeRotation(normalizeRotation(rotation + step));
    }
  };

  return (
    <div
      ref={rootRef}
      data-slide-block-id={block.id}
      data-slide-transition-match={slideTransitionMatchKey(block) || undefined}
      data-free-frame="true"
      data-rotation={rotation || undefined}
      className={`pointer-events-auto absolute rounded-lg ${
        editable
          ? selected
            ? "ring-2 ring-primary cursor-move"
            : "hover:ring-1 hover:ring-white/40 cursor-move"
          : ""
      }`}
      style={{
        left: `${frame.x}%`,
        top: `${frame.y}%`,
        width: `${frame.w}%`,
        height: `${frame.h}%`,
        zIndex,
        transform: rotation ? `rotate(${rotation}deg)` : undefined,
        transformOrigin: "center center",
        opacity: Math.max(0.1, Math.min(1, Number((block.props as any)?.opacity ?? 100) / 100)),
      }}
      onPointerDown={editable ? startBodyDrag : undefined}
    >
      <div className="h-full w-full overflow-hidden">{children}</div>

      {editable && selected && (

        <>
          {/* Lišta pro posun + smazání */}
          <div className="absolute -top-9 left-0 flex items-center gap-1 rounded-md border border-border bg-background/95 p-0.5 shadow-sm">
            <button
              type="button"
              onPointerDown={startDrag("move")}
              onKeyDown={nudge}
              title="Přetáhnout blok (šipky = posun)"
              aria-label="Přesunout volně umístěný blok"
              className="cursor-grab touch-none rounded p-1 hover:bg-muted"
            >
              <Move className="h-3.5 w-3.5 text-foreground" />
            </button>
            <span className="px-1 text-[10px] tabular-nums text-muted-foreground">
              {frame.x}% · {frame.y}% · {frame.w}×{frame.h}
              {rotation ? ` · ${rotation}°` : ""}
            </span>
            {onChangeRotation && (
              <button
                type="button"
                onPointerDown={startRotate}
                onKeyDown={rotateKeys}
                onDoubleClick={() => onChangeRotation(0)}
                title="Otočit blok (tažením; Shift = po 15°, dvojklik = zrovnat)"
                aria-label="Otočit volně umístěný blok"
                data-no-block-drag
                className="cursor-grab touch-none rounded p-1 hover:bg-muted"
              >
                <RotateCw className="h-3.5 w-3.5 text-foreground" />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                onPointerDown={stopControlPointer}
                onClick={onDelete}
                title="Smazat blok"
                aria-label="Smazat blok"
                data-testid="free-block-delete"
                className="rounded p-1 text-destructive hover:bg-destructive/10 inline-flex items-center justify-center [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:min-w-10"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Úchyt rotace nad blokem */}
          {onChangeRotation && (
            <span
              role="presentation"
              data-rotate-handle="true"
              data-no-block-drag
              onPointerDown={startRotate}
              onDoubleClick={() => onChangeRotation(0)}
              style={{ cursor: "grab" }}
              className="absolute left-1/2 top-0 flex h-5 w-5 -translate-x-1/2 -translate-y-8 touch-none items-center justify-center rounded-full border-2 border-primary bg-background shadow"
            >
              <RotateCw className="h-3 w-3 text-primary" />
            </span>
          )}

          {HANDLES.map((h) => (
            <span
              key={h.handle}
              role="presentation"
              onPointerDown={startDrag(h.handle)}
              style={{ cursor: h.cursor }}
              className={`absolute h-3 w-3 touch-none rounded-full border-2 border-primary bg-background shadow ${h.className}`}
            />
          ))}
        </>
      )}
    </div>
  );
}


/* ---------- The shared slide body (no outer frame) ---------- */

export function SlideBody({
  slide,
  themeId,
  editable,
  showCorrectAnswers = false,
  darkMode = true,
  revealStep,
  animationPreviewKey = 0,
  animationRevealCount,
  animateBlocks,
  projectorFontScale = 100,
  allowContentScroll = false,
  contentScrollTop,
  onContentScroll,
  onChangeHeadline,
  onChangeBlock,
  onMoveBlock,
  onDeleteBlock,
  onChangeHeroImage,
  onReorderBlock,
  selectedBlockId,
  selectedBlockIds,
  onSelectBlock,
  onSelectBlocks,

  drawMode,
  drawColor,
  drawWidth,
  onAddStroke,
  gestureCleanupRef,
}: BodyProps) {
  const slideRootRef = useRef<HTMLDivElement>(null);
  const freeLayerRef = useRef<HTMLDivElement>(null);
  const flowAreaRef = useRef<HTMLDivElement>(null);
  const flowContentRef = useRef<HTMLDivElement>(null);
  // Jediný sdílený ref pro VŠECHNA gesta na slidu (framed drag, flow promote,
  // reorder i pan celého plátna). Nové gesto vždy nejdřív ukončí to předchozí.
  const localDragCleanupRef = useRef<(() => void) | null>(null);
  const activeDragCleanupRef = gestureCleanupRef ?? localDragCleanupRef;
  const beginGesture = useCallback((cleanup: () => void) => {
    const prev = activeDragCleanupRef.current;
    activeDragCleanupRef.current = null;
    prev?.();
    activeDragCleanupRef.current = cleanup;
  }, [activeDragCleanupRef]);
  const endGesture = useCallback((cleanup: () => void) => {
    if (activeDragCleanupRef.current === cleanup) activeDragCleanupRef.current = null;
  }, [activeDragCleanupRef]);

  const [flowScale, setFlowScale] = useState(1);
  const theme = getPresentationTheme(themeId ?? slide?.themeId);



  const lessonPresentation = slide?.presentationSource === "lesson";
  const explicitTheme = lessonPresentation ? undefined : (themeId ?? slide?.themeId);
  // Vlastní pozadí snímku (např. pastelová barva bloku z lekce) rozhoduje
  // o barvě textu – jinak vznikal světlý text na světlém pozadí.
  const isDark = resolveSlideIsDark(slide, lessonPresentation ? false : (explicitTheme ? theme.isDark : darkMode));
  const headlineColors = headlineColorsForBackground(theme.primaryColor, theme.secondaryColor, isDark);
  const layout: SlideLayout = (slide?.layout as SlideLayout) || "full";
  const headline: string = slide?.projector?.headline || "";
  const fontScale = combinedProjectorFontScale(slide?.projector?.fontScale, projectorFontScale);
  const rawBlocks: Block[] = slide?.blocks || [];
  const clickAnimations = slideClickAnimations(rawBlocks);
  const shouldAnimateBlocks = animateBlocks ?? true;
  const animationForBlock = (block: Block, children: React.ReactNode, className = "") => {
    const index = rawBlocks.findIndex((item) => item.id === block.id);
    const clickPosition = clickAnimations.findIndex((item) => item.id === block.id);
    const revealed = clickPosition < 0 || typeof animationRevealCount !== "number" || clickPosition < animationRevealCount;
    return <SlideBlockAnimationView
      block={block}
      index={Math.max(0, index)}
      play={shouldAnimateBlocks && (!editable || animationPreviewKey > 0)}
      playbackKey={editable ? animationPreviewKey : `${slide?.slideId ?? "slide"}-${index}`}
      revealed={revealed}
      className={className}
    >{children}</SlideBlockAnimationView>;
  };
  const heroImage: string | undefined = slide?.heroImage;
  const hideEmptyEditorPlaceholders = slide?.hideEmptyEditorPlaceholders === true;

  // Apply progressive-reveal transformation when not editing.
  const allBlocks: Block[] = !editable && typeof revealStep === "number"
    ? rawBlocks.map((b) => {
        if (b.type !== "bullet_list" || !b.props?.revealMode) return b;
        const step = Math.max(0, revealStep);
        if (Array.isArray(b.props.items)) {
          return { ...b, props: { ...b.props, items: (b.props.items as string[]).slice(0, step) } } as Block;
        }
        if (typeof b.props.html === "string") {
          // Keep first N <li> elements and drop the rest.
          const html = b.props.html as string;
          let kept = 0;
          const truncated = html.replace(/<li\b[^>]*>[\s\S]*?<\/li>/gi, (m) => {
            kept += 1;
            return kept <= step ? m : "";
          });
          return { ...b, props: { ...b.props, html: truncated } } as Block;
        }
        return b;
      })
    : rawBlocks;

  // Volné umístění (opt-in): bloky s `frame` jdou do absolutní vrstvy,
  // ostatní zůstávají v původním lineárním flow.
  const framedBlocks = allBlocks
    .map((b) => ({ block: b, frame: getBlockFrame(b) }))
    .filter((x): x is { block: Block; frame: BlockFrame } => !!x.frame);
  const blocks: Block[] = allBlocks.filter((b) => !getBlockFrame(b));

  /**
   * V editoru lekce smí volné rozmístění přesahovat pod spodní hranu 16:9 plátna.
   * Prezentace má pevný poměr 16:9, proto obsah proporčně zmenšíme, aby se celý
   * vešel (stejné relativní rozmístění, jen menší měřítko) a karty se nepřekrývaly.
   */
  const freeFitScale = (() => {
    if (editable || framedBlocks.length === 0) return 1;
    const bottom = Math.max(100, ...framedBlocks.map((x) => x.frame.y + x.frame.h));
    const right = Math.max(100, ...framedBlocks.map((x) => x.frame.x + x.frame.w));
    return Math.min(1, 100 / bottom, 100 / right);
  })();


  /** Aktuální výběr (fáze 3) – pole ID, i pro jediný blok. */
  const selectedIds = selectedBlockIds && selectedBlockIds.length
    ? selectedBlockIds
    : selectedBlockId
      ? [selectedBlockId]
      : [];

  /** Aktivní zarovnávací vodítka během tažení. */
  const [guides, setGuides] = useState<SnapGuides | null>(null);
  /** Rámeček výběru tažením po prázdné ploše (v % plochy slidu). */
  const [marquee, setMarquee] = useState<BlockFrame | null>(null);

  /**
   * Zahájí společný posun všech vybraných bloků. Snapshot rámců se bere
   * v momentě zahájení gesta, takže se rozestupy nemění.
   */
  const beginMultiMove = useCallback(() => {
    if (selectedIds.length < 2 || !onChangeBlock) return null;
    const starts = framedBlocks
      .filter((x) => selectedIds.includes(x.block.id))
      .map((x) => ({ id: x.block.id, frame: x.frame }));
    if (starts.length < 2) return null;
    return (dx: number, dy: number) => {
      for (const s of starts) {
        onChangeBlock(s.id, (b: Block) => ({
          ...b,
          frame: clampBlockFrame({ ...s.frame, x: s.frame.x + dx, y: s.frame.y + dy }),
        }) as Block);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(selectedIds), JSON.stringify(framedBlocks.map((x) => [x.block.id, x.frame])), onChangeBlock]);

  /** Tažení rámečku po prázdné ploše slidu = výběr více bloků. */
  const startMarquee = (e: React.PointerEvent) => {
    const layer = freeLayerRef.current;
    if (!editable || !layer || !onSelectBlocks) return;
    const rect = layer.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const sx = ((e.clientX - rect.left) / rect.width) * 100;
    const sy = ((e.clientY - rect.top) / rect.height) * 100;
    let box: BlockFrame | null = null;
    const move = (ev: PointerEvent) => {
      const cx = ((ev.clientX - rect.left) / rect.width) * 100;
      const cy = ((ev.clientY - rect.top) / rect.height) * 100;
      box = {
        x: Math.min(sx, cx),
        y: Math.min(sy, cy),
        w: Math.abs(cx - sx),
        h: Math.abs(cy - sy),
      };
      setMarquee(box);
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", cleanup);
      setMarquee(null);
      endGesture(cleanup);
    };
    const finish = () => {
      const picked = box && box.w > 1 && box.h > 1
        ? framedBlocks
            .filter((x) =>
              x.frame.x < box!.x + box!.w &&
              x.frame.x + x.frame.w > box!.x &&
              x.frame.y < box!.y + box!.h &&
              x.frame.y + x.frame.h > box!.y)
            .map((x) => x.block.id)
        : [];
      cleanup();
      if (picked.length) onSelectBlocks(picked);
      else onSelectBlock?.(null);
    };
    beginGesture(cleanup);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", cleanup);
  };



  // Obsah se zmenší jen do hranice čitelnosti. Na projekci se případný
  // zbytek posouvá; počet ani pořadí snímků se za běhu relace nemění.
  useEffect(() => {
    const area = flowAreaRef.current;
    const content = flowContentRef.current;
    if (!area || !content) return;
    const update = () => {
      const availH = area.clientHeight;
      const contentH = content.scrollHeight;
      if (!availH || !contentH) return;
      setFlowScale(contentH > availH + 1 ? Math.max(READABLE_SCALE_FLOOR, availH / contentH) : 1);
    };

    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(area);
    ro.observe(content);
    return () => ro.disconnect();
  }, [slide, blocks.length, layout, fontScale]);

  useEffect(() => {
    if (!allowContentScroll || typeof contentScrollTop !== "number") return;
    const area = flowAreaRef.current;
    if (area && Math.abs(area.scrollTop - contentScrollTop) > 1) {
      area.scrollTop = Math.max(0, contentScrollTop);
    }
  }, [allowContentScroll, contentScrollTop, slide?.slideId]);

  // Flow blok po povýšení do frame zmizí z lineárního DOMu. Aktivní pointer
  // proto držíme na stabilním kořeni slidu a vždy ukončíme i při unmountu.
  useEffect(() => () => activeDragCleanupRef.current?.(), []);




  // Bílý text jen na wrapperu; potomci barvu dědí (`text-inherit`), takže
  // inline `style.color` z props konkrétního bloku vždy vyhraje.
  // Tmavý slide přebarví text bloků na bílou – kromě karet aktivit ([data-activity-surface]),
  // které mají vlastní čitelné barvy (jinak vznikl bílý text na krémové kartě).
  const blockTextScope = isDark
    ? "text-white [&_*:not([data-activity-surface],[data-activity-surface]_*)]:text-inherit [&_.bg-card:not([data-activity-surface],[data-activity-surface]_*)]:!bg-white/10 [&_.bg-muted\\/40:not([data-activity-surface],[data-activity-surface]_*)]:!bg-white/10 [&_.bg-muted\\/30:not([data-activity-surface],[data-activity-surface]_*)]:!bg-white/10 [&_.border:not([data-activity-surface],[data-activity-surface]_*)]:!border-white/20"
    : "";

  // Úroveň nadpisu z lekce (h1/h2 = hlavní téma, h3/h4 = podtéma) se přenáší
  // do velikosti titulku snímku – hierarchie z učebnice tak zůstane vidět.
  const headlineLevel = Number((slide as any)?.headlineLevel) || 0;
  const headlineSizeClass =
    layout === "title-only"
      ? "text-[5rem] text-center"
      : headlineLevel >= 4
        ? "text-[2.75rem]"
        : headlineLevel === 3
          ? "text-[3.25rem]"
          : headlineLevel === 2
            ? "text-[3.75rem]"
            : "text-[4.5rem]";

  // Mimo editor prázdný nadpis vůbec nerenderujeme – jinak zabírá výšku
  // a obsah slidu se pak překrývá.
  const headlineBackground = blockBackgroundStyle((slide as any)?.headlineBlockProps);
  const headlineText = (
    <EditableText
      editable={!!editable}
      value={headline}
      placeholder="Nadpis slidu"
      className={`font-heading font-semibold leading-tight ${headlineSizeClass}`}
      style={headlineBackground
        ? { color: "hsl(var(--foreground))" }
        : headlineTextStyle(headlineColors, isDark, [
            theme.gradient?.from, theme.gradient?.to,
            (slide as any)?.backgroundOverride?.color,
            (slide as any)?.backgroundOverride?.gradient?.from, (slide as any)?.backgroundOverride?.gradient?.to,
          ])}
      onCommit={(v) => onChangeHeadline?.(v)}
    />
  );
  const headlineEl = (!editable && !headline) || (editable && !headline && hideEmptyEditorPlaceholders)
    ? null
    : headlineBackground
      ? <div data-headline-background="true" className="w-full" style={headlineBackground}>{headlineText}</div>
      : headlineText;

  const startDrag = (blockId: string) => (e: React.PointerEvent) => {
    if (!onReorderBlock) return;
    e.preventDefault();
    e.stopPropagation();
    const pointerId = e.pointerId;
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      const el = document.elementFromPoint(ev.clientX, ev.clientY) as HTMLElement | null;
      const target = el?.closest("[data-slide-block-id]") as HTMLElement | null;
      const overId = target?.getAttribute("data-slide-block-id");
      if (!overId || overId === blockId) return;
      const toIndex = blocks.findIndex((x) => x.id === overId);
      if (toIndex >= 0) onReorderBlock(blockId, toIndex);
    };
    const cleanup = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("blur", cleanup);
      endGesture(cleanup);
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) cleanup();
    };
    beginGesture(cleanup);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("blur", cleanup);

  };

  /**
   * Tažení flow-bloku myší: po překonání 6px prahu se blok "povýší" do
   * absolutní vrstvy (dostane `frame` spočítaný z aktuální pozice) a drag
   * plynule pokračuje jako posun rámce.
   *
   * Textové bloky jsou `contenteditable`, proto se drag nezakazuje – při
   * překonání prahu se editovatelnému prvku jen odebere focus, takže rychlý
   * klik pořád spustí psaní, ale tažení funguje po celé ploše bloku.
   */
  const startPromoteDrag = (b: Block) => (e: React.PointerEvent) => {
    e.stopPropagation();
    if ((b as any).locked) {
      onSelectBlock?.(b.id);
      return;
    }
    if (!editable || !onChangeBlock) return;
    if (e.button !== 0) return;
    const targetEl = e.target as HTMLElement | null;
    if (targetEl?.closest("button, a, input, textarea, select, [data-no-block-drag]")) {
      return;
    }
    const editableTarget = targetEl?.closest("[contenteditable]") as HTMLElement | null;
    // Text už je v editaci → tažení myší je označování textu, drag nespouštíme.
    if (isTextEditingActive(editableTarget)) {
      onSelectBlock?.(b.id);
      return;
    }

    const el = e.currentTarget as HTMLElement;
    const dragTarget = slideRootRef.current;
    if (!dragTarget) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const pointerId = e.pointerId;
    let startFrame: BlockFrame | null = null;
    let layerRect: DOMRect | null = null;

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      if (!startFrame) {
        if (Math.abs(ev.clientX - startX) < PROMOTE_THRESHOLD && Math.abs(ev.clientY - startY) < PROMOTE_THRESHOLD) return;
        const layer = freeLayerRef.current;
        if (!layer) return;
        const lr = layer.getBoundingClientRect();
        if (!lr.width || !lr.height) return;
        const rect = el.getBoundingClientRect();
        layerRect = lr;
        // Tažení vyhrává nad editací textu – zrušíme focus i výběr.
        if (editableTarget) {
          editableTarget.blur();
          window.getSelection?.()?.removeAllRanges();
        }
        const rawW = (rect.width / lr.width) * 100;
        const rawH = (rect.height / lr.height) * 100;
        const cappedW = Math.min(rawW, 80);
        const cappedH = b.type === "image" && rawW > 0
          ? rawH * (cappedW / rawW)
          : rawH;
        startFrame = clampBlockFrame({
          x: ((rect.left - lr.left) / lr.width) * 100,
          y: ((rect.top - lr.top) / lr.height) * 100,
          w: cappedW,
          h: cappedH,
        });
        onSelectBlock?.(b.id);
        onChangeBlock(b.id, (prev: Block) => ({ ...prev, frame: startFrame } as Block));
      }
      if (!startFrame || !layerRect) return;
      ev.preventDefault();
      const dx = ((ev.clientX - startX) / layerRect.width) * 100;
      const dy = ((ev.clientY - startY) / layerRect.height) * 100;
      const next = applyFrameDrag(startFrame, "move", dx, dy);
      onChangeBlock(b.id, (prev: Block) => ({ ...prev, frame: next } as Block));
    };
    const cleanup = () => {
      dragTarget.removeEventListener("pointermove", move);
      dragTarget.removeEventListener("pointerup", finish);
      dragTarget.removeEventListener("pointercancel", finish);
      dragTarget.removeEventListener("lostpointercapture", finish);
      window.removeEventListener("blur", cleanup);
      if (dragTarget.hasPointerCapture?.(pointerId)) dragTarget.releasePointerCapture(pointerId);
      endGesture(cleanup);
    };
    const finish = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) cleanup();
    };

    // Nikdy nesmí současně žít dvě gesta na slidu – nové vždy ukončí předchozí,
    // ať proběhlo na jakémkoliv bloku a jakoukoliv cestou.
    beginGesture(cleanup);

    dragTarget.setPointerCapture?.(pointerId);
    dragTarget.addEventListener("pointermove", move);
    dragTarget.addEventListener("pointerup", finish);
    dragTarget.addEventListener("pointercancel", finish);
    dragTarget.addEventListener("lostpointercapture", finish);
    window.addEventListener("blur", cleanup);
  };

  const renderBlock = (b: Block, sliceIndex: number, asCard?: boolean) => {
    const globalIndex = blocks.findIndex((x) => x.id === b.id);
    // Blok si nese vlastní podbarvení z lekce – kontrast textu se proto počítá
    // pro každý barevný blok zvlášť, ne jen jednou pro celý snímek.
    const contrastClass = blockContrastClass(b, isDark, blockBackgroundSlideColor((b.props as any) || null));
    const manualHeight = getGroupChildHeight(b);
    const shell = (
      <BlockShell
        editable={editable}
        index={globalIndex}
        total={blocks.length}
        blockId={b.id}
        selected={selectedBlockId === b.id}
        onSelect={() => onSelectBlock?.(b.id)}
        onDragStart={onReorderBlock ? startDrag(b.id) : undefined}
        onMove={(dir) => onMoveBlock?.(b.id, dir)}
        onDelete={() => onDeleteBlock?.(b.id)}
      >
        {animationForBlock(b, editable ? (
          <EditableBlock
            block={b}
            editable={!(b as any).locked}
            showCorrectAnswers={showCorrectAnswers}
            asCard={asCard}
            onChange={(patch) => onChangeBlock?.(b.id, patch)}
          />
        ) : <EditableBlock block={b} showCorrectAnswers={showCorrectAnswers} asCard={asCard} />)}
      </BlockShell>
    );

    if (!editable) return <div key={b.id} className={contrastClass} data-slide-transition-match={slideTransitionMatchKey(b) || undefined} style={{ ...(manualHeight ? { minHeight: manualHeight } : {}), opacity: Math.max(0.1, Math.min(1, Number((b.props as any)?.opacity ?? 100) / 100)) }}>{shell}</div>;

    return (
      <div
        key={b.id}
        className={`touch-none cursor-move ${contrastClass}`}
        data-no-pan="true"
        style={{ ...(manualHeight ? { minHeight: manualHeight } : {}), opacity: Math.max(0.1, Math.min(1, Number((b.props as any)?.opacity ?? 100) / 100)) }}
        onPointerDown={startPromoteDrag(b)}
      >
        {shell}
      </div>
    );
  };



  let body: React.ReactNode = null;
  const groupMinHeight = Number((slide as any)?.groupMinHeight);
  const groupHeightStyle = Number.isFinite(groupMinHeight) && groupMinHeight > 0
    ? { minHeight: groupMinHeight }
    : undefined;

  if (layout === "title-only") {
    body = <div className="flex-1 flex items-center justify-center">{headlineEl}</div>;
  } else if (layout === "two-cols") {
    const cols = splitIntoColumns(blocks, 2);
    body = (
      <>
        {headlineEl}
        <div data-slide-group="two-cols" className={`grid grid-cols-2 gap-8 w-full ${blockTextScope}`} style={{ zoom: fontScale, ...groupHeightStyle } as any}>
          {cols.map((col, ci) => (
            <div key={ci} className="space-y-6">
              {col.map((b, i) => renderBlock(b, i))}
            </div>
          ))}
        </div>
      </>
    );
  } else if (layout === "three-cols") {
    const cols = splitIntoColumns(blocks, 3);
    body = (
      <>
        {headlineEl}
        <div data-slide-group="three-cols" className={`grid grid-cols-3 gap-6 w-full ${blockTextScope}`} style={{ zoom: fontScale, ...groupHeightStyle } as any}>
          {cols.map((col, ci) => (
            <div key={ci} className="space-y-4">
              {col.map((b, i) => renderBlock(b, i, true))}
            </div>
          ))}
        </div>
      </>
    );
  } else if ((layout === "img-left" || layout === "img-right") && isHeroBannerSlide(slide, blocks.length)) {
    body = (
      <>
        {headlineEl}
        <div data-slide-group="hero-banner" className="w-full space-y-6">
          <HeroImageSlot url={heroImage} editable={editable} onChange={onChangeHeroImage} banner />
          {blocks.length > 0 && (
            <div className={`space-y-6 ${blockTextScope}`} style={{ zoom: fontScale } as any}>
              {blocks.map((b, i) => renderBlock(b, i))}
            </div>
          )}
        </div>
      </>
    );
  } else if (layout === "img-left" || layout === "img-right") {
    const imgFirst = layout === "img-left";
    const imageCol = (
      <div className="h-[520px]">
        <HeroImageSlot url={heroImage} editable={editable} onChange={onChangeHeroImage} />
      </div>
    );
    const textCol = (
      <div className={`space-y-6 ${blockTextScope}`} style={{ zoom: fontScale } as any}>
        {blocks.map((b, i) => renderBlock(b, i))}
      </div>
    );
    body = (
      <>
        {headlineEl}
        <div className="grid grid-cols-2 gap-10 w-full items-start">
          {imgFirst ? imageCol : textCol}
          {imgFirst ? textCol : imageCol}
        </div>
      </>
    );
  } else {
    body = (
      <>
        {headlineEl}
        <div data-slide-group="full" className={`w-full space-y-6 ${blockTextScope}`} style={{ zoom: fontScale, ...groupHeightStyle } as any}>
          {blocks.length === 0 && framedBlocks.length === 0 && (slide?.type === "activity" || slide?.type === "studio_step") && slide?.activitySpec ? (
            <ActivitySpecPreview spec={slide.activitySpec} revealAnswers={showCorrectAnswers} showEditorHint={!!editable} />
          ) : blocks.length === 0 && framedBlocks.length === 0 && editable && !hideEmptyEditorPlaceholders ? (
            <div className="text-white/40 text-center text-lg py-8 border-2 border-dashed border-white/15 rounded-xl">
              Přidejte text, odrážky nebo obrázek pomocí tlačítek pod náhledem.
            </div>
          ) : (
            blocks.map((b, i) => renderBlock(b, i))
          )}
        </div>
      </>
    );
  }

  return (
    <div
      ref={slideRootRef}
      data-slide-root="true"

      className={`relative flex h-full flex-col ${editable ? "" : "overflow-hidden"} ${
        isDark ? "text-white" : "text-foreground"
      }`}
      onPointerDown={
        editable && onSelectBlock
          ? (e) => {
              const target = e.target as HTMLElement;
              if (target.closest("[data-slide-block-id], [data-editable-text]")) return;
              if (drawMode || e.button !== 0) {
                onSelectBlock(null);
                return;
              }
              // Tažením po prázdné ploše vybereme více prvků; krátký klik zruší výběr.
              startMarquee(e);
            }
          : undefined
      }

    >

      <div
        ref={flowAreaRef}
        onScroll={onContentScroll}
        className={`flex-1 min-h-0 px-6 py-6 ${allowContentScroll && !editable ? "overflow-y-auto overflow-x-hidden" : "overflow-hidden"}`}
        data-testid={allowContentScroll ? "slide-flow-scroll" : undefined}
      >

        <div
          ref={flowContentRef}
          className="flex min-h-full w-full flex-col items-center justify-start gap-6"
          data-flow-scale={flowScale}
          style={{
            transform: flowScale < 1 ? `scale(${flowScale})` : undefined,
            transformOrigin: "top center",
          }}
        >
          {body}
        </div>
      </div>

      {/* Vrstva ručního kreslení (tahy tužkou) – nad obsahem, pod volnými bloky */}
      <SlideDrawingLayer
        strokes={slide?.drawingStrokes}
        drawMode={drawMode}
        drawColor={drawColor}
        drawWidth={drawWidth}
        onAddStroke={onAddStroke}
      />

      {/* Vrstva volně umístěných bloků (jen bloky s `frame`) */}
      {(
        <div
          ref={freeLayerRef}
          data-free-fit-scale={freeFitScale < 1 ? freeFitScale.toFixed(4) : undefined}
          className={`pointer-events-none absolute inset-0 ${blockTextScope}`}
          style={
            freeFitScale < 1
              ? {
                  // Rozměry vrstvy zůstávají 16:9; zmenšíme jen měřítko obsahu,
                  // takže i bloky pod spodní hranou se vejdou do snímku.

                  transform: `scale(${freeFitScale})`,
                  transformOrigin: "top left",
                }
              : undefined
          }
        >


          {/* Zarovnávací vodítka (fialová čárkovaná linka přes celý snímek) */}
          {editable && guides && (
            <div className="pointer-events-none absolute inset-0 z-[60]">
              {guides.v.map((v) => (
                <span
                  key={`v-${v}`}
                  data-snap-guide="v"
                  className="absolute top-0 h-full border-l border-dashed"
                  style={{ left: `${v}%`, borderColor: "#9B6CFF" }}
                />
              ))}
              {guides.h.map((h) => (
                <span
                  key={`h-${h}`}
                  data-snap-guide="h"
                  className="absolute left-0 w-full border-t border-dashed"
                  style={{ top: `${h}%`, borderColor: "#9B6CFF" }}
                />
              ))}
            </div>
          )}

          {/* Rámeček výběru tažením */}
          {editable && marquee && (
            <span
              data-marquee="true"
              className="absolute z-[59] rounded-sm border border-dashed"
              style={{
                left: `${marquee.x}%`,
                top: `${marquee.y}%`,
                width: `${marquee.w}%`,
                height: `${marquee.h}%`,
                borderColor: "#9B6CFF",
                background: "rgba(155,108,255,0.12)",
              }}
            />
          )}

          {framedBlocks.map(({ block, frame }, frameIndex) => (
             <div key={block.id} className={blockContrastClass(block, isDark, blockBackgroundSlideColor((block.props as any) || null))}>
            <FreeFrameBlock
              block={block}
              frame={frame}
              rotation={getBlockRotation(block)}
              zIndex={typeof block.zIndex === "number" ? block.zIndex : frameIndex + 1}
              editable={editable}
              selected={selectedIds.includes(block.id)}
              layerRef={freeLayerRef}
              onSelect={(opts) => onSelectBlock?.(block.id, opts)}
              otherFrames={framedBlocks
                .filter((x) => x.block.id !== block.id)
                .map((x) => x.frame)}
              onGuides={setGuides}
              beginMultiMove={beginMultiMove}
              onChangeFrame={
                onChangeBlock
                  ? (next) => onChangeBlock(block.id, (b: Block) => ({ ...b, frame: next }))
                  : undefined
              }
              onChangeRotation={
                onChangeBlock
                  ? (deg) =>
                      onChangeBlock(block.id, (b: Block) => ({
                        ...b,
                        props: { ...(b.props || {}), rotation: deg },
                      }))
                  : undefined
              }
              onDelete={onDeleteBlock ? () => onDeleteBlock(block.id) : undefined}
              beginGesture={beginGesture}
              endGesture={endGesture}

            >
              {animationForBlock(block, editable ? (
                <EditableBlock
                  block={block}
                  editable={!(block as any).locked}
                  showCorrectAnswers={showCorrectAnswers}
                  framed
                  onChange={(patch) => onChangeBlock?.(block.id, patch)}
                />
              ) : <EditableBlock block={block} showCorrectAnswers={showCorrectAnswers} framed />, "h-full w-full")}
            </FreeFrameBlock>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}


/* ---------- Scaled canvas wrapper ---------- */

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 4;

const SlideCanvas = ({
  fit = true,
  darkMode = true,
  themeId,
  zoom = 1,
  absoluteScale = null,
  pan = { x: 0, y: 0 },
  onZoomChange,
  onPanChange,
  transparentStage = false,
  ...rest
}: CanvasProps) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [panning, setPanning] = useState(false);
  // Sdílený koordinátor gest pro pan plátna i drag bloků uvnitř SlideBody.
  const gestureCleanupRef = useRef<(() => void) | null>(null);
  const beginGesture = useCallback((cleanup: () => void) => {
    const prev = gestureCleanupRef.current;
    gestureCleanupRef.current = null;
    prev?.();
    gestureCleanupRef.current = cleanup;
  }, []);
  const endGesture = useCallback((cleanup: () => void) => {
    if (gestureCleanupRef.current === cleanup) gestureCleanupRef.current = null;
  }, []);
  // Při odmountování plátna nesmí přežít žádné gesto.
  useEffect(() => () => {
    const pending = gestureCleanupRef.current;
    gestureCleanupRef.current = null;
    pending?.();
  }, []);


  // Explicit 16:9 box computed from the *available* space of the parent element
  // (width AND height), so the canvas never overflows its container.
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    if (!fit) return;
    const el = frameRef.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const update = () => {
      const style = window.getComputedStyle(parent);
      const availW =
        parent.clientWidth - parseFloat(style.paddingLeft || "0") - parseFloat(style.paddingRight || "0");
      const availH =
        parent.clientHeight - parseFloat(style.paddingTop || "0") - parseFloat(style.paddingBottom || "0");
      if (availW > 0 && availH > 0) {
        const w = Math.min(availW, (availH * STAGE_W) / STAGE_H);
        const h = (w * STAGE_H) / STAGE_W;
        setBox({ w, h });
        setScale(w / STAGE_W);
        return;
      }
      // Fallback: parent has no definite height → keep width-driven aspect-video sizing.
      setBox(null);
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      setScale(Math.min(w / STAGE_W, h / STAGE_H));
    };
    update();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(update);
    ro.observe(el);
    ro.observe(parent);
    return () => ro.disconnect();
  }, [fit]);

  // Zoom kolečkem myši s kotvou pod kurzorem (Miro/Figma chování).
  useEffect(() => {
    const el = frameRef.current;
    if (!el || !fit || absoluteScale) return;
    const handleWheel = (e: WheelEvent) => {
      e.preventDefault();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
      const nextZoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom * Math.exp(-dy * 0.0015)));
      if (nextZoom === zoom || !onZoomChange) return;
      const rect = el.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const effective = scale * zoom;
      const centerX = rect.width / 2 + pan.x;
      const centerY = rect.height / 2 + pan.y;
      const topLeftX = centerX - (STAGE_W * effective) / 2;
      const topLeftY = centerY - (STAGE_H * effective) / 2;
      const k = nextZoom / zoom;
      const newTopLeftX = px - (px - topLeftX) * k;
      const newTopLeftY = py - (py - topLeftY) * k;
      const newCenterX = newTopLeftX + (STAGE_W * scale * nextZoom) / 2;
      const newCenterY = newTopLeftY + (STAGE_H * scale * nextZoom) / 2;
      onZoomChange(nextZoom);
      onPanChange?.({ x: newCenterX - rect.width / 2, y: newCenterY - rect.height / 2 });
    };
    el.addEventListener("wheel", handleWheel, { passive: false });
    return () => el.removeEventListener("wheel", handleWheel);
  }, [fit, absoluteScale, zoom, pan, scale, onZoomChange, onPanChange]);

  // Pan tažením prázdné plochy (neblokujeme interakce s bloky/ovládacími prvky).
  // Sdílí stejný koordinátor gest jako drag bloků – nové gesto vždy ukončí staré.
  const startPan = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (
      target.closest(
        '[data-slide-block-id], [data-no-pan], [data-slide-drawing-layer], [data-editable-text], button, a, input, textarea, select, [role="slider"], [contenteditable="true"]'
      )
    ) {
      return;
    }
    if ((rest as any).drawMode) return;
    e.preventDefault();
    // `currentTarget` je v asynchronních callbackech už null – držíme si element.
    const el = e.currentTarget as HTMLDivElement;
    const pointerId = e.pointerId;
    const startX = e.clientX;
    const startY = e.clientY;
    const startPan = { ...pan };

    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointerId) return;
      onPanChange?.({ x: startPan.x + (ev.clientX - startX), y: startPan.y + (ev.clientY - startY) });
    };
    const cleanup = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", finish);
      el.removeEventListener("pointercancel", finish);
      el.removeEventListener("lostpointercapture", finish);
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("pointercancel", finish);
      window.removeEventListener("blur", cleanup);
      try {
        if (el.hasPointerCapture?.(pointerId)) el.releasePointerCapture(pointerId);
      } catch {
        /* pointer už není zachycen */
      }
      setPanning(false);
      endGesture(cleanup);
    };
    const finish = (ev: PointerEvent) => {
      if (ev.pointerId === pointerId) cleanup();
    };

    beginGesture(cleanup);
    setPanning(true);
    try {
      el.setPointerCapture?.(pointerId);
    } catch {
      /* capture nemusí být dostupný */
    }
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", finish);
    el.addEventListener("pointercancel", finish);
    el.addEventListener("lostpointercapture", finish);
    window.addEventListener("pointerup", finish);
    window.addEventListener("pointercancel", finish);
    window.addEventListener("blur", cleanup);
  };


  const lessonPresentation = (rest as any).slide?.presentationSource === "lesson";
  const effectiveThemeId = lessonPresentation ? undefined : (themeId ?? (rest as any).slide?.themeId);

  const theme = getPresentationTheme(effectiveThemeId);
  const bgOverride = slideBackgroundOverrideStyle((rest as any).slide);
  let bgStyle: React.CSSProperties = lessonPresentation
    ? {
        ...((({ background: _background, ...tokens }) => tokens)(themeStageStyle(theme) as any)),
        backgroundColor: "hsl(var(--background))",
        backgroundImage: "none",
      }
    : effectiveThemeId
    ? themeStageStyle(theme)
    : darkMode
      ? { background: "linear-gradient(135deg, #1a1a2e, #16213e, #0f3460)", ...themeStageStyle(theme) }
      : { background: "hsl(var(--background))", ...themeStageStyle(theme), backgroundImage: "none" as any };

  if (transparentStage && !bgOverride) {
    const { background: _b, backgroundImage: _bi, backgroundColor: _bc, ...tokensOnly } = bgStyle as any;
    bgStyle = { ...tokensOnly, background: "transparent" } as React.CSSProperties;
  }

  if (bgOverride) {
    // Shorthand `background` se nesmí mísit s explicitními vlastnostmi – nejdřív ho odstraníme.
    const { background: _bg, backgroundImage: _bgi, backgroundColor: _bgc, ...withoutBg } = bgStyle as any;
    bgStyle = { ...withoutBg, ...bgOverride } as React.CSSProperties;
  }


  const body = (
    <SlideBody
      darkMode={lessonPresentation ? false : darkMode}
      themeId={effectiveThemeId}
      gestureCleanupRef={gestureCleanupRef}
      {...rest}
    />
  );


  if (!fit) {
    return (
      <div className="relative" style={{ width: STAGE_W, height: STAGE_H, ...bgStyle }}>
        {body}
      </div>
    );
  }

  // Pevný zoom (např. 150 %) – plátno má reálné rozměry a scrolluje se v rodiči.
  if (absoluteScale) {
    return (
      <div
        className={`relative rounded-xl shadow-lg border border-border ${
          (rest as any).editable ? "overflow-visible" : "overflow-hidden"
        }`}
        style={{ ...bgStyle, width: STAGE_W * absoluteScale, height: STAGE_H * absoluteScale }}
      >
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{ width: `${STAGE_W}px`, height: `${STAGE_H}px`, transform: `scale(${absoluteScale})` }}
        >
          {body}
        </div>
      </div>
    );
  }

  const effectiveScale = scale * zoom;

  return (
    <div
      ref={frameRef}
      onPointerDown={startPan}
      className={`relative mx-auto max-h-full max-w-full rounded-xl shadow-lg border border-border ${
        (rest as any).editable ? "overflow-visible" : "overflow-hidden"
      } ${box ? "" : "aspect-video w-full"} ${(rest as any).editable ? "cursor-grab" : ""} ${
        panning ? "cursor-grabbing" : ""
      }`}
      style={box ? { ...bgStyle, width: box.w, height: box.h } : bgStyle}
    >
      <div
        className="absolute left-1/2 top-1/2 origin-center"

        style={{
          width: `${STAGE_W}px`,
          height: `${STAGE_H}px`,
          transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${effectiveScale})`,
        }}
      >
        {body}
      </div>
    </div>
  );

};

export default SlideCanvas;
