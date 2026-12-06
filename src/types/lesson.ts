export type IntegrationCategory = 'NLS' | 'AI' | 'ATNM';

export type IntegrationMode = 'SINGLE' | 'DOUBLE' | 'ALL_THREE';

export type EducationLevel = 'TIEU_HOC' | 'THCS' | 'THPT';

export type GeminiModelId =
  | 'gemini-2.5-flash'
  | 'gemini-2.5-pro'
  | 'gemini-3.1-pro-preview';

export interface CategoryColors {
  NLS: string;
  AI: string;
  ATNM: string;
}

export interface EnabledCategories {
  NLS: boolean;
  AI: boolean;
  ATNM: boolean;
}

export interface AppConfig {
  apiKey: string;
  model: GeminiModelId;
  level: EducationLevel;
  subject: string;
  enabledCategories: EnabledCategories;
  colors: CategoryColors;
}

export interface DocxParagraph {
  /** Deterministic identifier mapped 1-to-1 with XML traversal (e.g. P_0, P_1) */
  id: string;
  /** Raw zero-based index among ALL <w:p> nodes in word/document.xml */
  domIndex: number;
  /** Extracted plain text for display and AI context analysis */
  text: string;
  /** True when the <w:p> node resides inside a <w:tbl> table cell */
  inTable: boolean;
  /** True when styled as a heading or recognized CV 5512 section title */
  isHeading: boolean;
  /** Paragraph style name from <w:pStyle w:val="..." /> if available */
  styleName: string;
  /** True if the paragraph contains OMML/MathType formulas (<m:oMath>) */
  hasMath: boolean;
  /** True if the paragraph contains embedded drawings/images */
  hasDrawing: boolean;
  /** Detected lesson section ID this paragraph belongs to (e.g. "L_1") */
  lessonId: string;
}

export interface DetectedLessonSection {
  /** Unique identifier within the parsed document (e.g. "L_1", "L_2") */
  id: string;
  /** 1-based sequence index */
  index: number;
  /** Detected human-readable title of the lesson */
  title: string;
  /** Short excerpt of main objective/content for quick teacher recognition */
  summary: string;
  /** Inclusive start index in ParsedDocxDocument.paragraphs */
  startIdx: number;
  /** Inclusive end index in ParsedDocxDocument.paragraphs */
  endIdx: number;
  /** Start paragraph ID (e.g. P_0) */
  startParagraphId: string;
  /** End paragraph ID (e.g. P_24) */
  endParagraphId: string;
  /** Total non-empty paragraphs inside this lesson */
  paragraphCount: number;
}

export interface ParsedDocxDocument {
  fileName: string;
  fileSize: number;
  arrayBuffer: ArrayBuffer;
  paragraphs: DocxParagraph[];
  detectedLessons: DetectedLessonSection[];
  stats: {
    totalParagraphs: number;
    tableParagraphs: number;
    mathParagraphs: number;
    drawingParagraphs: number;
    lessonCount: number;
  };
}

export interface IntegrationSuggestion {
  /** Unique UI identifier for React state & editing */
  uid: string;
  /** Anchor paragraph ID (e.g., "P_12") */
  target_id: string;
  /** Detected lesson section ID (e.g., "L_1") */
  lesson_id: string;
  /** Human-readable lesson title where this suggestion belongs */
  lesson_title: string;
  /** Domain pillar: Năng lực số, Giáo dục AI, An toàn mạng */
  category: IntegrationCategory;
  /** Official indicator code (e.g., "1.2.TC1a", "AI-M2", "ATNM-01") */
  indicator_code: string;
  /** Human-readable section/activity label */
  location_label: string;
  /** Short pedagogical integration text to be inserted below target_id */
  inserted_text: string;
  /** Whether teacher has approved this suggestion for .docx export */
  enabled: boolean;
}

export type LessonProcessingStatus =
  | 'idle'
  | 'parsing'
  | 'ready'
  | 'analyzing'
  | 'completed'
  | 'exporting'
  | 'error';

export interface LessonWorkspaceItem {
  id: string;
  fileName: string;
  fileSize: number;
  status: LessonProcessingStatus;
  progressPercent: number;
  progressMessage: string;
  errorMessage: string | null;
  parsedDoc: ParsedDocxDocument | null;
  /** Selected sub-lesson IDs inside this .docx file to analyze */
  selectedLessonIds: string[];
  suggestions: IntegrationSuggestion[];
  analyzedAt: string | null;
  modelUsed: GeminiModelId | null;
  exportedCount: number;
}

export interface HistoryRecord {
  id: string;
  fileName: string;
  processedAt: string;
  level: EducationLevel;
  subject: string;
  model: GeminiModelId;
  totalParagraphs: number;
  counts: {
    NLS: number;
    AI: number;
    ATNM: number;
    total: number;
  };
  suggestions: Array<Omit<IntegrationSuggestion, 'uid'>>;
}
