import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  FilePlus2,
  FileText,
  Layers,
  Loader2,
  MapPin,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CATEGORY_META } from '../constants/legalFramework';
import type {
  CategoryColors,
  IntegrationCategory,
  IntegrationSuggestion,
  LessonWorkspaceItem,
} from '../types/lesson';

interface SuggestionReviewColumnProps {
  lessons: LessonWorkspaceItem[];
  activeLessonId: string | null;
  colors: CategoryColors;
  hasApiKey: boolean;
  selectedSuggestionUid: string | null;
  onSelectLesson: (id: string) => void;
  onRemoveLesson: (id: string) => void;
  onUploadFiles: (files: FileList | File[]) => void;
  onLoadSampleLesson: () => void;
  onAnalyzeActive: () => void;
  onAnalyzeAll: () => void;
  onPromptApiKey: () => void;
  onToggleSubLesson: (subLessonId: string) => void;
  onToggleAllSubLessons: (selectAll: boolean) => void;
  onJumpToParagraph: (paragraphId: string) => void;
  onUpdateSuggestion: (
    uid: string,
    patch: Partial<IntegrationSuggestion>
  ) => void;
  onDeleteSuggestion: (uid: string) => void;
  onAddManualSuggestion: () => void;
  onFocusSuggestion: (suggestion: IntegrationSuggestion) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const SuggestionReviewColumn: React.FC<SuggestionReviewColumnProps> = ({
  lessons,
  activeLessonId,
  colors,
  hasApiKey,
  selectedSuggestionUid,
  onSelectLesson,
  onRemoveLesson,
  onUploadFiles,
  onLoadSampleLesson,
  onAnalyzeActive,
  onAnalyzeAll,
  onPromptApiKey,
  onToggleSubLesson,
  onToggleAllSubLessons,
  onJumpToParagraph,
  onUpdateSuggestion,
  onDeleteSuggestion,
  onAddManualSuggestion,
  onFocusSuggestion,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<
    'ALL' | IntegrationCategory
  >('ALL');
  const [subLessonFilter, setSubLessonFilter] = useState<string>('ALL');

  const activeLesson =
    lessons.find((item) => item.id === activeLessonId) ?? null;

  const isBusy =
    activeLesson?.status === 'parsing' ||
    activeLesson?.status === 'analyzing' ||
    activeLesson?.status === 'exporting';

  const anyAnalyzing = lessons.some(
    (l) => l.status === 'analyzing' || l.status === 'parsing'
  );

  const pendingAnalyzeCount = lessons.filter(
    (l) => l.parsedDoc && (l.status === 'ready' || l.status === 'error')
  ).length;

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files);
    }
  };

  const detectedSubLessons = activeLesson?.parsedDoc?.detectedLessons ?? [];
  const selectedSubLessonCount = activeLesson?.selectedLessonIds.length ?? 0;

  const suggestions = activeLesson?.suggestions ?? [];
  const filteredSuggestions = suggestions.filter((s) => {
    if (categoryFilter !== 'ALL' && s.category !== categoryFilter) {
      return false;
    }
    if (
      subLessonFilter !== 'ALL' &&
      detectedSubLessons.some((l) => l.id === subLessonFilter) &&
      s.lesson_id !== subLessonFilter
    ) {
      return false;
    }
    return true;
  });

  const enabledCount = suggestions.filter((s) => s.enabled).length;

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-50 border-b xl:border-b-0 xl:border-r border-slate-200">
      {/* Top Upload & Queue Area */}
      <div className="p-5 bg-white border-b border-slate-200 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tải lên &amp; Kiểm duyệt điểm chèn
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Giữ nguyên cấu trúc bảng biểu, định dạng và công thức toán OMML trong tệp .docx.
            </p>
          </div>
          <button
            type="button"
            onClick={onLoadSampleLesson}
            className="h-8 px-3 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Giáo án mẫu CV 5512</span>
          </button>
        </div>

        {/* Drag & Drop Dropzone */}
        <div
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
          className={`rounded-lg border border-dashed p-4 transition-colors cursor-pointer ${
            isDragging
              ? 'border-indigo-500 bg-indigo-50/70'
              : 'border-slate-300 bg-slate-50/70 hover:border-indigo-400 hover:bg-indigo-50/30'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".docx"
            multiple
            className="hidden"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onUploadFiles(e.target.files);
                e.target.value = '';
              }
            }}
          />
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 text-indigo-600">
              <Upload className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-slate-800">
                Kéo thả tệp giáo án .docx vào đây hoặc nhấn để chọn
              </p>
              <p className="text-xs text-slate-500 mt-0.5">
                Hỗ trợ chọn nhiều tệp giáo án cùng lúc hoặc giáo án gộp nhiều tiết dạy.
              </p>
            </div>
          </div>
        </div>

        {/* Multi-file Queue Strip */}
        {lessons.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600 tabular-nums">
                Danh sách giáo án ({lessons.length} tệp)
              </span>
              {lessons.length > 1 && pendingAnalyzeCount > 0 && (
                <button
                  type="button"
                  onClick={onAnalyzeAll}
                  disabled={anyAnalyzing}
                  className="text-xs font-medium text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1 disabled:opacity-50 whitespace-nowrap"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Phân tích tất cả ({pendingAnalyzeCount})</span>
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5">
              {lessons.map((item) => {
                const isActive = item.id === activeLessonId;
                const statusLabel =
                  item.status === 'analyzing'
                    ? 'Đang phân tích'
                    : item.status === 'completed'
                      ? `${item.suggestions.filter((s) => s.enabled).length} điểm`
                      : item.status === 'error'
                        ? 'Lỗi'
                        : 'Sẵn sàng';

                return (
                  <div
                    key={item.id}
                    className={`group flex items-center gap-2 pl-2.5 pr-1.5 py-1.5 rounded-md border text-xs transition-colors max-w-full ${
                      isActive
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-950'
                        : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectLesson(item.id)}
                      className="flex items-center gap-1.5 min-w-0 text-left"
                    >
                      <FileText
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isActive ? 'text-indigo-600' : 'text-slate-400'
                        }`}
                      />
                      <span className="font-medium truncate max-w-[175px]">
                        {item.fileName}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0 tabular-nums">
                        · {statusLabel}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveLesson(item.id)}
                      aria-label={`Xóa tệp ${item.fileName}`}
                      className="p-0.5 text-slate-400 hover:text-rose-600 rounded transition-colors shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Active File Action & Progress Bar */}
        {activeLesson && (
          <div className="pt-1 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs text-slate-600 tabular-nums">
                <span className="font-medium text-slate-900">
                  {activeLesson.fileName}
                </span>
                <span className="mx-1.5 text-slate-300">·</span>
                <span>{formatFileSize(activeLesson.fileSize)}</span>
                {activeLesson.parsedDoc && (
                  <>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span>
                      {activeLesson.parsedDoc.stats.lessonCount} bài dạy
                    </span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span>
                      {activeLesson.parsedDoc.stats.totalParagraphs} đoạn văn
                    </span>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={hasApiKey ? onAnalyzeActive : onPromptApiKey}
                disabled={
                  isBusy ||
                  !activeLesson.parsedDoc ||
                  selectedSubLessonCount === 0
                }
                className={`h-9 px-4 text-xs font-semibold rounded-md inline-flex items-center gap-2 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0 ${
                  hasApiKey
                    ? 'text-white bg-indigo-600 hover:bg-indigo-700'
                    : 'text-amber-900 bg-amber-100 hover:bg-amber-200 border border-amber-300'
                }`}
              >
                {activeLesson.status === 'analyzing' ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang phân tích...</span>
                  </>
                ) : !hasApiKey ? (
                  <>
                    <AlertCircle className="w-3.5 h-3.5" />
                    <span>Nhập API Key để phân tích</span>
                  </>
                ) : activeLesson.suggestions.length > 0 ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>
                      Phân tích lại
                      {detectedSubLessons.length > 1
                        ? ` (${selectedSubLessonCount}/${detectedSubLessons.length} bài)`
                        : ''}
                    </span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      Phân tích
                      {detectedSubLessons.length > 1
                        ? ` ${selectedSubLessonCount} bài đã chọn`
                        : ' & Đề xuất tích hợp'}
                    </span>
                  </>
                )}
              </button>
            </div>

            {/* Detected Multi-Lesson Breakdown Panel */}
            {detectedSubLessons.length > 0 && (
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 tabular-nums">
                    {detectedSubLessons.length > 1
                      ? `Phát hiện ${detectedSubLessons.length} bài dạy trong tệp (đã chọn ${selectedSubLessonCount})`
                      : 'Nội dung bài dạy nhận diện trong tệp'}
                  </span>
                  {detectedSubLessons.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        onToggleAllSubLessons(
                          selectedSubLessonCount < detectedSubLessons.length
                        )
                      }
                      className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
                    >
                      {selectedSubLessonCount < detectedSubLessons.length
                        ? 'Chọn tất cả'
                        : 'Bỏ chọn tất cả'}
                    </button>
                  )}
                </div>

                <div className="max-h-36 overflow-y-auto workspace-scroll divide-y divide-slate-200/70">
                  {detectedSubLessons.map((sub) => {
                    const checked = activeLesson.selectedLessonIds.includes(
                      sub.id
                    );
                    const sugCount = suggestions.filter(
                      (s) => s.lesson_id === sub.id && s.enabled
                    ).length;

                    return (
                      <div
                        key={sub.id}
                        className="py-1.5 first:pt-0.5 last:pb-0.5 flex items-start justify-between gap-2"
                      >
                        <label className="flex items-start gap-2 min-w-0 flex-1 cursor-pointer">
                          {detectedSubLessons.length > 1 && (
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => onToggleSubLesson(sub.id)}
                              className="mt-0.5 h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer shrink-0"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-medium text-slate-900 truncate">
                              Bài {sub.index}: {sub.title}
                            </div>
                            <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5 tabular-nums">
                              <span className="font-mono">
                                {sub.startParagraphId}–{sub.endParagraphId}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{sub.paragraphCount} đoạn</span>
                              {sugCount > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-indigo-700 font-medium">
                                    {sugCount} điểm chèn
                                  </span>
                                </>
                              )}
                            </div>
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => onJumpToParagraph(sub.startParagraphId)}
                          className="text-[11px] font-medium text-slate-500 hover:text-indigo-700 px-1.5 py-0.5 rounded hover:bg-indigo-50 transition-colors whitespace-nowrap shrink-0"
                        >
                          Xem bài
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Real-time Step Progress Bar */}
            {(activeLesson.status === 'parsing' ||
              activeLesson.status === 'analyzing' ||
              activeLesson.status === 'exporting') && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-indigo-700 font-medium">
                    {activeLesson.progressMessage}
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">
                    {activeLesson.progressPercent}%
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-indigo-600 transition-all duration-300 rounded-full"
                    style={{ width: `${activeLesson.progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            {/* Clear Vietnamese Error State */}
            {activeLesson.errorMessage && (
              <div
                role="alert"
                className="p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2.5 leading-relaxed"
              >
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1 space-y-1">
                  <p className="font-semibold text-rose-900">
                    Không thể hoàn tất thao tác
                  </p>
                  <p>{activeLesson.errorMessage}</p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Suggestion Cards Review Stream */}
      <div className="flex-1 min-h-0 overflow-y-auto workspace-scroll p-5 space-y-4">
        {!activeLesson ? (
          <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center px-6 py-10 bg-white border border-slate-200 rounded-lg">
            <FileText className="w-8 h-8 text-slate-300 mb-3" />
            <h3 className="text-sm font-semibold text-slate-800">
              Chưa có giáo án nào được tải lên
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
              Tải lên một hoặc nhiều tệp giáo án chuẩn Công văn 5512 (.docx) để hệ thống đọc cây OpenXML và đề xuất các điểm tích hợp Năng lực số, AI và An toàn mạng.
            </p>
          </div>
        ) : activeLesson.status === 'analyzing' ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="p-4 bg-white border border-slate-200 rounded-lg space-y-3"
              >
                <div className="h-3.5 w-2/3 bg-slate-100 rounded" />
                <div className="h-14 w-full bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : suggestions.length === 0 ? (
          <div className="flex flex-col items-center justify-center text-center px-6 py-10 bg-white border border-slate-200 rounded-lg">
            <h3 className="text-sm font-semibold text-slate-800">
              Đã đọc xong cấu trúc OpenXML
            </h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm leading-relaxed">
              Nhấn nút <strong className="text-slate-700">Phân tích &amp; Đề xuất tích hợp</strong> ở phía trên để Gemini chọn 4–8 vị trí chèn đắt giá nhất, hoặc tự thêm điểm chèn thủ công.
            </p>
            {activeLesson.parsedDoc && (
              <button
                type="button"
                onClick={onAddManualSuggestion}
                className="mt-4 h-8 px-3 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-md inline-flex items-center gap-1.5 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Thêm điểm chèn thủ công</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Filter Bar + Per-Lesson Filter + Counter */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md">
                  {(['ALL', 'NLS', 'AI', 'ATNM'] as const).map((tab) => {
                    const count =
                      tab === 'ALL'
                        ? suggestions.length
                        : suggestions.filter((s) => s.category === tab).length;
                    const active = categoryFilter === tab;
                    const label =
                      tab === 'ALL'
                        ? 'Tất cả'
                        : tab === 'NLS'
                          ? 'NLS'
                          : tab === 'AI'
                            ? 'AI'
                            : 'An toàn mạng';
                    return (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setCategoryFilter(tab)}
                        className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap tabular-nums ${
                          active
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {label} ({count})
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <span className="text-slate-600 tabular-nums">
                    Chọn xuất:{' '}
                    <strong className="text-slate-900">
                      {enabledCount}/{suggestions.length}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={onAddManualSuggestion}
                    className="text-indigo-600 hover:text-indigo-800 font-medium inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Thêm mục</span>
                  </button>
                </div>
              </div>

              {detectedSubLessons.length > 1 && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="filter-sublesson"
                    className="text-[11px] font-medium text-slate-500 whitespace-nowrap"
                  >
                    Lọc theo bài:
                  </label>
                  <select
                    id="filter-sublesson"
                    value={subLessonFilter}
                    onChange={(e) => setSubLessonFilter(e.target.value)}
                    className="flex-1 h-8 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-indigo-500"
                  >
                    <option value="ALL">
                      Tất cả các bài ({suggestions.length} điểm chèn)
                    </option>
                    {detectedSubLessons.map((sub) => {
                      const cnt = suggestions.filter(
                        (s) => s.lesson_id === sub.id
                      ).length;
                      return (
                        <option key={sub.id} value={sub.id}>
                          Bài {sub.index}: {sub.title} ({cnt} điểm)
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>

            {/* Cards List */}
            <div className="space-y-3">
              {filteredSuggestions.map((item) => {
                const color = colors[item.category];
                const isSelected = selectedSuggestionUid === item.uid;
                const catMeta = CATEGORY_META[item.category];

                return (
                  <article
                    key={item.uid}
                    className={`p-4 rounded-lg bg-white border transition-colors ${
                      !item.enabled
                        ? 'border-slate-200 opacity-60'
                        : isSelected
                          ? 'border-indigo-500 ring-2 ring-indigo-500/15'
                          : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    {/* Card Header: Checkbox + Clean Unboxed Metadata */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateSuggestion(item.uid, {
                              enabled: !item.enabled,
                            })
                          }
                          aria-label={
                            item.enabled
                              ? 'Bỏ chọn điểm chèn này'
                              : 'Chọn xuất điểm chèn này'
                          }
                          className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                            item.enabled
                              ? 'bg-indigo-600 border-indigo-600 text-white'
                              : 'bg-white border-slate-300 text-transparent hover:border-slate-400'
                          }`}
                        >
                          <Check className="w-3 h-3" />
                        </button>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs">
                            <span
                              className="font-semibold"
                              style={{ color }}
                            >
                              {catMeta.shortLabel}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="font-mono text-[11px] font-medium text-slate-600 tabular-nums">
                              {item.target_id}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-slate-700 font-medium">
                              {item.location_label}
                            </span>
                          </div>
                          {detectedSubLessons.length > 1 && item.lesson_title && (
                            <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                              {item.lesson_title}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onFocusSuggestion(item)}
                          title="Cuộn tới vị trí đoạn gốc bên khung xem trước"
                          className="h-7 px-2 text-[11px] font-medium text-slate-600 hover:text-indigo-700 hover:bg-indigo-50 rounded inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>Đối chiếu</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSuggestion(item.uid)}
                          aria-label="Xóa điểm đề xuất này"
                          className="h-7 w-7 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded inline-flex items-center justify-center transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Editable Metadata Row: Anchor ID, Category, Indicator Code */}
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 mt-3">
                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Trụ cột
                        </label>
                        <select
                          value={item.category}
                          onChange={(e) =>
                            onUpdateSuggestion(item.uid, {
                              category: e.target.value as IntegrationCategory,
                            })
                          }
                          className="w-full h-8 px-2 text-xs bg-slate-50 border border-slate-200 rounded text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500"
                        >
                          <option value="NLS">Năng lực số</option>
                          <option value="AI">Giáo dục AI</option>
                          <option value="ATNM">An toàn mạng</option>
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Đoạn neo
                        </label>
                        <select
                          value={item.target_id}
                          onChange={(e) =>
                            onUpdateSuggestion(item.uid, {
                              target_id: e.target.value,
                            })
                          }
                          className="w-full h-8 px-2 text-xs font-mono bg-slate-50 border border-slate-200 rounded text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500"
                        >
                          {activeLesson.parsedDoc?.paragraphs.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.id}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="sm:col-span-6">
                        <label className="block text-[11px] text-slate-500 mb-1">
                          Mã chỉ báo / Mạch pháp lý
                        </label>
                        <input
                          type="text"
                          value={item.indicator_code}
                          onChange={(e) =>
                            onUpdateSuggestion(item.uid, {
                              indicator_code: e.target.value,
                            })
                          }
                          placeholder="VD: 1.2.TC1a hoặc QĐ 2422 - Mạch 2"
                          className="w-full h-8 px-2.5 text-xs font-mono bg-slate-50 border border-slate-200 rounded text-slate-800 focus:outline-none focus:bg-white focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    {/* Editable Pedagogical Content */}
                    <div className="mt-3">
                      <label className="block text-[11px] text-slate-500 mb-1">
                        Nội dung chèn vào giáo án (có thể chỉnh sửa trực tiếp)
                      </label>
                      <textarea
                        rows={3}
                        value={item.inserted_text}
                        onFocus={() => onFocusSuggestion(item)}
                        onChange={(e) =>
                          onUpdateSuggestion(item.uid, {
                            inserted_text: e.target.value,
                          })
                        }
                        style={{ color }}
                        className="w-full p-2.5 text-xs italic leading-relaxed bg-slate-50/80 border border-slate-200 rounded-md focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 resize-y"
                      />
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
