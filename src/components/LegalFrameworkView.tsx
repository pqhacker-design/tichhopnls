import React from 'react';
import {
  CATEGORY_META,
  EDUCATION_LEVEL_LABELS,
  LEGAL_REFERENCE_SECTIONS,
} from '../constants/legalFramework';

export const LegalFrameworkView: React.FC = () => {
  return (
    <div className="max-w-5xl mx-auto px-6 py-8 space-y-10">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Cơ sở pháp lý &amp; Khung chỉ báo tích hợp
        </h1>
        <p className="text-sm text-slate-600 mt-1.5 max-w-3xl leading-relaxed">
          Hệ thống chỉ dẫn (System Instructions) nạp cho Gemini API được đối chiếu chặt chẽ theo 3 văn bản chỉ đạo chuyên môn của Bộ Giáo dục và Đào tạo cùng chuẩn Kế hoạch bài dạy Công văn 5512/BGDĐT-GDTrH.
        </p>
      </div>

      {/* Section 1: Thông tư 02/2025/TT-BGDĐT */}
      <section className="space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <div className="text-xs font-medium text-indigo-700">
            01. Khung Năng lực số cho người học
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
            {CATEGORY_META.NLS.fullLabel}
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            6 miền năng lực với hệ thống mã chỉ báo phân bậc theo từng cấp học phổ thông.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(['TIEU_HOC', 'THCS', 'THPT'] as const).map((lv) => {
            const info = EDUCATION_LEVEL_LABELS[lv];
            return (
              <div
                key={lv}
                className="p-4 bg-white border border-slate-200 rounded-lg space-y-1.5"
              >
                <div className="text-sm font-semibold text-slate-900">
                  {info.label}
                </div>
                <div className="text-xs text-slate-600">{info.nlsBand}</div>
                <div className="text-[11px] font-mono text-indigo-700 pt-1">
                  VD: {info.codeExamples}
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-200">
          {LEGAL_REFERENCE_SECTIONS.nlsDomains.map((domain) => (
            <div
              key={domain.code}
              className="px-4 py-3 grid grid-cols-1 md:grid-cols-12 gap-2 items-baseline"
            >
              <div className="md:col-span-4 text-xs font-semibold text-slate-900">
                <span className="font-mono text-indigo-700 mr-2">
                  {domain.code}
                </span>
                {domain.name}
              </div>
              <div className="md:col-span-8 text-xs text-slate-600 leading-relaxed">
                {domain.indicators}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: Quyết định 2422 & CV 5588 */}
      <section className="space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <div className="text-xs font-medium text-indigo-700">
            02. Khung nội dung Giáo dục Trí tuệ nhân tạo
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
            Quyết định số 2422/QĐ-BGDĐT (18/8/2026) &amp; Công văn 5588/BGDĐT-GDPT
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LEGAL_REFERENCE_SECTIONS.aiStrands.map((strand) => (
            <div
              key={strand.code}
              className="p-4 bg-white border border-slate-200 rounded-lg space-y-1.5"
            >
              <div className="text-xs font-mono font-semibold text-purple-700">
                {strand.code}
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                {strand.name}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {strand.detail}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Công văn 8717 */}
      <section className="space-y-4">
        <div className="border-b border-slate-200 pb-3">
          <div className="text-xs font-medium text-indigo-700">
            03. Giáo dục An toàn, an ninh mạng trong nhà trường
          </div>
          <h2 className="text-lg font-semibold text-slate-900 mt-0.5">
            Công văn số 8717/BGDĐT-GDĐH (03/12/2026)
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {LEGAL_REFERENCE_SECTIONS.cyberPillars.map((pillar) => (
            <div
              key={pillar.code}
              className="p-4 bg-white border border-slate-200 rounded-lg space-y-1.5"
            >
              <div className="text-xs font-mono font-semibold text-emerald-700">
                {pillar.code}
              </div>
              <h3 className="text-sm font-semibold text-slate-900">
                {pillar.name}
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {pillar.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
