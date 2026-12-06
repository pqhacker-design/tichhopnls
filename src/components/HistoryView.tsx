import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Search, Trash2 } from 'lucide-react';
import {
  CATEGORY_META,
  EDUCATION_LEVEL_LABELS,
} from '../constants/legalFramework';
import type { CategoryColors, HistoryRecord } from '../types/lesson';

interface HistoryViewProps {
  history: HistoryRecord[];
  colors: CategoryColors;
  onDeleteRecord: (id: string) => void;
  onClearAll: () => void;
  onBackToWorkspace: () => void;
}

function formatDateTimeVi(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  history,
  colors,
  onDeleteRecord,
  onClearAll,
  onBackToWorkspace,
}) => {
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(
    history[0]?.id ?? null
  );
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return history;
    return history.filter(
      (item) =>
        item.fileName.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.model.toLowerCase().includes(q)
    );
  }, [history, search]);

  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Lịch sử xử lý giáo án
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Lưu cục bộ trên trình duyệt (localStorage) tối đa 40 phiên phân tích gần nhất.
          </p>
        </div>

        {history.length > 0 && (
          <div className="flex items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên tệp, môn học..."
                className="h-9 w-56 pl-8.5 pr-3 text-xs bg-white border border-slate-200 rounded-md text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-indigo-500"
              />
            </div>

            {confirmClear ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onClearAll();
                    setConfirmClear(false);
                  }}
                  className="h-9 px-3 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md transition-colors whitespace-nowrap"
                >
                  Xác nhận xóa hết
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="h-9 px-3 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
                >
                  Hủy
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="h-9 px-3 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:text-rose-600 hover:border-rose-200 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Xóa tất cả</span>
              </button>
            )}
          </div>
        )}
      </div>

      {history.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg px-6 py-14 text-center">
          <Clock className="w-9 h-9 text-slate-300 mx-auto mb-3" />
          <h2 className="text-sm font-semibold text-slate-900">
            Chưa có lịch sử xử lý nào
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto leading-relaxed">
            Mỗi khi bạn phân tích giáo án bằng Gemini hoặc xuất tệp .docx tích hợp, bản ghi chi tiết sẽ tự động được lưu tại đây để tiện tra cứu.
          </p>
          <button
            type="button"
            onClick={onBackToWorkspace}
            className="mt-4 h-9 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-700 rounded-md transition-colors"
          >
            Quay lại không gian làm việc
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          Không tìm thấy bản ghi lịch sử nào phù hợp với từ khóa &ldquo;{search}&rdquo;.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {filtered.map((record) => {
            const isOpen = expandedId === record.id;
            return (
              <div key={record.id} className="p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {record.fileName}
                      </h3>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-600">
                        {EDUCATION_LEVEL_LABELS[record.level].label} · {record.subject}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                      <span>{formatDateTimeVi(record.processedAt)}</span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono text-[11px]">{record.model}</span>
                      <span className="text-slate-300">·</span>
                      <span>{record.totalParagraphs} đoạn gốc</span>
                      <span className="text-slate-300">·</span>
                      <span className="text-slate-700 font-medium">
                        {record.counts.total} điểm chèn (NLS: {record.counts.NLS}, AI: {record.counts.AI}, ATNM: {record.counts.ATNM})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedId(isOpen ? null : record.id)
                      }
                      className="h-8 px-2.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-md inline-flex items-center gap-1 transition-colors whitespace-nowrap"
                    >
                      <span>{isOpen ? 'Thu gọn' : 'Xem chi tiết'}</span>
                      {isOpen ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(record.id)}
                      aria-label={`Xóa bản ghi ${record.fileName}`}
                      className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md inline-flex items-center justify-center transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {isOpen && record.suggestions.length > 0 && (
                  <div className="mt-4 pt-3 border-t border-slate-100 space-y-2.5">
                    {record.suggestions.map((s, idx) => (
                      <div
                        key={`${record.id}_${idx}`}
                        className="p-3 rounded-md bg-slate-50 border border-slate-200/80"
                      >
                        <div className="text-xs flex flex-wrap items-center gap-x-1.5 gap-y-0.5 mb-1">
                          <span
                            className="font-semibold"
                            style={{ color: colors[s.category] }}
                          >
                            {CATEGORY_META[s.category].shortLabel}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="font-mono text-[11px] text-slate-600">
                            {s.target_id}
                          </span>
                          {s.indicator_code && (
                            <>
                              <span className="text-slate-300">·</span>
                              <span className="font-mono text-[11px] text-slate-700">
                                {s.indicator_code}
                              </span>
                            </>
                          )}
                          <span className="text-slate-300">·</span>
                          <span className="text-slate-600">{s.location_label}</span>
                        </div>
                        <p
                          className="text-xs italic leading-relaxed"
                          style={{ color: colors[s.category] }}
                        >
                          {s.inserted_text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
