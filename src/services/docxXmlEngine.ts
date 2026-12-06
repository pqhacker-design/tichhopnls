import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import type {
  CategoryColors,
  DetectedLessonSection,
  DocxParagraph,
  IntegrationCategory,
  IntegrationSuggestion,
  ParsedDocxDocument,
} from '../types/lesson';

export const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
export const M_NS = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
export const XML_NS = 'http://www.w3.org/XML/1998/namespace';

const CATEGORY_WORD_PREFIX: Record<IntegrationCategory, string> = {
  NLS: 'Tích hợp Năng lực số',
  AI: 'Tích hợp Giáo dục AI',
  ATNM: 'Tích hợp An toàn mạng',
};

/**
 * Retrieve all <w:p> nodes in exact document reading order,
 * including paragraphs inside tables (<w:tbl><w:tr><w:tc><w:p>) and nested structures.
 */
function getParagraphElements(xmlDoc: Document): Element[] {
  const byNs = xmlDoc.getElementsByTagNameNS(W_NS, 'p');
  if (byNs.length > 0) {
    return Array.from(byNs);
  }
  return Array.from(xmlDoc.getElementsByTagName('w:p'));
}

/**
 * Check whether an element is inside a Word table (<w:tc> or <w:tbl>).
 */
function isInsideTable(el: Element): boolean {
  let parent: Node | null = el.parentNode;
  while (parent && parent.nodeType === Node.ELEMENT_NODE) {
    const localName = (parent as Element).localName || (parent as Element).nodeName.replace(/^.*:/, '');
    if (localName === 'tc' || localName === 'tbl') {
      return true;
    }
    parent = parent.parentNode;
  }
  return false;
}

/**
 * Read paragraph style name from direct child <w:pPr><w:pStyle w:val="..."/>.
 */
function getParagraphStyleName(pEl: Element): string {
  for (let i = 0; i < pEl.childNodes.length; i++) {
    const child = pEl.childNodes[i];
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const el = child as Element;
    const local = el.localName || el.nodeName.replace(/^.*:/, '');
    if (local === 'pPr') {
      for (let j = 0; j < el.childNodes.length; j++) {
        const pChild = el.childNodes[j];
        if (pChild.nodeType !== Node.ELEMENT_NODE) continue;
        const pChildEl = pChild as Element;
        const pLocal = pChildEl.localName || pChildEl.nodeName.replace(/^.*:/, '');
        if (pLocal === 'pStyle') {
          return (
            pChildEl.getAttributeNS(W_NS, 'val') ||
            pChildEl.getAttribute('w:val') ||
            pChildEl.getAttribute('val') ||
            ''
          );
        }
      }
    }
  }
  return '';
}

/**
 * Extract plain readable text from a <w:p> without mutating its XML structure.
 * Also detects embedded OMML/MathType formulas and drawings/images.
 */
function extractParagraphInfo(pEl: Element): {
  text: string;
  hasMath: boolean;
  hasDrawing: boolean;
} {
  let text = '';
  let hasMath = false;
  let hasDrawing = false;

  const walk = (node: Node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const local = el.localName || el.nodeName.replace(/^.*:/, '');
    const ns = el.namespaceURI || '';

    // Skip deleted revision text (<w:del>) so we read clean current content
    if (local === 'del' || local === 'pPr' || local === 'rPr' || local === 'instrText') {
      return;
    }

    if (local === 'oMath' || local === 'oMathPara') {
      hasMath = true;
      const mathTexts: string[] = [];
      const collectMath = (mNode: Node) => {
        if (mNode.nodeType !== Node.ELEMENT_NODE) return;
        const mEl = mNode as Element;
        const mLocal = mEl.localName || mEl.nodeName.replace(/^.*:/, '');
        if (mLocal === 't' && mEl.textContent) {
          mathTexts.push(mEl.textContent);
        }
        for (let i = 0; i < mEl.childNodes.length; i++) {
          collectMath(mEl.childNodes[i]);
        }
      };
      collectMath(el);
      const formulaText = mathTexts.join('').trim();
      text += formulaText ? ` [Công thức: ${formulaText}] ` : ' [Công thức toán OMML] ';
      return;
    }

    if (local === 'object' || local === 'OLEObject') {
      hasMath = true;
      text += ' [Đối tượng MathType/OLE] ';
      return;
    }

    if (local === 'drawing' || local === 'pict') {
      hasDrawing = true;
      return;
    }

    if (local === 't' && (ns === W_NS || el.nodeName === 'w:t' || ns === '')) {
      text += el.textContent ?? '';
      return;
    }

    if (local === 'tab') {
      text += ' ';
      return;
    }

    if (local === 'br' || local === 'cr') {
      text += '\n';
      return;
    }

    for (let i = 0; i < el.childNodes.length; i++) {
      walk(el.childNodes[i]);
    }
  };

  for (let i = 0; i < pEl.childNodes.length; i++) {
    walk(pEl.childNodes[i]);
  }

  // Collapse excess inline whitespace while preserving explicit newlines
  const normalized = text
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, idx, arr) => line.length > 0 || (idx > 0 && idx < arr.length - 1))
    .join('\n')
    .trim();

  return { text: normalized, hasMath, hasDrawing };
}

/**
 * Heuristic check for CV 5512 lesson plan headings to aid Live Diff Preview styling.
 */
function detectIsHeading(text: string, styleName: string): boolean {
  if (/heading|title|toc|subtitle/i.test(styleName)) {
    return true;
  }
  const trimmed = text.trim();
  if (trimmed.length === 0 || trimmed.length > 160) return false;

  if (/^(I|II|III|IV|V|VI)\.\s+/i.test(trimmed)) return true;
  if (/^(HOẠT ĐỘNG|Hoạt động)\s+\d+/i.test(trimmed)) return true;
  if (/^(TIẾT|BÀI|CHỦ ĐỀ|CHƯƠNG|KẾ HOẠCH BÀI DẠY|GIÁO ÁN)\b/.test(trimmed.toUpperCase())) {
    return true;
  }
  if (/^[1-4]\.\s+(Về kiến thức|Về năng lực|Về phẩm chất|Mục tiêu|Nội dung|Sản phẩm|Tổ chức thực hiện)/i.test(trimmed)) {
    return true;
  }
  return false;
}

/**
 * Check if a paragraph looks like a top-level CV 5512 lesson header or boundary marker.
 */
function isLessonStartMarker(p: DocxParagraph): 'plan_header' | 'lesson_title' | 'muc_tieu' | null {
  if (p.inTable) return null;
  const t = p.text.trim();
  if (t.length === 0 || t.length > 180) return null;

  // Ignore exercise references like "Bài tập 1:", "Bài 1 (SGK)"
  if (/^bài\s+tập\b/i.test(t) || /^bài\s+\d+\s*\(?sgk/i.test(t)) {
    return null;
  }

  if (/^(KẾ HOẠCH BÀI DẠY|GIÁO ÁN|PHỤ LỤC|TUẦN\s+\d+\s*[-–:])/i.test(t)) {
    return 'plan_header';
  }

  if (
    /^(BÀI|BÀI HỌC|CHỦ ĐỀ|CHƯƠNG|UNIT|LESSON|PERIOD|TIẾT\s*(THEO\s*PPCT|PPCT)?)\s*(\d+|[IVX]+)\s*[:.\-–\s]/i.test(
      t
    )
  ) {
    return 'lesson_title';
  }

  if (/^(I|A|1)\.\s*MỤC TIÊU\b/i.test(t)) {
    return 'muc_tieu';
  }

  return null;
}

/**
 * Automatically segment a single .docx file into individual lessons when a teacher uploads
 * a merged multi-lesson file (e.g., whole chapter or semester bundle), preserving exact global P_x IDs.
 */
function detectLessonsInParagraphs(
  paragraphs: DocxParagraph[],
  fallbackFileName: string
): DetectedLessonSection[] {
  if (paragraphs.length === 0) return [];

  // Step 1: Locate all "I. MỤC TIÊU" anchors (strongest CV 5512 per-lesson signal)
  const mucTieuIndices: number[] = [];
  const headerStartCandidates: number[] = [];

  paragraphs.forEach((p, idx) => {
    const marker = isLessonStartMarker(p);
    if (marker === 'muc_tieu') {
      mucTieuIndices.push(idx);
    } else if (marker === 'plan_header' || marker === 'lesson_title') {
      headerStartCandidates.push(idx);
    }
  });

  let startIndices: number[] = [];

  if (mucTieuIndices.length >= 2) {
    // Walk backwards up to 6 non-table short paragraphs before each "I. MỤC TIÊU"
    // to find the true top header of that lesson (e.g. KẾ HOẠCH BÀI DẠY / TUẦN / BÀI X)
    startIndices = mucTieuIndices.map((mtIdx, order) => {
      const prevMtIdx = order === 0 ? -1 : mucTieuIndices[order - 1];
      let bestStart = mtIdx;
      const lookbackLimit = Math.max(prevMtIdx + 1, mtIdx - 6);
      for (let j = mtIdx - 1; j >= lookbackLimit; j--) {
        const cand = paragraphs[j];
        if (cand.inTable) break;
        const m = isLessonStartMarker(cand);
        if (m === 'plan_header' || m === 'lesson_title') {
          bestStart = j;
        } else if (cand.text.length <= 120 && /^(ngày soạn|ngày dạy|tuần|tiết|môn|lớp|tên bài|chủ đề)/i.test(cand.text)) {
          bestStart = j;
        } else if (bestStart !== mtIdx && j < bestStart - 1) {
          break;
        }
      }
      return order === 0 ? 0 : bestStart;
    });
  } else if (headerStartCandidates.length >= 2) {
    // Fallback when lessons use "BÀI 1: ...", "BÀI 2: ..." without repeating "I. MỤC TIÊU"
    const merged: number[] = [];
    for (const idx of headerStartCandidates) {
      if (merged.length === 0) {
        merged.push(0);
      } else {
        const lastStart = merged[merged.length - 1];
        // Require at least 5 paragraphs between distinct lessons so adjacent header lines stay grouped
        if (idx - lastStart >= 5) {
          merged.push(idx);
        }
      }
    }
    startIndices = merged;
  } else {
    startIndices = [0];
  }

  // Deduplicate & sort strictly ascending
  const uniqueStarts = Array.from(new Set(startIndices)).sort((a, b) => a - b);
  if (uniqueStarts[0] !== 0) {
    uniqueStarts[0] = 0;
  }

  const sections: DetectedLessonSection[] = uniqueStarts.map((startIdx, i) => {
    const endIdx =
      i + 1 < uniqueStarts.length ? uniqueStarts[i + 1] - 1 : paragraphs.length - 1;
    const slice = paragraphs.slice(startIdx, endIdx + 1);

    // Pick best descriptive title within the first 6 paragraphs of the slice
    const headSlice = slice.slice(0, 6);
    const titlePara =
      headSlice.find((p) => isLessonStartMarker(p) === 'lesson_title') ||
      headSlice.find(
        (p) =>
          !p.inTable &&
          p.text.length >= 6 &&
          p.text.length <= 140 &&
          !/^(KẾ HOẠCH BÀI DẠY|GIÁO ÁN|I\.\s*MỤC TIÊU)/i.test(p.text.trim())
      ) ||
      slice[0];

    const rawTitle = titlePara?.text.trim() || fallbackFileName.replace(/\.docx$/i, '');
    const title =
      rawTitle.length > 96 ? `${rawTitle.slice(0, 93)}...` : rawTitle;

    // Extract a short summary line (knowledge objective or first body sentence)
    const summaryPara =
      slice.find(
        (p) =>
          p !== titlePara &&
          !p.isHeading &&
          p.text.length >= 25 &&
          !/^(ngày soạn|ngày dạy|giáo viên|trường|tổ)/i.test(p.text.trim())
      ) || slice[Math.min(1, slice.length - 1)];

    const rawSummary = summaryPara?.text.trim() || '';
    const summary =
      rawSummary.length > 130 ? `${rawSummary.slice(0, 127)}...` : rawSummary;

    const id = `L_${i + 1}`;
    for (let k = startIdx; k <= endIdx; k++) {
      paragraphs[k].lessonId = id;
    }

    return {
      id,
      index: i + 1,
      title,
      summary,
      startIdx,
      endIdx,
      startParagraphId: paragraphs[startIdx].id,
      endParagraphId: paragraphs[endIdx].id,
      paragraphCount: endIdx - startIdx + 1,
    };
  });

  return sections;
}

/**
 * Unpack a .docx File in the browser using JSZip and parse word/document.xml with DOMParser.
 * Preserves the raw binary ArrayBuffer untouched for lossless XML injection later.
 */
export async function parseDocxFile(file: File): Promise<ParsedDocxDocument> {
  if (!file.name.toLowerCase().endsWith('.docx')) {
    throw new Error(
      `Tệp "${file.name}" không đúng định dạng .docx. Nếu giáo án đang là tệp .doc cũ (Word 97–2003), vui lòng mở trong Microsoft Word và chọn Save As -> Word Document (.docx).`
    );
  }

  const arrayBuffer = await file.arrayBuffer();

  // Check ZIP magic header PK\x03\x04
  const headerBytes = new Uint8Array(arrayBuffer.slice(0, 4));
  if (
    headerBytes.length < 4 ||
    headerBytes[0] !== 0x50 ||
    headerBytes[1] !== 0x4b
  ) {
    throw new Error(
      `Tệp "${file.name}" không phải cấu trúc nén OpenXML (.docx) hợp lệ hoặc đã bị hỏng.`
    );
  }

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(arrayBuffer);
  } catch {
    throw new Error(
      `Không thể giải nén tệp "${file.name}". Vui lòng kiểm tra tệp có bị đặt mật khẩu hoặc bị lỗi định dạng hay không.`
    );
  }

  const docXmlEntry = zip.file('word/document.xml');
  if (!docXmlEntry) {
    throw new Error(
      `Tệp "${file.name}" thiếu thành phần lõi word/document.xml nên không phải giáo án Word (.docx) hợp lệ.`
    );
  }

  const xmlString = await docXmlEntry.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlString, 'application/xml');

  const parseError = xmlDoc.getElementsByTagName('parsererror');
  if (parseError.length > 0) {
    throw new Error(
      `Cấu trúc XML bên trong "${file.name}" bị lỗi cú pháp và không thể phân tích an toàn.`
    );
  }

  const allP = getParagraphElements(xmlDoc);
  const paragraphs: DocxParagraph[] = [];
  let tableParagraphs = 0;
  let mathParagraphs = 0;
  let drawingParagraphs = 0;

  allP.forEach((pEl, domIndex) => {
    const { text, hasMath, hasDrawing } = extractParagraphInfo(pEl);
    if (!text && !hasMath) {
      return; // Skip completely empty paragraphs
    }

    const inTable = isInsideTable(pEl);
    const styleName = getParagraphStyleName(pEl);
    const isHeading = detectIsHeading(text, styleName);

    if (inTable) tableParagraphs++;
    if (hasMath) mathParagraphs++;
    if (hasDrawing) drawingParagraphs++;

    paragraphs.push({
      id: `P_${paragraphs.length}`,
      domIndex,
      text: text || '[Công thức toán OMML]',
      inTable,
      isHeading,
      styleName,
      hasMath,
      hasDrawing,
      lessonId: 'L_1',
    });
  });

  if (paragraphs.length === 0) {
    throw new Error(
      `Không tìm thấy nội dung văn bản nào trong "${file.name}". Tệp có thể đang trống hoặc chỉ chứa hình ảnh quét (scan).`
    );
  }

  const detectedLessons = detectLessonsInParagraphs(paragraphs, file.name);

  return {
    fileName: file.name,
    fileSize: file.size,
    arrayBuffer,
    paragraphs,
    detectedLessons,
    stats: {
      totalParagraphs: paragraphs.length,
      tableParagraphs,
      mathParagraphs,
      drawingParagraphs,
      lessonCount: detectedLessons.length,
    },
  };
}

/**
 * Find direct child element by localName (namespace-safe).
 */
function findDirectChild(parent: Element, localName: string): Element | null {
  for (let i = 0; i < parent.childNodes.length; i++) {
    const node = parent.childNodes[i];
    if (node.nodeType !== Node.ELEMENT_NODE) continue;
    const el = node as Element;
    const local = el.localName || el.nodeName.replace(/^.*:/, '');
    if (local === localName) {
      return el;
    }
  }
  return null;
}

/**
 * Extract font family (<w:rFonts>) and font size (<w:sz>, <w:szCs>) from a paragraph's runs
 * so inserted nodes blend seamlessly with the lesson plan's typography (e.g., Times New Roman 13pt).
 */
function extractTypographyHints(pEl: Element): {
  rFonts: Element | null;
  sz: Element | null;
  szCs: Element | null;
} {
  const runs = pEl.getElementsByTagNameNS(W_NS, 'r');
  const runList = runs.length > 0 ? Array.from(runs) : Array.from(pEl.getElementsByTagName('w:r'));

  for (const run of runList) {
    const rPr = findDirectChild(run, 'rPr');
    if (!rPr) continue;
    const rFonts = findDirectChild(rPr, 'rFonts');
    const sz = findDirectChild(rPr, 'sz');
    const szCs = findDirectChild(rPr, 'szCs');
    if (rFonts || sz) {
      return { rFonts, sz, szCs };
    }
  }
  return { rFonts: null, sz: null, szCs: null };
}

/**
 * Build a synchronized <w:pPr> cloned from the target paragraph (or adjacent body sibling when target is a Heading)
 * so margins, indentation, line spacing, and table cell alignment match the original document.
 */
function buildSynchronizedPPr(xmlDoc: Document, targetP: Element): Element {
  const styleName = getParagraphStyleName(targetP);
  const isTargetHeading = /heading|title/i.test(styleName);

  // If target is a Heading, inspect its next <w:p> sibling for normal body formatting
  let sourceP: Element = targetP;
  if (isTargetHeading && targetP.nextSibling) {
    let sibling: Node | null = targetP.nextSibling;
    while (sibling) {
      if (sibling.nodeType === Node.ELEMENT_NODE) {
        const sEl = sibling as Element;
        const sLocal = sEl.localName || sEl.nodeName.replace(/^.*:/, '');
        if (sLocal === 'p') {
          const sStyle = getParagraphStyleName(sEl);
          if (!/heading|title/i.test(sStyle)) {
            sourceP = sEl;
          }
          break;
        }
      }
      sibling = sibling.nextSibling;
    }
  }

  const sourcePPr = findDirectChild(sourceP, 'pPr');
  if (!sourcePPr) {
    const pPr = xmlDoc.createElementNS(W_NS, 'w:pPr');
    const spacing = xmlDoc.createElementNS(W_NS, 'w:spacing');
    spacing.setAttributeNS(W_NS, 'w:before', '60');
    spacing.setAttributeNS(W_NS, 'w:after', '60');
    spacing.setAttributeNS(W_NS, 'w:line', '276');
    spacing.setAttributeNS(W_NS, 'w:lineRule', 'auto');
    pPr.appendChild(spacing);
    return pPr;
  }

  const cloned = sourcePPr.cloneNode(true) as Element;

  // Strip Heading pStyle, pageBreakBefore, keepNext, outlineLvl, and numPr so inserted integration text
  // never breaks section numbering or pollutes Word's Navigation/Table of Contents.
  const toRemove: Element[] = [];
  for (let i = 0; i < cloned.childNodes.length; i++) {
    const child = cloned.childNodes[i];
    if (child.nodeType !== Node.ELEMENT_NODE) continue;
    const cEl = child as Element;
    const local = cEl.localName || cEl.nodeName.replace(/^.*:/, '');
    if (
      local === 'numPr' ||
      local === 'outlineLvl' ||
      local === 'pageBreakBefore' ||
      local === 'keepNext' ||
      local === 'sectPr'
    ) {
      toRemove.push(cEl);
    } else if (local === 'pStyle') {
      const val =
        cEl.getAttributeNS(W_NS, 'val') ||
        cEl.getAttribute('w:val') ||
        cEl.getAttribute('val') ||
        '';
      if (/heading|title|toc/i.test(val)) {
        toRemove.push(cEl);
      }
    }
  }
  toRemove.forEach((node) => cloned.removeChild(node));

  return cloned;
}

/**
 * Normalize a CSS hex color string (e.g. "#0056B3") into OpenXML 6-char hex ("0056B3").
 */
function toOpenXmlHex(hexColor: string, fallback: string): string {
  const cleaned = hexColor.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
  return cleaned.length === 6 ? cleaned : fallback;
}

/**
 * Construct a single <w:r> run with italic formatting, category color, and inherited font hints.
 */
function createStyledRun(
  xmlDoc: Document,
  content: string,
  colorHex: string,
  bold: boolean,
  hints: { rFonts: Element | null; sz: Element | null; szCs: Element | null }
): Element {
  const r = xmlDoc.createElementNS(W_NS, 'w:r');
  const rPr = xmlDoc.createElementNS(W_NS, 'w:rPr');

  if (hints.rFonts) {
    rPr.appendChild(hints.rFonts.cloneNode(true));
  }
  if (bold) {
    rPr.appendChild(xmlDoc.createElementNS(W_NS, 'w:b'));
    rPr.appendChild(xmlDoc.createElementNS(W_NS, 'w:bCs'));
  }
  rPr.appendChild(xmlDoc.createElementNS(W_NS, 'w:i'));
  rPr.appendChild(xmlDoc.createElementNS(W_NS, 'w:iCs'));

  const color = xmlDoc.createElementNS(W_NS, 'w:color');
  color.setAttributeNS(W_NS, 'w:val', colorHex);
  rPr.appendChild(color);

  if (hints.sz) {
    rPr.appendChild(hints.sz.cloneNode(true));
  }
  if (hints.szCs) {
    rPr.appendChild(hints.szCs.cloneNode(true));
  }

  r.appendChild(rPr);

  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    if (idx > 0) {
      r.appendChild(xmlDoc.createElementNS(W_NS, 'w:br'));
    }
    const t = xmlDoc.createElementNS(W_NS, 'w:t');
    t.setAttributeNS(XML_NS, 'xml:space', 'preserve');
    t.textContent = line;
    r.appendChild(t);
  });

  return r;
}

/**
 * Inject approved integration suggestions directly into word/document.xml via DOM node insertion
 * (`parentNode.insertBefore(newNode, anchorNode.nextSibling)`), keeping all other .docx zip files,
 * tables, headers, footers, styles, images, and OMML/MathType formulas 100% untouched.
 */
export async function buildIntegratedDocxBlob(
  parsedDoc: ParsedDocxDocument,
  suggestions: IntegrationSuggestion[],
  colors: CategoryColors
): Promise<{ blob: Blob; outputFileName: string; insertedCount: number }> {
  const activeSuggestions = suggestions.filter(
    (s) => s.enabled && s.inserted_text.trim().length > 0
  );

  // Re-open original unmodified binary cleanly every export
  const zip = await JSZip.loadAsync(parsedDoc.arrayBuffer);
  const docEntry = zip.file('word/document.xml');
  if (!docEntry) {
    throw new Error('Không tìm thấy word/document.xml khi đóng gói giáo án.');
  }

  const xmlString = await docEntry.async('string');
  const xmlDoc = new DOMParser().parseFromString(xmlString, 'application/xml');
  const allP = getParagraphElements(xmlDoc);

  // Map P_x -> exact DOM <w:p> node
  const idToNode = new Map<string, Element>();
  parsedDoc.paragraphs.forEach((para) => {
    const node = allP[para.domIndex];
    if (node) {
      idToNode.set(para.id, node);
    }
  });

  // Group suggestions by target_id while preserving order
  const grouped = new Map<string, IntegrationSuggestion[]>();
  activeSuggestions.forEach((s) => {
    const list = grouped.get(s.target_id) ?? [];
    list.push(s);
    grouped.set(s.target_id, list);
  });

  const fallbackColors: Record<IntegrationCategory, string> = {
    NLS: '0056B3',
    AI: '6F42C1',
    ATNM: '198754',
  };

  let insertedCount = 0;

  grouped.forEach((items, targetId) => {
    const targetNode = idToNode.get(targetId);
    if (!targetNode || !targetNode.parentNode) return;

    const hints = extractTypographyHints(targetNode);
    let anchorNode: Node = targetNode;

    items.forEach((item) => {
      const colorHex = toOpenXmlHex(colors[item.category], fallbackColors[item.category]);
      const newP = xmlDoc.createElementNS(W_NS, 'w:p');
      const pPr = buildSynchronizedPPr(xmlDoc, targetNode);
      newP.appendChild(pPr);

      const prefixBase = CATEGORY_WORD_PREFIX[item.category];
      const codeSuffix = item.indicator_code.trim()
        ? ` (${item.indicator_code.trim()})`
        : '';
      const prefixLabel = `• [${prefixBase}${codeSuffix}]: `;

      newP.appendChild(createStyledRun(xmlDoc, prefixLabel, colorHex, true, hints));
      newP.appendChild(
        createStyledRun(xmlDoc, item.inserted_text.trim(), colorHex, false, hints)
      );

      // Strict OpenXML insertion immediately below the original anchor paragraph
      targetNode.parentNode!.insertBefore(newP, anchorNode.nextSibling);
      anchorNode = newP;
      insertedCount++;
    });
  });

  // Serialize updated XML back to word/document.xml
  let serializedXml = new XMLSerializer().serializeToString(xmlDoc);
  if (!serializedXml.startsWith('<?xml')) {
    serializedXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${serializedXml}`;
  }

  zip.file('word/document.xml', serializedXml);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    compression: 'DEFLATE',
    compressionOptions: { level: 6 },
  });

  const baseName = parsedDoc.fileName.replace(/\.docx$/i, '');
  const outputFileName = `${baseName}_TichHop.docx`;

  return { blob, outputFileName, insertedCount };
}

/**
 * Build and trigger browser download of [Ten_Giao_An]_TichHop.docx via FileSaver.js.
 */
export async function exportIntegratedDocx(
  parsedDoc: ParsedDocxDocument,
  suggestions: IntegrationSuggestion[],
  colors: CategoryColors
): Promise<{ outputFileName: string; insertedCount: number }> {
  const { blob, outputFileName, insertedCount } = await buildIntegratedDocxBlob(
    parsedDoc,
    suggestions,
    colors
  );
  saveAs(blob, outputFileName);
  return { outputFileName, insertedCount };
}

/**
 * Generate a real, valid CV 5512 sample .docx file directly in the browser using JSZip
 * (complete with Word tables <w:tbl> and an OMML mathematical equation <m:oMath>)
 * so teachers can test OpenXML parsing, Gemini integration, and lossless export in one click.
 */
export async function createSampleLessonDocxFile(): Promise<File> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  zip.file(
    'word/_rels/document.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
</Relationships>`
  );

  const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
            xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math">
  <w:body>
    <w:p>
      <w:pPr><w:jc w:val="center"/><w:spacing w:after="120"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="28"/></w:rPr><w:t>KẾ HOẠCH BÀI DẠY (CHUẨN CÔNG VĂN 5512)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:jc w:val="center"/><w:spacing w:after="160"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>BÀI 12: HÀM SỐ BẬC NHẤT VÀ ĐỒ THỊ (TOÁN 8 - 2 TIẾT)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>I. MỤC TIÊU</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>1. Về kiến thức:</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="540"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Nhận biết được khái niệm hàm số bậc nhất có dạng </w:t></w:r>
      <m:oMath>
        <m:r><m:t>y = ax + b (a ≠ 0)</m:t></m:r>
      </m:oMath>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t> và ý nghĩa của hệ số góc a trong các bài toán thực tế.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>2. Về năng lực:</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="540"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Năng lực chung: Tự chủ và tự học, giao tiếp và hợp tác nhóm trong quá trình khám phá kiến thức mới.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="540"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Năng lực đặc thù: Mô hình hóa toán học, sử dụng công cụ và phương tiện học toán để lập bảng giá trị và vẽ đồ thị hàm số.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>3. Về phẩm chất:</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="540"/><w:spacing w:after="80"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Trung thực trong việc báo cáo số liệu khảo sát, có trách nhiệm và cẩn thận khi trình bày lời giải.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Giáo viên: Máy tính, máy chiếu, bảng phụ, phiếu học tập số 1 và số 2, phần mềm vẽ đồ thị GeoGebra.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="80"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Học sinh: Sách giáo khoa Toán 8, thước thẳng, máy tính cầm tay, giấy kẻ ô vuông.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>III. TIẾN TRÌNH DẠY HỌC</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="80" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>Hoạt động 1: Khởi động (10 phút)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>a) Mục tiêu: Tạo hứng thú, kết nối bài toán tính cước taxi công nghệ và hóa đơn điện sinh hoạt với hàm số bậc nhất.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>b) Tổ chức thực hiện: Giáo viên chiếu bảng giá mở cửa của một hãng taxi và yêu cầu học sinh tính tổng tiền phải trả khi đi x (km), sau đó nhận xét quy luật phụ thuộc.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="100" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>Hoạt động 2: Hình thành kiến thức mới (25 phút)</w:t></w:r>
    </w:p>
    <w:tbl>
      <w:tblPr>
        <w:tblW w:w="9360" w:type="dxa"/>
        <w:tblBorders>
          <w:top w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
          <w:left w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
          <w:bottom w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
          <w:right w:val="single" w:sz="4" w:space="0" w:color="94A3B8"/>
          <w:insideH w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
          <w:insideV w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/>
        </w:tblBorders>
      </w:tblPr>
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="4680" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="24"/></w:rPr><w:t>Hoạt động của Giáo viên và Học sinh</w:t></w:r></w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="4680" w:type="dxa"/></w:tcPr>
          <w:p><w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="24"/></w:rPr><w:t>Sản phẩm dự kiến</w:t></w:r></w:p>
        </w:tc>
      </w:tr>
      <w:tr>
        <w:tc>
          <w:tcPr><w:tcW w:w="4680" w:type="dxa"/></w:tcPr>
          <w:p>
            <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Bước 1: Chuyển giao nhiệm vụ. GV chia lớp thành 4 nhóm, yêu cầu các nhóm vẽ đồ thị hàm số y = 2x + 1 và y = -x + 3 trên mặt phẳng tọa độ, so sánh chiều biến thiên và góc tạo với trục Ox.</w:t></w:r>
          </w:p>
          <w:p>
            <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Bước 2: Thực hiện nhiệm vụ. HS thảo luận nhóm, lập bảng giá trị, biểu diễn các điểm trên hệ trục tọa độ và ghi nhận xét vào bảng nhóm.</w:t></w:r>
          </w:p>
          <w:p>
            <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Bước 3: Báo cáo, thảo luận. Đại diện 2 nhóm trình bày kết quả trước lớp; các nhóm khác nhận xét, đối chiếu hình vẽ.</w:t></w:r>
          </w:p>
        </w:tc>
        <w:tc>
          <w:tcPr><w:tcW w:w="4680" w:type="dxa"/></w:tcPr>
          <w:p>
            <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Đồ thị hàm số bậc nhất y = ax + b (a ≠ 0) là một đường thẳng cắt trục tung tại điểm có tung độ bằng b.</w:t></w:r>
          </w:p>
          <w:p>
            <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr><w:t>Khi a &gt; 0, đường thẳng đi lên từ trái sang phải; khi a &lt; 0, đường thẳng đi xuống từ trái sang phải.</w:t></w:r>
          </w:p>
        </w:tc>
      </w:tr>
    </w:tbl>
    <w:p>
      <w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>Hoạt động 3: Luyện tập và Vận dụng thực tiễn (20 phút)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Nhiệm vụ vận dụng: Học sinh thu thập dữ liệu chi phí tiêu thụ nước hoặc điện gia đình trong 3 tháng gần nhất, lập hàm số ước tính chi phí và thuyết trình trước lớp vào tiết sau.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="160"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Hướng dẫn về nhà: Hoàn thành bài tập 1, 2, 3 SGK và chia sẻ sản phẩm báo cáo nhóm qua hệ thống học tập của lớp.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:pageBreakBefore/><w:jc w:val="center"/><w:spacing w:after="120"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="28"/></w:rPr><w:t>KẾ HOẠCH BÀI DẠY (CHUẨN CÔNG VĂN 5512)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:jc w:val="center"/><w:spacing w:after="160"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>BÀI 13: HỆ SỐ GÓC CỦA ĐƯỜNG THẲNG (TOÁN 8 - 2 TIẾT)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>I. MỤC TIÊU</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>1. Về kiến thức:</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="540"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Nhận biết khái niệm hệ số góc a của đường thẳng </w:t></w:r>
      <m:oMath>
        <m:r><m:t>y = ax + b (a ≠ 0)</m:t></m:r>
      </m:oMath>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t> và điều kiện để hai đường thẳng song song hoặc cắt nhau.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>2. Về năng lực:</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="540"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Năng lực tư duy và lập luận toán học: Xác định vị trí tương đối của hai đường thẳng dựa vào hệ số góc và tung độ gốc.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>II. THIẾT BỊ DẠY HỌC VÀ HỌC LIỆU</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Giáo viên: Máy chiếu, mô phỏng trực quan trên GeoGebra với thanh trượt tham số a, b; phiếu học tập nhóm.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="120" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>III. TIẾN TRÌNH DẠY HỌC</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="80" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>Hoạt động 1: Khám phá độ dốc đường thẳng (15 phút)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Tổ chức thực hiện: GV cho học sinh quan sát sự thay đổi góc tạo bởi đường thẳng y = ax + 2 và trục Ox khi thay đổi giá trị a trên phần mềm, từ đó rút ra nhận xét về góc nhọn và góc tù.</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:spacing w:before="80" w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:b/><w:sz w:val="26"/></w:rPr><w:t>Hoạt động 2: Vận dụng so sánh hai gói cước viễn thông (20 phút)</w:t></w:r>
    </w:p>
    <w:p>
      <w:pPr><w:ind w:left="360"/><w:spacing w:after="60"/></w:pPr>
      <w:r><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="26"/></w:rPr><w:t>- Tổ chức thực hiện: Học sinh tìm hiểu biểu giá của 2 gói cước Internet/di động, lập hai hàm số bậc nhất tương ứng và tìm điểm cắt nhau để tư vấn gói cước tối ưu theo nhu cầu sử dụng.</w:t></w:r>
    </w:p>
  </w:body>
</w:document>`;

  zip.file('word/document.xml', documentXml);

  const blob = await zip.generateAsync({
    type: 'blob',
    mimeType:
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });

  return new File([blob], 'GiaoAn_Toan8_ChuongHamSo_2Bai_CV5512.docx', {
    type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  });
}
