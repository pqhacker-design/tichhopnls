import { buildSystemInstruction } from '../constants/legalFramework';
import type {
  DetectedLessonSection,
  DocxParagraph,
  EducationLevel,
  EnabledCategories,
  GeminiModelId,
  IntegrationCategory,
  IntegrationSuggestion,
} from '../types/lesson';

interface RawAiSuggestion {
  target_id?: string;
  category?: string;
  indicator_code?: string;
  location_label?: string;
  inserted_text?: string;
}

const SUGGESTION_RESPONSE_SCHEMA = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      target_id: {
        type: 'STRING',
        description: 'Mã định danh đoạn gốc chính xác từ danh sách đầu vào (ví dụ: P_6).',
      },
      category: {
        type: 'STRING',
        enum: ['NLS', 'AI', 'ATNM'],
        description: 'Nhóm nội dung tích hợp: NLS, AI hoặc ATNM.',
      },
      indicator_code: {
        type: 'STRING',
        description: 'Mã chỉ báo chuẩn Thông tư 02/2025, Mạch QĐ 2422 hoặc trọng tâm CV 8717.',
      },
      location_label: {
        type: 'STRING',
        description: 'Tên mục hoặc hoạt động trong giáo án (ví dụ: Mục I.2. Năng lực, Hoạt động 2).',
      },
      inserted_text: {
        type: 'STRING',
        description: 'Nội dung tích hợp ngắn gọn, tự nhiên, đúng văn phong sư phạm (không kèm nhãn tiền tố).',
      },
    },
    required: ['target_id', 'category', 'indicator_code', 'location_label', 'inserted_text'],
  },
};

/**
 * Format parsed paragraphs as a compact indexed manuscript for Gemini context analysis.
 */
function buildLessonPayloadText(paragraphs: DocxParagraph[]): string {
  const lines = paragraphs.map((p) => {
    const flags: string[] = [];
    if (p.inTable) flags.push('TRONG_BẢNG');
    if (p.isHeading) flags.push('TIÊU_ĐỀ');
    if (p.hasMath) flags.push('CÓ_CÔNG_THỨC');
    const flagStr = flags.length > 0 ? ` {${flags.join(',')}}` : '';
    return `[${p.id}]${flagStr} ${p.text}`;
  });

  // Cap extreme multi-lesson bundles conservatively while keeping full structure
  const joined = lines.join('\n');
  if (joined.length > 120_000) {
    return `${joined.slice(0, 120_000)}\n... [Lược bớt phần cuối do vượt quá giới hạn ngữ cảnh]`;
  }
  return joined;
}

/**
 * Map HTTP / Gemini API errors into clear, actionable Vietnamese messages.
 */
export function mapGeminiErrorToVietnamese(status: number, rawMessage: string): string {
  const lower = rawMessage.toLowerCase();

  if (
    status === 400 &&
    (lower.includes('api_key_invalid') || lower.includes('api key not valid'))
  ) {
    return 'Gemini API Key không hợp lệ (Lỗi 400). Vui lòng kiểm tra lại khóa tại Google AI Studio và nhập đúng chuỗi ký tự.';
  }

  if (status === 401 || status === 403 || lower.includes('permission_denied')) {
    return 'Không có quyền truy cập Gemini API (Lỗi 403). API Key có thể bị thu hồi, chưa bật Generative Language API hoặc bị giới hạn miền.';
  }

  if (status === 404 || lower.includes('not_found') || lower.includes('is not found')) {
    return 'Model AI được chọn hiện không khả dụng với API Key này (Lỗi 404). Hãy thử chuyển sang model gemini-2.5-flash.';
  }

  if (status === 429 || lower.includes('resource_exhausted') || lower.includes('quota')) {
    return 'Vượt quá giới hạn tần suất hoặc hạn ngạch gọi API (Lỗi 429). Vui lòng đợi 30–60 giây rồi thử lại, hoặc chọn model gemini-2.5-flash.';
  }

  if (status >= 500) {
    return `Máy chủ Gemini đang tạm thời quá tải (Lỗi ${status}). Vui lòng thử lại sau ít phút.`;
  }

  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'Lỗi kết nối mạng khi gọi Gemini API. Vui lòng kiểm tra kết nối Internet hoặc tường lửa trình duyệt.';
  }

  return rawMessage || 'Đã xảy ra lỗi không xác định khi gọi Gemini API.';
}

/**
 * Parse and validate JSON array output returned by Gemini, filtering invalid IDs or disabled categories.
 */
function parseAndValidateSuggestions(
  rawJsonText: string,
  paragraphs: DocxParagraph[],
  enabledCategories: EnabledCategories,
  lessonId: string,
  lessonTitle: string
): IntegrationSuggestion[] {
  const cleaned = rawJsonText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(
      `Phản hồi từ Gemini cho "${lessonTitle}" không đúng định dạng JSON chuẩn. Vui lòng thử phân tích lại hoặc đổi sang model gemini-2.5-pro.`
    );
  }

  const arr: RawAiSuggestion[] = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { items?: unknown }).items)
      ? ((parsed as { items: RawAiSuggestion[] }).items)
      : [];

  if (arr.length === 0) {
    throw new Error(
      `AI không tìm thấy điểm chèn phù hợp cho "${lessonTitle}". Hãy kiểm tra nội dung bài dạy và các mục tích hợp đã chọn.`
    );
  }

  const validIds = new Set(paragraphs.map((p) => p.id));
  const validCategories = new Set<IntegrationCategory>();
  if (enabledCategories.NLS) validCategories.add('NLS');
  if (enabledCategories.AI) validCategories.add('AI');
  if (enabledCategories.ATNM) validCategories.add('ATNM');

  const results: IntegrationSuggestion[] = [];
  const baseUid = `${Date.now().toString(36)}_${lessonId}`;

  arr.forEach((item, index) => {
    const rawId = String(item.target_id ?? '').trim().replace(/^\[|\]$/g, '');
    const rawCat = String(item.category ?? '').trim().toUpperCase() as IntegrationCategory;
    const text = String(item.inserted_text ?? '').trim();

    if (!validIds.has(rawId)) return;
    if (!validCategories.has(rawCat)) return;
    if (!text) return;

    results.push({
      uid: `sug_${baseUid}_${index}`,
      target_id: rawId,
      lesson_id: lessonId,
      lesson_title: lessonTitle,
      category: rawCat,
      indicator_code: String(item.indicator_code ?? '').trim(),
      location_label: String(item.location_label ?? `Đoạn ${rawId}`).trim(),
      inserted_text: text,
      enabled: true,
    });
  });

  if (results.length === 0) {
    throw new Error(
      `Các điểm chèn AI trả về cho "${lessonTitle}" không khớp mã đoạn [P_x] hợp lệ. Vui lòng nhấn Phân tích lại.`
    );
  }

  return results;
}

/**
 * Direct browser call to Gemini REST API v1beta (works 100% statically on Vercel without any backend).
 */
async function callGeminiDirectRest(
  apiKey: string,
  model: GeminiModelId,
  systemInstruction: string,
  userPrompt: string
): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: systemInstruction }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userPrompt }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        responseSchema: SUGGESTION_RESPONSE_SCHEMA,
      },
    }),
  });

  if (!response.ok) {
    let errDetail = '';
    try {
      const errJson = await response.json();
      errDetail = errJson?.error?.message || JSON.stringify(errJson);
    } catch {
      errDetail = await response.text();
    }
    throw new Error(mapGeminiErrorToVietnamese(response.status, errDetail));
  }

  const data = await response.json();
  const text: string | undefined =
    data?.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) {
    throw new Error(
      'Gemini API không trả về nội dung văn bản (có thể bị bộ lọc an toàn chặn hoặc phản hồi rỗng).'
    );
  }

  return text;
}

/**
 * Analyze one or multiple detected lessons inside a single .docx file.
 * Strictly requires the user's personal Gemini API Key (100% browser-side REST call, zero system API key).
 */
export async function analyzeLessonWithGemini(params: {
  apiKey: string;
  model: GeminiModelId;
  level: EducationLevel;
  subject: string;
  enabledCategories: EnabledCategories;
  paragraphs: DocxParagraph[];
  detectedLessons: DetectedLessonSection[];
  selectedLessonIds: string[];
  fileName: string;
  onProgress?: (percent: number, message: string) => void;
}): Promise<IntegrationSuggestion[]> {
  const {
    apiKey,
    model,
    level,
    subject,
    enabledCategories,
    paragraphs,
    detectedLessons,
    selectedLessonIds,
    fileName,
    onProgress,
  } = params;

  const trimmedKey = apiKey.trim();
  if (!trimmedKey) {
    throw new Error(
      'Bắt buộc nhập Gemini API Key cá nhân trước khi phân tích giáo án. Vui lòng dán khóa API vào ô "Gemini API Key" ở bảng cấu hình bên trái.'
    );
  }

  if (!enabledCategories.NLS && !enabledCategories.AI && !enabledCategories.ATNM) {
    throw new Error(
      'Vui lòng chọn ít nhất 1 loại nội dung tích hợp (Năng lực số, Giáo dục AI hoặc An toàn mạng).'
    );
  }

  const targetSections = detectedLessons.filter((sec) =>
    selectedLessonIds.includes(sec.id)
  );
  if (targetSections.length === 0) {
    throw new Error('Vui lòng chọn ít nhất 1 bài dạy trong tệp để phân tích.');
  }

  const allSuggestions: IntegrationSuggestion[] = [];

  for (let i = 0; i < targetSections.length; i++) {
    const section = targetSections[i];
    const sectionParagraphs = paragraphs.slice(section.startIdx, section.endIdx + 1);
    const startPercent = Math.round(15 + (i / targetSections.length) * 75);

    onProgress?.(
      startPercent,
      targetSections.length > 1
        ? `Đang phân tích Bài ${i + 1}/${targetSections.length}: ${section.title}...`
        : `Đang gửi ${sectionParagraphs.length} đoạn văn tới ${model}...`
    );

    const systemInstruction = buildSystemInstruction(
      level,
      subject,
      enabledCategories,
      section.title
    );

    const lessonContent = buildLessonPayloadText(sectionParagraphs);
    const userPrompt = `Tên tệp giáo án: ${fileName}
Bài dạy số ${section.index}/${detectedLessons.length}: ${section.title}
Phạm vi đoạn văn của bài này: ${section.startParagraphId} đến ${section.endParagraphId} (${sectionParagraphs.length} đoạn)

Hãy xác định kỹ nội dung trọng tâm của RIÊNG BÀI DẠY NÀY và tìm các địa chỉ tích hợp [P_x] thích hợp nhất (trả về đúng mảng JSON theo schema đã quy định):

${lessonContent}`;

    const rawJsonText = await callGeminiDirectRest(
      trimmedKey,
      model,
      systemInstruction,
      userPrompt
    );

    const sectionSuggestions = parseAndValidateSuggestions(
      rawJsonText,
      sectionParagraphs,
      enabledCategories,
      section.id,
      section.title
    );

    allSuggestions.push(...sectionSuggestions);
  }

  onProgress?.(98, `Đã hoàn tất phân tích ${targetSections.length} bài dạy.`);
  return allSuggestions;
}

/**
 * Test personal Gemini API Key connectivity directly against Gemini REST API v1beta.
 */
export async function testGeminiConnection(
  apiKey: string,
  model: GeminiModelId
): Promise<{ ok: boolean; message: string }> {
  const trimmedKey = apiKey.trim();

  if (!trimmedKey) {
    return {
      ok: false,
      message:
        'Vui lòng nhập Gemini API Key cá nhân vào ô phía trên trước khi kiểm tra kết nối.',
    };
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(trimmedKey)}`;

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: 'Trả lời ngắn gọn chữ OK.' }] }],
      }),
    });

    if (!response.ok) {
      let errDetail = '';
      try {
        const errJson = await response.json();
        errDetail = errJson?.error?.message || '';
      } catch {
        errDetail = await response.text();
      }
      return {
        ok: false,
        message: mapGeminiErrorToVietnamese(response.status, errDetail),
      };
    }

    return {
      ok: true,
      message: `Kết nối thành công tới ${model} bằng API Key cá nhân.`,
    };
  } catch (error) {
    return {
      ok: false,
      message: mapGeminiErrorToVietnamese(
        0,
        error instanceof Error ? error.message : 'Lỗi kết nối mạng'
      ),
    };
  }
}
