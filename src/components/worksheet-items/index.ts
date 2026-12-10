export type { WorksheetItemProps, ItemAnswer } from "./types";

export { default as MCQItem } from "./MCQItem";
export { default as TrueFalseItem } from "./TrueFalseItem";
export { default as FillBlankItem } from "./FillBlankItem";
export { default as MatchingItem } from "./MatchingItem";
export { default as OrderingItem } from "./OrderingItem";
export { default as ShortAnswerItem } from "./ShortAnswerItem";
export { default as OpenAnswerItem } from "./OpenAnswerItem";
export { default as OfflineActivityItem } from "./OfflineActivityItem";
export { default as LayoutBlockItem } from "./LayoutBlockItem";
export { default as ActivityBlockItem } from "./ActivityBlockItem";
export { default as TableItem } from "./TableItem";
export { default as LessonVisualBlockItem } from "./LessonVisualBlockItem";
export { default as MindMapItem } from "./MindMapItem";
export { default as MethodStepsItem } from "./MethodStepsItem";
export { default as PracticeExamplesItem } from "./PracticeExamplesItem";

import type { ItemType } from "@/lib/worksheet-spec";
import type { FC } from "react";
import type { WorksheetItemProps } from "./types";

import MCQItem from "./MCQItem";
import TrueFalseItem from "./TrueFalseItem";
import FillBlankItem from "./FillBlankItem";
import MatchingItem from "./MatchingItem";
import OrderingItem from "./OrderingItem";
import ShortAnswerItem from "./ShortAnswerItem";
import OpenAnswerItem from "./OpenAnswerItem";
import OfflineActivityItem from "./OfflineActivityItem";
import LayoutBlockItem from "./LayoutBlockItem";
import ActivityBlockItem from "./ActivityBlockItem";
import ImageLabelPlayer from "./ImageLabelPlayer";
import TableItem from "./TableItem";
import LessonVisualBlockItem from "./LessonVisualBlockItem";
import MindMapItem from "./MindMapItem";
import MethodStepsItem from "./MethodStepsItem";
import PracticeExamplesItem from "./PracticeExamplesItem";

/** Registry mapping item type → renderer component */
export const ITEM_RENDERERS: Record<ItemType, FC<WorksheetItemProps>> = {
  mcq: MCQItem,
  true_false: TrueFalseItem,
  fill_blank: FillBlankItem,
  matching: MatchingItem,
  ordering: OrderingItem,
  short_answer: ShortAnswerItem,
  open_answer: OpenAnswerItem,
  offline_activity: OfflineActivityItem,
  section_header: LayoutBlockItem,
  write_lines: LayoutBlockItem,
  instruction_box: LayoutBlockItem,
  two_boxes: LayoutBlockItem,
  blank_box: LayoutBlockItem,
  qr_link: LayoutBlockItem,
  flow_steps: LayoutBlockItem,
  crossword: ActivityBlockItem,
  word_search: ActivityBlockItem,
  sorting: ActivityBlockItem,
  flashcards: ActivityBlockItem,
  image_label: ImageLabelPlayer,
  image_hotspot: ActivityBlockItem,
  lesson_reference: ActivityBlockItem,
  table: TableItem,
  image: LessonVisualBlockItem,
  image_text: LessonVisualBlockItem,
  gallery: LessonVisualBlockItem,
  callout: LessonVisualBlockItem,
  mind_map: MindMapItem,
  method_steps: MethodStepsItem,
  practice_examples: PracticeExamplesItem,
  page_break: LayoutBlockItem,
  spacer: LayoutBlockItem,
};
