import React, { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Wifi,
} from 'lucide-react';
import {
  CATEGORY_META,
  COMMON_SUBJECTS,
  EDUCATION_LEVEL_LABELS,
  GEMINI_MODELS,
} from '../constants/legalFramework';
import { testGeminiConnection } from '../services/geminiService';
import type {
  AppConfig,
  EducationLevel,
  GeminiModelId,
  IntegrationCategory,
} from '../types/lesson';

interface ConfigSidebarProps {
  config: AppConfig;
  onChange: (next: AppConfig) => void;
}

export const ConfigSidebar: React.FC<ConfigSidebarProps> = ({
  config,
  onChange,
}) => {
  const [showKey, setShowKey] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const isCustomSubject = !COMMON_SUBJECTS.includes(config.subject);
  const [customSubjectMode, setCustomSubjectMode] = useState(isCustomSubject);

  const handleTestConnection = async () => {
    setTesting(true);
    setTestResult(null);
    const result = await testGeminiConnection(config.apiKey, config.model);
    setTestResult({ ok: result.ok, message: result.message });
    setTesting(false);
  };

  const categories: IntegrationCategory[] = ['NLS', 'AI', 'ATNM'];
  const activeCategories = categories.filter((c) => config.enabledCategories[c]);
  const activeModeCount = activeCategories.length;

  const applyMode = (targetCount: 1 | 2 | 3) => {
    if (targetCount === 3) {
      onChange({
        ...config,
        enabledCategories: { NLS: true, AI: true, ATNM: true },
      });
      return;
    }

    if (targetCount === 1) {
      const keep = activeCategories[0] ?? 'NLS';
      onChange({
        ...config,
        enabledCategories: {
          NLS: keep === 'NLS',
          AI: keep === 'AI',
          ATNM: keep === 'ATNM',
        },
      });
      return;
    }

    // targetCount === 2
    if (activeCategories.length === 2) return;
    if (activeCategories.length === 1) {
      const first = activeCategories[0];
      const second: IntegrationCategory = first === 'NLS' ? 'AI' : 'NLS';
      onChange({
        ...config,
        enabledCategories: {
          NLS: first === 'NLS' || second === 'NLS',
          AI: first === 'AI' || second === 'AI',
          ATNM: first === 'ATNM',
        },
      });
      return;
    }
    onChange({
      ...config,
      enabledCategories: { NLS: true, AI: true, ATNM: false },
    });
  };

  const applyPair = (a: IntegrationCategory, b: IntegrationCategory) => {
    onChange({
      ...config,
      enabledCategories: {
        NLS: a === 'NLS' || b === 'NLS',
        AI: a === 'AI' || b === 'AI',
        ATNM: a === 'ATNM' || b === 'ATNM',
      },
    });
  };

  const handlePillarClick = (cat: IntegrationCategory) => {
    // In 1-type mode, clicking another pillar switches cleanly like a radio group
    if (activeModeCount === 1) {
      if (config.enabledCategories[cat]) return;
      onChange({
        ...config,
        enabledCategories: {
          NLS: cat === 'NLS',
          AI: cat === 'AI',
          ATNM: cat === 'ATNM',
        },
      });
      return;
    }

    const nextEnabled = {
      ...config.enabledCategories,
      [cat]: !config.enabledCategories[cat],
    };
    const nextCount = categories.filter((c) => nextEnabled[c]).length;
    if (nextCount === 0) return; // Always keep at least 1 pillar active

    onChange({
      ...config,
      enabledCategories: nextEnabled,
    });
  };

  const updateColor = (cat: IntegrationCategory, value: string) => {
    onChange({
      ...config,
      colors: {
        ...config.colors,
        [cat]: value,
      },
    });
  };

  const resetColors = () => {
    onChange({
      ...config,
      colors: {
        NLS: CATEGORY_META.NLS.defaultColor,
        AI: CATEGORY_META.AI.defaultColor,
        ATNM: CATEGORY_META.ATNM.defaultColor,
      },
    });
  };

  const levels: EducationLevel[] = ['TIEU_HOC', 'THCS', 'THPT'];

  return (
    <aside className="w-full lg:w-[304px] shrink-0 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
      <div className="p-5 space-y-6 overflow-y-auto workspace-scroll">
        {/* Section 1: Mandatory Personal Gemini API & Model */}
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Kết nối Gemini API cá nhân
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              Bắt buộc sử dụng API Key cá nhân (chạy 100% trên trình duyệt, lưu cục bộ tại localStorage).
            </p>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="gemini-api-key"
                className="block text-xs font-medium text-slate-700"
              >
                Gemini API Key <span className="text-rose-600">*</span>
              </label>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
              >
                Lấy khóa API
              </a>
            </div>
            <div className="relative">
              <input
                id="gemini-api-key"
                type={showKey ? 'text' : 'password'}
                value={config.apiKey}
                onChange={(e) => {
                  setTestResult(null);
                  onChange({ ...config, apiKey: e.target.value });
                }}
                placeholder="Bắt buộc nhập khóa AIzaSy..."
                autoComplete="off"
                spellCheck={false}
                required
                className={`w-full h-9 pl-3 pr-9 text-xs font-mono border rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15 transition-colors ${
                  config.apiKey.trim()
                    ? 'bg-slate-50 border-slate-200'
                    : 'bg-amber-50/50 border-amber-300'
                }`}
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Ẩn API Key' : 'Hiện API Key'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 p-1.5 text-slate-500 hover:text-slate-800 rounded transition-colors"
              >
                {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              </button>
            </div>

            {!config.apiKey.trim() && (
              <p className="text-[11px] text-amber-700 leading-relaxed">
                Chưa nhập khóa. Vui lòng dán Gemini API Key cá nhân để kích hoạt tính năng phân tích &amp; tích hợp giáo án.
              </p>
            )}

            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testing || !config.apiKey.trim()}
              className="w-full h-9 px-3 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80 rounded-md inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {testing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Đang kiểm tra kết nối...</span>
                </>
              ) : (
                <>
                  <Wifi className="w-3.5 h-3.5" />
                  <span>Kiểm tra kết nối</span>
                </>
              )}
            </button>

            {testResult && (
              <div
                role="status"
                className={`p-2.5 rounded-md border text-xs leading-relaxed flex items-start gap-2 ${
                  testResult.ok
                    ? 'bg-emerald-50/70 border-emerald-200 text-emerald-800'
                    : 'bg-rose-50/70 border-rose-200 text-rose-800'
                }`}
              >
                {testResult.ok ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-600" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-600" />
                )}
                <span>{testResult.message}</span>
              </div>
            )}
          </div>

          <div className="space-y-1.5 pt-1">
            <label
              htmlFor="gemini-model-select"
              className="block text-xs font-medium text-slate-700"
            >
              Mô hình AI phân tích
            </label>
            <select
              id="gemini-model-select"
              value={config.model}
              onChange={(e) =>
                onChange({ ...config, model: e.target.value as GeminiModelId })
              }
              className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
            >
              {GEMINI_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.note})
                </option>
              ))}
            </select>
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* Section 2: Grade Level & Subject */}
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Cấp học &amp; Môn học
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Căn cứ chọn đúng mã chỉ báo theo Thông tư 02/2025/TT-BGDĐT.
            </p>
          </div>

          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">
              Cấp học
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
              {levels.map((lv) => {
                const active = config.level === lv;
                const shortName =
                  lv === 'TIEU_HOC'
                    ? 'Tiểu học'
                    : lv === 'THCS'
                      ? 'THCS'
                      : 'THPT';
                return (
                  <button
                    key={lv}
                    type="button"
                    onClick={() => onChange({ ...config, level: lv })}
                    className={`h-8 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {shortName}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-500">
              {EDUCATION_LEVEL_LABELS[config.level].nlsBand}
            </p>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="subject-select"
                className="text-xs font-medium text-slate-700"
              >
                Môn học
              </label>
              <button
                type="button"
                onClick={() => {
                  if (customSubjectMode) {
                    setCustomSubjectMode(false);
                    if (!COMMON_SUBJECTS.includes(config.subject)) {
                      onChange({ ...config, subject: COMMON_SUBJECTS[0] });
                    }
                  } else {
                    setCustomSubjectMode(true);
                  }
                }}
                className="text-[11px] font-medium text-indigo-600 hover:text-indigo-800 whitespace-nowrap"
              >
                {customSubjectMode ? 'Chọn từ danh sách' : 'Nhập môn khác'}
              </button>
            </div>

            {customSubjectMode ? (
              <input
                id="subject-select"
                type="text"
                value={config.subject}
                onChange={(e) =>
                  onChange({ ...config, subject: e.target.value })
                }
                placeholder="Ví dụ: Giáo dục địa phương..."
                className="w-full h-9 px-3 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
              />
            ) : (
              <select
                id="subject-select"
                value={
                  COMMON_SUBJECTS.includes(config.subject)
                    ? config.subject
                    : COMMON_SUBJECTS[0]
                }
                onChange={(e) =>
                  onChange({ ...config, subject: e.target.value })
                }
                className="w-full h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-900 focus:outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/15"
              >
                {COMMON_SUBJECTS.map((subj) => (
                  <option key={subj} value={subj}>
                    {subj}
                  </option>
                ))}
              </select>
            )}
          </div>
        </section>

        <hr className="border-slate-100" />

        {/* Section 3: Integration Mode (1, 2, or All 3) & Pillars */}
        <section className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              Chế độ &amp; Nội dung tích hợp
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn tích hợp 1 loại, kết hợp 2 loại hoặc đầy đủ cả 3 loại.
            </p>
          </div>

          {/* Explicit 1 / 2 / 3 Mode Switcher */}
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-md">
            {([
              { count: 1 as const, label: '1 loại' },
              { count: 2 as const, label: '2 loại' },
              { count: 3 as const, label: 'Cả 3 loại' },
            ]).map((item) => {
              const active = activeModeCount === item.count;
              return (
                <button
                  key={item.count}
                  type="button"
                  onClick={() => applyMode(item.count)}
                  className={`h-8 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Quick pair presets when 2-type mode is active */}
          {activeModeCount === 2 && (
            <div className="grid grid-cols-3 gap-1">
              {([
                { pair: ['NLS', 'AI'] as const, label: 'NLS + AI' },
                { pair: ['NLS', 'ATNM'] as const, label: 'NLS + ATNM' },
                { pair: ['AI', 'ATNM'] as const, label: 'AI + ATNM' },
              ]).map(({ pair, label }) => {
                const isSelected =
                  config.enabledCategories[pair[0]] &&
                  config.enabledCategories[pair[1]];
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => applyPair(pair[0], pair[1])}
                    className={`h-7 px-1.5 text-[11px] font-medium rounded border transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-indigo-50 border-indigo-300 text-indigo-700'
                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Individual Pillar Checkboxes / Radio Switches */}
          <div className="space-y-2.5 pt-0.5">
            {categories.map((cat) => {
              const meta = CATEGORY_META[cat];
              const checked = config.enabledCategories[cat];
              return (
                <label
                  key={cat}
                  className="flex items-start gap-2.5 cursor-pointer group"
                >
                  <input
                    type={activeModeCount === 1 ? 'radio' : 'checkbox'}
                    name={activeModeCount === 1 ? 'single-pillar-choice' : undefined}
                    checked={checked}
                    onChange={() => handlePillarClick(cat)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-medium text-slate-900 group-hover:text-indigo-700 transition-colors">
                      {meta.shortLabel}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {meta.legalRef}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>

          <p className="text-[11px] text-slate-500 leading-relaxed">
            Đang áp dụng:{' '}
            <span className="font-medium text-slate-700">
              {activeCategories.map((c) => CATEGORY_META[c].shortLabel).join(' + ')}
            </span>
          </p>
        </section>

        <hr className="border-slate-100" />

        {/* Section 4: Word Export Text Colors */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Bảng màu chữ trong Word
            </h2>
            <button
              type="button"
              onClick={resetColors}
              title="Khôi phục bảng màu mặc định"
              className="text-[11px] font-medium text-slate-500 hover:text-indigo-600 inline-flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Mặc định</span>
            </button>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Đoạn chèn mới được in nghiêng và định dạng màu phân biệt để Tổ chuyên môn dễ kiểm duyệt.
          </p>

          <div className="space-y-2">
            {categories.map((cat) => {
              const meta = CATEGORY_META[cat];
              const hex = config.colors[cat];
              return (
                <div
                  key={cat}
                  className="flex items-center justify-between gap-2 py-1"
                >
                  <span className="text-xs text-slate-700 font-medium truncate">
                    {meta.shortLabel}
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 uppercase">
                      {hex}
                    </span>
                    <input
                      type="color"
                      aria-label={`Chọn màu chữ cho ${meta.shortLabel}`}
                      value={hex}
                      onChange={(e) => updateColor(cat, e.target.value)}
                      className="w-7 h-7 rounded border border-slate-200 cursor-pointer bg-white p-0.5"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </aside>
  );
};
