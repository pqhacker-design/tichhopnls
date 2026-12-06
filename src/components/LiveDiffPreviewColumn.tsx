import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FileSearch, Plus, Search } from 'lucide-react';
import { CATEGORY_META } from '../constants/legalFramework';
import type {
  CategoryColors,
  IntegrationSuggestion,
  LessonWorkspaceItem,
} from '../types/lesson';

interface LiveDiffPreviewColumnProps {
  lesson: LessonWorkspaceItem | null;
  colors: CategoryColors;
  focusedParagraphId: string | null;
  selectedSuggestionUid: string | null;
  onSelectSuggestion: (uid: string, targetId: string) => void;
  onAddSuggestionAtParagraph: (paragraphId: string) => void;
}

export const LiveDiffPreviewColumn: React.FC<LiveDiffPreviewColumnProps> = ({
  lesson,
  colors,
  focusedParagraphId,
  selectedSuggestionUid,
  onSelectSuggestion,
  onAddSuggestionAtParagraph,
}) => {
  const [viewMode, setViewMode] = useState<'all' | 'inserted_only'>('all');
  const [lessonFilter, setLessonFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const paragraphRefs = useRef<Record<string, HTMLDivElement | null>>({});

  useEffect(() => {
    setLessonFilter('ALL');
  }, [lesson?.id]);

  useEffect(() => {
    if (!focusedParagraphId) return;
    if (lessonFilter !== 'ALL' && lesson?.parsedDoc) {
      const targetPara = lesson.parsedDoc.paragraphs.find(
        (p) => p.id === focusedParagraphId
      );
      if (targetPara && targetPara.lessonId !== lessonFilter) {
        setLessonFilter('ALL');
        return;
      }
    }
    const node = paragraphRefs.current[focusedParagraphId];
    if (node) {
      node.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [focusedParagraphId, lessonFilter, lesson]);

  const detectedLessons = lesson?.parsedDoc?.detectedLessons ?? [];

  const lessonStartMap = useMemo(() => {
    const map = new Map<string, (typeof detectedLessons)[number]>();
    detectedLessons.forEach((sec) => {
      map.set(sec.startParagraphId, sec);
    });
    return map;
  }, [detectedLessons]);

  const suggestionsByTarget = useMemo(() => {
    const map = new Map<string, IntegrationSuggestion[]>();
    if (!lesson) return map;
    lesson.suggestions.forEach((s) => {
      if (!s.enabled) return;
      const list = map.get(s.target_id) ?? [];
      list.push(s);
      map.set(s.target_id, list);
    });
    return map;
  }, [lesson]);

  const visibleParagraphs = useMemo(() => {
    if (!lesson?.parsedDoc) return [];
    const q = searchQuery.trim().toLowerCase();
    return lesson.parsedDoc.paragraphs.filter((p) => {
      if (lessonFilter !== 'ALL' && p.lessonId !== lessonFilter) {
        return false;
      }
      const insertedHere = suggestionsByTarget.get(p.id) ?? [];
      if (viewMode === 'inserted_only' && insertedHere.length === 0) {
        return false;
      }
      if (!q) return true;
      if (p.id.toLowerCase().includes(q) || p.text.toLowerCase().includes(q)) {
        return true;
      }
      return insertedHere.some(
        (s) =>
          s.inserted_text.toLowerCase().includes(q) ||
          s.indicator_code.toLowerCase().includes(q)
      );
    });
  }, [lesson, lessonFilter, searchQuery, viewMode, suggestionsByTarget]);

  const activeInsertionTotal = useMemo(() => {
    let total = 0;
    suggestionsByTarget.forEach((list) => {
      total += list.length;
    });
    return total;
  }, [suggestionsByTarget]);

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-100/70">
      {/* Preview Toolbar */}
      <div className="px-5 py-3.5 bg-white border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Xem trước trực quan (Live Diff Preview)
          </h2>
          {lesson?.parsedDoc ? (
            <div className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {lesson.parsedDoc.stats.lessonCount > 1 && (
                <>
                  <span className="font-medium text-slate-700">
                    {lesson.parsedDoc.stats.lessonCount} bài dạy
                  </span>
                  <span className="mx-1.5 text-slate-300">·</span>
                </>
              )}
              <span>{lesson.parsedDoc.stats.totalParagraphs} đoạn gốc</span>
              <span className="mx-1.5 text-slate-300">·</span>
              <span>{lesson.parsedDoc.stats.tableParagraphs} đoạn trong bảng</span>
              {lesson.parsedDoc.stats.mathParagraphs > 0 && (
                <>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>
                    {lesson.parsedDoc.stats.mathParagraphs} công thức OMML bảo toàn
                  </span>
                </>
              )}
              <span className="mx-1.5 text-slate-300">·</span>
              <span className="text-indigo-700 font-medium">
                +{activeInsertionTotal} đoạn chèn mới
              </span>
            </div>
          ) : (
            <p className="text-xs text-slate-500 mt-0.5">
              Đối chiếu từng đoạn văn bản gốc và nội dung tích hợp sẽ được chèn ngay phía dưới.
            </p>
          )}
        </div>

        {lesson?.parsedDoc && (
          <div className="flex flex-wrap items-center gap-2">
            {detectedLessons.length > 1 && (
              <select
                aria-label="Lọc xem trước theo bài dạy"
                value={lessonFilter}
                onChange={(e) => setLessonFilter(e.target.value)}
                className="h-8 max-w-[180px] px-2 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500"
              >
                <option value="ALL">Tất cả ({detectedLessons.length} bài)</option>
                {detectedLessons.map((sec) => (
                  <option key={sec.id} value={sec.id}>
                    Bài {sec.index}: {sec.title}
                  </option>
                ))}
              </select>
            )}

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm đoạn văn..."
                className="h-8 w-40 sm:w-48 pl-8 pr-2.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md">
              <button
                type="button"
                onClick={() => setViewMode('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  viewMode === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Toàn văn
              </button>
              <button
                type="button"
                onClick={() => setViewMode('inserted_only')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap tabular-nums ${
                  viewMode === 'inserted_only'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Có chèn ({activeInsertionTotal})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Document Canvas */}
      <div className="flex-1 min-h-0 overflow-y-auto workspace-scroll p-5">
        {!lesson?.parsedDoc ? (
          <div className="h-full min-h-[320px] flex flex-col items-center justify-center text-center bg-white border border-slate-200 rounded-lg px-8 py-12">
            <FileSearch className="w-9 h-9 text-slate-300 mb-3" />
            <h3 className="text-sm font-semibold text-slate-800">
              Bản xem trước giáo án sẽ hiển thị tại đây
            </h3>
            <p className="text-xs text-slate-500 mt-1.5 max-w-md leading-relaxed">
              Mọi thẻ <span className="font-mono text-slate-700">&lt;w:p&gt;</span> trong giáo án (kể cả nội dung trong bảng hoạt động 2 cột) đều được gán mã định danh <span className="font-mono text-slate-700">P_0, P_1...</span> để giáo viên đối chiếu trực tiếp trước khi xuất tệp Word.
            </p>
          </div>
        ) : visibleParagraphs.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Không có đoạn văn nào khớp bộ lọc hiện tại.
            </p>
            <button
              type="button"
              onClick={() => {
                setViewMode('all');
                setSearchQuery('');
              }}
              className="mt-3 text-xs font-medium text-indigo-600 hover:text-indigo-800"
            >
              Hiển thị lại toàn văn giáo án
            </button>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
            {visibleParagraphs.map((para) => {
              const insertedHere = suggestionsByTarget.get(para.id) ?? [];
              const isFocused = focusedParagraphId === para.id;
              const lessonHeader =
                detectedLessons.length > 1 ? lessonStartMap.get(para.id) : undefined;

              return (
                <React.Fragment key={para.id}>
                  {lessonHeader && (
                    <div className="px-5 py-2.5 bg-indigo-50/70 flex flex-wrap items-center justify-between gap-2">
                      <div className="text-xs font-semibold text-indigo-900">
                        Bài {lessonHeader.index}/{detectedLessons.length}: {lessonHeader.title}
                      </div>
                      <div className="text-[11px] font-mono text-indigo-700 tabular-nums">
                        {lessonHeader.startParagraphId}–{lessonHeader.endParagraphId} · {lessonHeader.paragraphCount} đoạn
                      </div>
                    </div>
                  )}
                  <div
                    ref={(el) => {
                      paragraphRefs.current[para.id] = el;
                    }}
                    className={`group px-5 py-3.5 transition-colors ${
                      isFocused ? 'bg-indigo-50/40' : 'hover:bg-slate-50/60'
                    }`}
                  >
                  {/* Original Paragraph Row */}
                  <div className="flex items-start gap-3">
                    <div className="w-12 shrink-0 pt-0.5">
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">
                        {para.id}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1">
                      {(para.inTable || para.hasMath || para.hasDrawing) && (
                        <div className="text-[11px] text-slate-400 mb-1 flex flex-wrap items-center gap-x-1.5">
                          {para.inTable && <span>Ô bảng (&lt;w:tbl&gt;)</span>}
                          {para.inTable && (para.hasMath || para.hasDrawing) && (
                            <span aria-hidden="true">·</span>
                          )}
                          {para.hasMath && <span>Công thức OMML bảo toàn</span>}
                          {para.hasMath && para.hasDrawing && (
                            <span aria-hidden="true">·</span>
                          )}
                          {para.hasDrawing && <span>Hình ảnh nhúng bảo toàn</span>}
                        </div>
                      )}

                      <p
                        className={`whitespace-pre-line break-words leading-relaxed ${
                          para.isHeading
                            ? 'text-sm font-semibold text-slate-900'
                            : 'text-[13.5px] text-slate-700'
                        }`}
                      >
                        {para.text}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => onAddSuggestionAtParagraph(para.id)}
                      title={`Chèn thêm nội dung tích hợp ngay dưới ${para.id}`}
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 h-7 px-2 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 rounded inline-flex items-center gap-1 transition-opacity shrink-0 whitespace-nowrap"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Chèn dưới</span>
                    </button>
                  </div>

                  {/* Highlighted Inserted Blocks Immediately Below Original Paragraph */}
                  {insertedHere.length > 0 && (
                    <div className="mt-2.5 ml-15 space-y-2">
                      {insertedHere.map((s) => {
                        const hex = colors[s.category];
                        const isCardSelected = selectedSuggestionUid === s.uid;
                        const prefixBase =
                          s.category === 'NLS'
                            ? 'Tích hợp Năng lực số'
                            : s.category === 'AI'
                              ? 'Tích hợp Giáo dục AI'
                              : 'Tích hợp An toàn mạng';

                        return (
                          <div
                            key={s.uid}
                            onClick={() => onSelectSuggestion(s.uid, s.target_id)}
                            role="button"
                            tabIndex={0}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                onSelectSuggestion(s.uid, s.target_id);
                              }
                            }}
                            className={`rounded-md px-3.5 py-2.5 border transition-colors cursor-pointer ${
                              isCardSelected
                                ? 'bg-indigo-50/70 border-indigo-400'
                                : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 mb-1">
                              <span>
                                Sẽ chèn ngay dưới <span className="font-mono text-slate-700">{s.target_id}</span>
                                <span className="mx-1.5 text-slate-300">·</span>
                                <span>{CATEGORY_META[s.category].legalRef}</span>
                              </span>
                              <span className="font-mono text-[10px] uppercase text-slate-400">
                                + OpenXML &lt;w:p&gt;
                              </span>
                            </div>

                            <p
                              className="text-[13px] italic leading-relaxed whitespace-pre-line"
                              style={{ color: hex }}
                            >
                              <strong className="font-semibold">
                                • [{prefixBase}
                                {s.indicator_code.trim()
                                  ? ` (${s.indicator_code.trim()})`
                                  : ''}
                                ]:{' '}
                              </strong>
                              {s.inserted_text}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  </div>
                </React.Fragment>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
