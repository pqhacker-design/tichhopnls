import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Loader2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { ConfigSidebar } from './components/ConfigSidebar';
import { HistoryView } from './components/HistoryView';
import { LegalFrameworkView } from './components/LegalFrameworkView';
import { LiveDiffPreviewColumn } from './components/LiveDiffPreviewColumn';
import { SuggestionReviewColumn } from './components/SuggestionReviewColumn';
import {
  createSampleLessonDocxFile,
  exportIntegratedDocx,
  parseDocxFile,
} from './services/docxXmlEngine';
import { analyzeLessonWithGemini } from './services/geminiService';
import {
  appendHistoryRecord,
  clearAllHistory,
  deleteHistoryRecord,
  loadAppConfig,
  loadHistory,
  saveAppConfig,
} from './services/storageService';
import type {
  AppConfig,
  HistoryRecord,
  IntegrationSuggestion,
  LessonWorkspaceItem,
} from './types/lesson';

type ActiveTab = 'workspace' | 'history' | 'legal';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('workspace');
  const [config, setConfig] = useState<AppConfig>(() => loadAppConfig());
  const [history, setHistory] = useState<HistoryRecord[]>(() => loadHistory());
  const [lessons, setLessons] = useState<LessonWorkspaceItem[]>([]);
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);
  const [focusedParagraphId, setFocusedParagraphId] = useState<string | null>(
    null
  );
  const [selectedSuggestionUid, setSelectedSuggestionUid] = useState<
    string | null
  >(null);
  const [mobileConfigOpen, setMobileConfigOpen] = useState(false);
  const [toast, setToast] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    saveAppConfig(config);
  }, [config]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const activeLesson =
    lessons.find((item) => item.id === activeLessonId) ?? null;

  const updateLessonById = useCallback(
    (
      id: string,
      updater: (prev: LessonWorkspaceItem) => LessonWorkspaceItem
    ) => {
      setLessons((prev) => prev.map((l) => (l.id === id ? updater(l) : l)));
    },
    []
  );

  const handleUploadFiles = useCallback(async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    let firstCreatedId: string | null = null;

    for (const file of files) {
      const id = `doc_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 7)}`;
      if (!firstCreatedId) firstCreatedId = id;

      const initialItem: LessonWorkspaceItem = {
        id,
        fileName: file.name,
        fileSize: file.size,
        status: 'parsing',
        progressPercent: 25,
        progressMessage: 'Đang giải nén .docx bằng JSZip và đọc word/document.xml...',
        errorMessage: null,
        parsedDoc: null,
        selectedLessonIds: [],
        suggestions: [],
        analyzedAt: null,
        modelUsed: null,
        exportedCount: 0,
      };

      setLessons((prev) => [...prev, initialItem]);
      setActiveLessonId((prev) => prev ?? id);

      try {
        const parsedDoc = await parseDocxFile(file);
        const allSubIds = parsedDoc.detectedLessons.map((l) => l.id);
        updateLessonById(id, (prev) => ({
          ...prev,
          status: 'ready',
          progressPercent: 100,
          progressMessage:
            parsedDoc.stats.lessonCount > 1
              ? `Phát hiện ${parsedDoc.stats.lessonCount} bài dạy (${parsedDoc.stats.totalParagraphs} đoạn văn OpenXML).`
              : `Đã phân tích ${parsedDoc.stats.totalParagraphs} đoạn văn OpenXML.`,
          parsedDoc,
          selectedLessonIds: allSubIds,
          errorMessage: null,
        }));
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Lỗi không xác định khi đọc tệp .docx.';
        updateLessonById(id, (prev) => ({
          ...prev,
          status: 'error',
          progressPercent: 0,
          progressMessage: '',
          errorMessage: msg,
        }));
      }
    }

    if (firstCreatedId) {
      setActiveLessonId(firstCreatedId);
      setFocusedParagraphId(null);
      setSelectedSuggestionUid(null);
    }
  }, [updateLessonById]);

  const handleLoadSampleLesson = useCallback(async () => {
    try {
      const sampleFile = await createSampleLessonDocxFile();
      await handleUploadFiles([sampleFile]);
      setToast({
        type: 'success',
        message: 'Đã nạp giáo án mẫu Toán 8 gồm 2 bài dạy trong cùng 1 tệp .docx (có bảng biểu và công thức OMML).',
      });
    } catch {
      setToast({
        type: 'error',
        message: 'Không thể khởi tạo tệp giáo án mẫu.',
      });
    }
  }, [handleUploadFiles]);

  const handlePromptApiKey = useCallback(() => {
    setMobileConfigOpen(true);
    setToast({
      type: 'error',
      message:
        'Bắt buộc nhập Gemini API Key cá nhân ở cột Cấu hình bên trái trước khi phân tích giáo án.',
    });
    window.setTimeout(() => {
      const input = document.getElementById('gemini-api-key');
      if (input) {
        input.focus();
        input.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 60);
  }, []);

  const analyzeLessonItem = useCallback(
    async (lessonItem: LessonWorkspaceItem) => {
      if (!lessonItem.parsedDoc) return;

      if (!config.apiKey.trim()) {
        handlePromptApiKey();
        return;
      }

      updateLessonById(lessonItem.id, (prev) => ({
        ...prev,
        status: 'analyzing',
        progressPercent: 35,
        progressMessage: `Đang gửi ${lessonItem.parsedDoc!.stats.totalParagraphs} đoạn văn tới ${config.model}...`,
        errorMessage: null,
      }));

      try {
        const suggestions = await analyzeLessonWithGemini({
          apiKey: config.apiKey,
          model: config.model,
          level: config.level,
          subject: config.subject,
          enabledCategories: config.enabledCategories,
          paragraphs: lessonItem.parsedDoc.paragraphs,
          detectedLessons: lessonItem.parsedDoc.detectedLessons,
          selectedLessonIds: lessonItem.selectedLessonIds,
          fileName: lessonItem.fileName,
          onProgress: (percent, message) => {
            updateLessonById(lessonItem.id, (prev) => ({
              ...prev,
              progressPercent: percent,
              progressMessage: message,
            }));
          },
        });

        const nowIso = new Date().toISOString();

        updateLessonById(lessonItem.id, (prev) => ({
          ...prev,
          status: 'completed',
          progressPercent: 100,
          progressMessage: `Hoàn tất đề xuất ${suggestions.length} điểm tích hợp.`,
          suggestions,
          analyzedAt: nowIso,
          modelUsed: config.model,
          errorMessage: null,
        }));

        const record: HistoryRecord = {
          id: `hist_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
          fileName: lessonItem.fileName,
          processedAt: nowIso,
          level: config.level,
          subject: config.subject,
          model: config.model,
          totalParagraphs: lessonItem.parsedDoc.stats.totalParagraphs,
          counts: {
            NLS: suggestions.filter((s) => s.category === 'NLS').length,
            AI: suggestions.filter((s) => s.category === 'AI').length,
            ATNM: suggestions.filter((s) => s.category === 'ATNM').length,
            total: suggestions.length,
          },
          suggestions: suggestions.map(({ uid: _uid, ...rest }) => rest),
        };
        setHistory(appendHistoryRecord(record));

        if (suggestions[0]) {
          setSelectedSuggestionUid(suggestions[0].uid);
          setFocusedParagraphId(suggestions[0].target_id);
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Đã xảy ra lỗi khi gọi Gemini API.';
        updateLessonById(lessonItem.id, (prev) => ({
          ...prev,
          status: 'error',
          progressPercent: 0,
          progressMessage: '',
          errorMessage: msg,
        }));
      }
    },
    [config, handlePromptApiKey, updateLessonById]
  );

  const handleAnalyzeActive = useCallback(() => {
    if (!activeLesson) return;
    if (!config.apiKey.trim()) {
      handlePromptApiKey();
      return;
    }
    void analyzeLessonItem(activeLesson);
  }, [activeLesson, analyzeLessonItem, config.apiKey, handlePromptApiKey]);

  const handleAnalyzeAll = useCallback(async () => {
    if (!config.apiKey.trim()) {
      handlePromptApiKey();
      return;
    }
    const targets = lessons.filter(
      (l) => l.parsedDoc && (l.status === 'ready' || l.status === 'error')
    );
    for (const target of targets) {
      setActiveLessonId(target.id);
      await analyzeLessonItem(target);
    }
  }, [lessons, analyzeLessonItem, config.apiKey, handlePromptApiKey]);

  const handleExportActiveDocx = useCallback(async () => {
    if (!activeLesson?.parsedDoc) return;
    const enabledSuggestions = activeLesson.suggestions.filter(
      (s) => s.enabled && s.inserted_text.trim().length > 0
    );

    if (enabledSuggestions.length === 0) {
      setToast({
        type: 'error',
        message: 'Chưa có điểm tích hợp nào được chọn để chèn vào giáo án.',
      });
      return;
    }

    updateLessonById(activeLesson.id, (prev) => ({
      ...prev,
      status: 'exporting',
      progressPercent: 70,
      progressMessage: 'Đang chèn node <w:p> vào word/document.xml và đóng gói tệp .docx...',
    }));

    try {
      const { outputFileName, insertedCount } = await exportIntegratedDocx(
        activeLesson.parsedDoc,
        activeLesson.suggestions,
        config.colors
      );

      updateLessonById(activeLesson.id, (prev) => ({
        ...prev,
        status: 'completed',
        progressPercent: 100,
        progressMessage: `Đã xuất ${outputFileName}`,
        exportedCount: prev.exportedCount + 1,
      }));

      setToast({
        type: 'success',
        message: `Đã xuất "${outputFileName}" với ${insertedCount} đoạn tích hợp, giữ nguyên định dạng gốc.`,
      });
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Lỗi khi đóng gói tệp .docx.';
      updateLessonById(activeLesson.id, (prev) => ({
        ...prev,
        status: 'completed',
        errorMessage: msg,
      }));
      setToast({ type: 'error', message: msg });
    }
  }, [activeLesson, config.colors, updateLessonById]);

  const handleUpdateSuggestion = useCallback(
    (uid: string, patch: Partial<IntegrationSuggestion>) => {
      if (!activeLessonId) return;
      updateLessonById(activeLessonId, (prev) => ({
        ...prev,
        suggestions: prev.suggestions.map((s) =>
          s.uid === uid ? { ...s, ...patch } : s
        ),
      }));
    },
    [activeLessonId, updateLessonById]
  );

  const handleDeleteSuggestion = useCallback(
    (uid: string) => {
      if (!activeLessonId) return;
      updateLessonById(activeLessonId, (prev) => ({
        ...prev,
        suggestions: prev.suggestions.filter((s) => s.uid !== uid),
      }));
      if (selectedSuggestionUid === uid) {
        setSelectedSuggestionUid(null);
      }
    },
    [activeLessonId, selectedSuggestionUid, updateLessonById]
  );

  const handleAddSuggestionAtParagraph = useCallback(
    (paragraphId?: string) => {
      if (!activeLesson?.parsedDoc) return;
      const targetPara =
        activeLesson.parsedDoc.paragraphs.find((p) => p.id === paragraphId) ??
        activeLesson.parsedDoc.paragraphs[0];
      if (!targetPara) return;

      const defaultCategory = config.enabledCategories.NLS
        ? 'NLS'
        : config.enabledCategories.AI
          ? 'AI'
          : 'ATNM';

      const parentLesson =
        activeLesson.parsedDoc.detectedLessons.find(
          (l) => l.id === targetPara.lessonId
        ) ?? activeLesson.parsedDoc.detectedLessons[0];

      const newUid = `manual_${Date.now().toString(36)}`;
      const newItem: IntegrationSuggestion = {
        uid: newUid,
        target_id: targetPara.id,
        lesson_id: parentLesson?.id ?? 'L_1',
        lesson_title: parentLesson?.title ?? activeLesson.fileName,
        category: defaultCategory,
        indicator_code:
          defaultCategory === 'NLS'
            ? config.level === 'TIEU_HOC'
              ? '1.1.CB2a'
              : config.level === 'THCS'
                ? '1.2.TC1a'
                : '1.2.NC1a'
            : defaultCategory === 'AI'
              ? 'QĐ 2422 - Mạch 2'
              : 'CV 8717 - An toàn dữ liệu',
        location_label: `Đoạn ${targetPara.id}`,
        inserted_text:
          'Học sinh khai thác học liệu số chính thống, đối chiếu nguồn thông tin và tuân thủ quy tắc bảo vệ dữ liệu cá nhân khi nộp sản phẩm học tập.',
        enabled: true,
      };

      updateLessonById(activeLesson.id, (prev) => ({
        ...prev,
        suggestions: [...prev.suggestions, newItem],
      }));
      setSelectedSuggestionUid(newUid);
      setFocusedParagraphId(targetPara.id);
    },
    [activeLesson, config.enabledCategories, config.level, updateLessonById]
  );

  const handleToggleSubLesson = useCallback(
    (subLessonId: string) => {
      if (!activeLessonId) return;
      updateLessonById(activeLessonId, (prev) => {
        const exists = prev.selectedLessonIds.includes(subLessonId);
        return {
          ...prev,
          selectedLessonIds: exists
            ? prev.selectedLessonIds.filter((id) => id !== subLessonId)
            : [...prev.selectedLessonIds, subLessonId],
        };
      });
    },
    [activeLessonId, updateLessonById]
  );

  const handleToggleAllSubLessons = useCallback(
    (selectAll: boolean) => {
      if (!activeLessonId) return;
      updateLessonById(activeLessonId, (prev) => ({
        ...prev,
        selectedLessonIds:
          selectAll && prev.parsedDoc
            ? prev.parsedDoc.detectedLessons.map((l) => l.id)
            : [],
      }));
    },
    [activeLessonId, updateLessonById]
  );

  const handleRemoveLesson = useCallback(
    (id: string) => {
      setLessons((prev) => {
        const next = prev.filter((item) => item.id !== id);
        if (activeLessonId === id) {
          setActiveLessonId(next[0]?.id ?? null);
          setFocusedParagraphId(null);
          setSelectedSuggestionUid(null);
        }
        return next;
      });
    },
    [activeLessonId]
  );

  const enabledExportCount =
    activeLesson?.suggestions.filter(
      (s) => s.enabled && s.inserted_text.trim().length > 0
    ).length ?? 0;

  const canExport =
    Boolean(activeLesson?.parsedDoc) &&
    enabledExportCount > 0 &&
    activeLesson?.status !== 'exporting' &&
    activeLesson?.status !== 'analyzing';

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-slate-50 text-slate-900 lg:overflow-hidden">
      {/* Strict 3-Zone Top Bar */}
      <header className="h-14 bg-white border-b border-slate-200 px-5 flex items-center justify-between gap-8 shrink-0">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('workspace')}
          className="text-[15px] font-bold tracking-tight text-slate-900 hover:text-indigo-700 transition-colors whitespace-nowrap shrink-0"
        >
          AI Lesson Integrator Pro
        </button>

        {/* Zone 2: Concise Single-line Navigation Links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          <button
            type="button"
            onClick={() => setActiveTab('workspace')}
            className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'workspace'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Không gian làm việc
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              activeTab === 'history'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Lịch sử xử lý ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('legal')}
            className={`py-4 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'legal'
                ? 'border-indigo-600 text-indigo-700'
                : 'border-transparent hover:text-slate-900'
            }`}
          >
            Khung pháp lý
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportActiveDocx}
            disabled={!canExport}
            className="h-9 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md inline-flex items-center gap-2 transition-colors disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed whitespace-nowrap shrink-0 tabular-nums"
          >
            {activeLesson?.status === 'exporting' ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Đang đóng gói...</span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>
                  Xuất giáo án .docx
                  {enabledExportCount > 0 ? ` (${enabledExportCount})` : ''}
                </span>
              </>
            )}
          </button>
        </div>
      </header>

      {/* Mobile Navigation & Config Drawer Toggle (below md/lg) */}
      <div className="flex md:hidden items-center justify-between gap-2 px-4 py-2 bg-white border-b border-slate-200 text-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('workspace')}
            className={`font-medium whitespace-nowrap ${
              activeTab === 'workspace' ? 'text-indigo-700' : 'text-slate-600'
            }`}
          >
            Làm việc
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('history')}
            className={`font-medium whitespace-nowrap tabular-nums ${
              activeTab === 'history' ? 'text-indigo-700' : 'text-slate-600'
            }`}
          >
            Lịch sử ({history.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('legal')}
            className={`font-medium whitespace-nowrap ${
              activeTab === 'legal' ? 'text-indigo-700' : 'text-slate-600'
            }`}
          >
            Pháp lý
          </button>
        </div>
        {activeTab === 'workspace' && (
          <button
            type="button"
            onClick={() => setMobileConfigOpen((v) => !v)}
            className="h-7 px-2.5 text-xs font-medium text-slate-700 bg-slate-100 rounded inline-flex items-center gap-1 whitespace-nowrap"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>{mobileConfigOpen ? 'Ẩn cấu hình' : 'Cấu hình'}</span>
          </button>
        )}
      </div>

      {/* Main Content Area */}
      {activeTab === 'workspace' ? (
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Left Configuration Sidebar */}
          <div
            className={`${
              mobileConfigOpen ? 'block' : 'hidden'
            } lg:flex lg:min-h-0 shrink-0`}
          >
            <ConfigSidebar config={config} onChange={setConfig} />
          </div>

          {/* 2-Column Main Working Area */}
          <div className="flex-1 min-w-0 min-h-0 grid grid-cols-1 xl:grid-cols-12">
            {/* Left Column: Upload & Review Suggestions */}
            <div className="xl:col-span-5 min-h-0 flex flex-col">
              <SuggestionReviewColumn
                lessons={lessons}
                activeLessonId={activeLessonId}
                colors={config.colors}
                hasApiKey={Boolean(config.apiKey.trim())}
                selectedSuggestionUid={selectedSuggestionUid}
                onSelectLesson={(id) => {
                  setActiveLessonId(id);
                  setFocusedParagraphId(null);
                  setSelectedSuggestionUid(null);
                }}
                onRemoveLesson={handleRemoveLesson}
                onUploadFiles={handleUploadFiles}
                onLoadSampleLesson={handleLoadSampleLesson}
                onAnalyzeActive={handleAnalyzeActive}
                onAnalyzeAll={handleAnalyzeAll}
                onPromptApiKey={handlePromptApiKey}
                onToggleSubLesson={handleToggleSubLesson}
                onToggleAllSubLessons={handleToggleAllSubLessons}
                onJumpToParagraph={(pid) => setFocusedParagraphId(pid)}
                onUpdateSuggestion={handleUpdateSuggestion}
                onDeleteSuggestion={handleDeleteSuggestion}
                onAddManualSuggestion={() => handleAddSuggestionAtParagraph()}
                onFocusSuggestion={(s) => {
                  setSelectedSuggestionUid(s.uid);
                  setFocusedParagraphId(s.target_id);
                }}
              />
            </div>

            {/* Right Column: Live Diff Preview */}
            <div className="xl:col-span-7 min-h-0 flex flex-col">
              <LiveDiffPreviewColumn
                lesson={activeLesson}
                colors={config.colors}
                focusedParagraphId={focusedParagraphId}
                selectedSuggestionUid={selectedSuggestionUid}
                onSelectSuggestion={(uid, targetId) => {
                  setSelectedSuggestionUid(uid);
                  setFocusedParagraphId(targetId);
                }}
                onAddSuggestionAtParagraph={(pid) =>
                  handleAddSuggestionAtParagraph(pid)
                }
              />
            </div>
          </div>
        </main>
      ) : activeTab === 'history' ? (
        <main className="flex-1 overflow-y-auto workspace-scroll">
          <HistoryView
            history={history}
            colors={config.colors}
            onDeleteRecord={(id) => setHistory(deleteHistoryRecord(id))}
            onClearAll={() => setHistory(clearAllHistory())}
            onBackToWorkspace={() => setActiveTab('workspace')}
          />
        </main>
      ) : (
        <main className="flex-1 overflow-y-auto workspace-scroll">
          <LegalFrameworkView />
        </main>
      )}

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-md px-4 py-3 rounded-lg border shadow-sm flex items-start gap-2.5 text-xs leading-relaxed ${
            toast.type === 'success'
              ? 'bg-white border-emerald-200 text-slate-800'
              : 'bg-white border-rose-200 text-rose-900'
          }`}
        >
          <CheckCircle2
            className={`w-4 h-4 shrink-0 mt-0.5 ${
              toast.type === 'success' ? 'text-emerald-600' : 'text-rose-600'
            }`}
          />
          <span className="flex-1">{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Đóng thông báo"
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
