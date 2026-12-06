import type {
  EducationLevel,
  EnabledCategories,
  GeminiModelId,
  IntegrationCategory,
} from '../types/lesson';

export const EDUCATION_LEVEL_LABELS: Record<
  EducationLevel,
  { label: string; nlsBand: string; codeExamples: string }
> = {
  TIEU_HOC: {
    label: 'Tiểu học',
    nlsBand: 'Bậc Cơ bản 1–2 (CB1: Lớp 1–3; CB2: Lớp 4–5)',
    codeExamples: '1.1.CB2a, 2.2.CB1b, 3.1.CB2a, 4.2.CB2a, 6.1.CB2a',
  },
  THCS: {
    label: 'Trung học cơ sở (THCS)',
    nlsBand: 'Bậc Trung cấp 1 (TC1: Lớp 6–7; TC2: Lớp 8–9)',
    codeExamples: '1.2.TC1a, 2.4.TC2a, 3.1.TC2b, 4.2.TC1b, 5.2.TC2a, 6.2.TC2a',
  },
  THPT: {
    label: 'Trung học phổ thông (THPT)',
    nlsBand: 'Bậc Nâng cao 1 (NC1: Lớp 10–12)',
    codeExamples: '1.2.NC1a, 2.4.NC1b, 3.2.NC1a, 4.2.NC1a, 5.3.NC1a, 6.3.NC1b',
  },
};

export const COMMON_SUBJECTS: string[] = [
  'Toán học',
  'Ngữ văn',
  'Tiếng Anh',
  'Khoa học tự nhiên',
  'Vật lí',
  'Hóa học',
  'Sinh học',
  'Lịch sử và Địa lí',
  'Lịch sử',
  'Địa lí',
  'Tin học',
  'Công nghệ',
  'Giáo dục công dân',
  'Giáo dục Kinh tế và Pháp luật',
  'Hoạt động trải nghiệm, hướng nghiệp',
  'Âm nhạc / Mĩ thuật',
];

export const GEMINI_MODELS: Array<{
  id: GeminiModelId;
  label: string;
  note: string;
}> = [
  {
    id: 'gemini-2.5-flash',
    label: 'gemini-2.5-flash',
    note: 'Mặc định — Nhanh, tiết kiệm',
  },
  {
    id: 'gemini-2.5-pro',
    label: 'gemini-2.5-pro',
    note: 'Phân tích sư phạm chuyên sâu',
  },
  {
    id: 'gemini-3.1-pro-preview',
    label: 'gemini-3.1-pro-preview',
    note: 'Thế hệ mới — Lập luận nâng cao',
  },
];

export const CATEGORY_META: Record<
  IntegrationCategory,
  {
    shortLabel: string;
    fullLabel: string;
    legalRef: string;
    defaultColor: string;
  }
> = {
  NLS: {
    shortLabel: 'Năng lực số',
    fullLabel: 'Khung Năng lực số (TT 02/2025/TT-BGDĐT)',
    legalRef: 'Thông tư 02/2025/TT-BGDĐT',
    defaultColor: '#0056B3',
  },
  AI: {
    shortLabel: 'Giáo dục AI',
    fullLabel: 'Giáo dục Trí tuệ nhân tạo (QĐ 2422 & CV 5588)',
    legalRef: 'QĐ 2422/QĐ-BGDĐT & CV 5588',
    defaultColor: '#6F42C1',
  },
  ATNM: {
    shortLabel: 'An toàn mạng',
    fullLabel: 'An toàn, an ninh mạng (CV 8717/BGDĐT-GDĐH)',
    legalRef: 'Công văn 8717/BGDĐT-GDĐH',
    defaultColor: '#198754',
  },
};

export const LEGAL_REFERENCE_SECTIONS = {
  nlsDomains: [
    {
      code: 'Miền 1',
      name: 'Khai thác dữ liệu và thông tin',
      indicators: '1.1 Duyệt, tìm kiếm & lọc dữ liệu số · 1.2 Đánh giá dữ liệu & nguồn tin · 1.3 Quản lí dữ liệu & thông tin số',
    },
    {
      code: 'Miền 2',
      name: 'Giao tiếp và hợp tác trong môi trường số',
      indicators: '2.1 Tương tác qua công nghệ số · 2.2 Chia sẻ dữ liệu · 2.3 Thực hiện trách nhiệm công dân · 2.4 Hợp tác qua công nghệ số · 2.5 Ứng xử trên mạng · 2.6 Quản lí danh tính số',
    },
    {
      code: 'Miền 3',
      name: 'Sáng tạo nội dung số',
      indicators: '3.1 Phát triển nội dung số · 3.2 Tích hợp & tạo lập lại nội dung · 3.3 Bản quyền và giấy phép · 3.4 Lập trình',
    },
    {
      code: 'Miền 4',
      name: 'An toàn',
      indicators: '4.1 Bảo vệ thiết bị · 4.2 Bảo vệ dữ liệu cá nhân & quyền riêng tư · 4.3 Bảo vệ sức khỏe và tinh thần · 4.4 Bảo vệ môi trường',
    },
    {
      code: 'Miền 5',
      name: 'Giải quyết vấn đề',
      indicators: '5.1 Giải quyết vấn đề kĩ thuật · 5.2 Xác định nhu cầu & giải pháp công nghệ · 5.3 Sử dụng sáng tạo công nghệ số · 5.4 Xác định lỗ hổng năng lực số',
    },
    {
      code: 'Miền 6',
      name: 'Ứng dụng Trí tuệ nhân tạo (AI)',
      indicators: '6.1 Hiểu biết về AI · 6.2 Sử dụng AI có trách nhiệm · 6.3 Đánh giá kết quả và giới hạn của AI',
    },
  ],
  aiStrands: [
    {
      code: 'Mạch 1',
      name: 'Tư duy lấy con người làm trung tâm',
      detail: 'Xác định vai trò chủ thể quyết định của con người; AI là công cụ hỗ trợ tư duy, học tập, không thay thế sáng tạo và trách nhiệm cá nhân.',
    },
    {
      code: 'Mạch 2',
      name: 'Đạo đức AI',
      detail: 'Nhận diện thiên kiến dữ liệu, ảo giác thông tin (hallucination), tôn trọng bản quyền học thuật, trung thực khi sử dụng công cụ AI tạo sinh.',
    },
    {
      code: 'Mạch 3',
      name: 'Các kỹ thuật và ứng dụng AI',
      detail: 'Hiểu nguyên lí học máy/dữ liệu huấn luyện phù hợp lứa tuổi; viết câu lệnh (prompt) có cấu trúc và khai thác AI vào giải quyết nhiệm vụ môn học.',
    },
    {
      code: 'Mạch 4',
      name: 'Thiết kế hệ thống AI',
      detail: 'Hình dung quy trình dữ liệu đầu vào – xử lí – đầu ra – kiểm thử độ tin cậy, góp phần xây dựng giải pháp số đơn giản phục vụ cộng đồng.',
    },
  ],
  cyberPillars: [
    {
      code: 'Trụ cột 1',
      name: 'Bảo vệ dữ liệu cá nhân & danh tính số',
      detail: 'Không chia sẻ thông tin nhạy cảm (số điện thoại, địa chỉ gia đình, hóa đơn thật, tài khoản cá nhân) khi đưa dữ liệu lên nền tảng trực tuyến hoặc chatbot AI.',
    },
    {
      code: 'Trụ cột 2',
      name: 'Nhận diện lừa đảo trực tuyến & mã độc',
      detail: 'Phát hiện liên kết giả mạo (phishing), tài khoản mạo danh, nội dung deepfake và phòng tránh tải học liệu từ nguồn không tin cậy.',
    },
    {
      code: 'Trụ cột 3',
      name: 'Kiểm chứng nguồn tin & chống tin giả',
      detail: 'Đối chiếu chéo ít nhất 2 nguồn chính thống, kiểm tra tác giả, thời điểm xuất bản và dấu hiệu thao túng số liệu trước khi trích dẫn vào bài học.',
    },
    {
      code: 'Trụ cột 4',
      name: 'Sử dụng công cụ số an toàn & văn minh',
      detail: 'Tuân thủ quy tắc ứng xử trên LMS/nhóm lớp trực tuyến, thiết lập quyền chia sẻ tệp phù hợp và tôn trọng bản quyền số.',
    },
  ],
};

/**
 * Build the strict Vietnamese MOET systemInstruction injected into Gemini API calls.
 * Adapts dynamically to 1-type, 2-type, or all-3-types selection and specific lesson context.
 */
export function buildSystemInstruction(
  level: EducationLevel,
  subject: string,
  enabledCategories: EnabledCategories,
  lessonTitle?: string
): string {
  const levelInfo = EDUCATION_LEVEL_LABELS[level];
  const activeList: IntegrationCategory[] = [];
  if (enabledCategories.NLS) activeList.push('NLS');
  if (enabledCategories.AI) activeList.push('AI');
  if (enabledCategories.ATNM) activeList.push('ATNM');

  const allowedCategoriesText = activeList.join(', ');
  const activeCount = activeList.length;

  const modeDescription =
    activeCount === 1
      ? `CHẾ ĐỘ TÍCH HỢP 1 LOẠI DUY NHẤT (${CATEGORY_META[activeList[0]].shortLabel} - ${activeList[0]}): Chỉ đề xuất các điểm chèn thuộc loại "${activeList[0]}", chọn từ 3 đến 5 điểm chèn sắc nét, bám sát nhất với nội dung bài học.`
      : activeCount === 2
        ? `CHẾ ĐỘ TÍCH HỢP KẾT HỢP 2 LOẠI (${activeList.map((c) => `${CATEGORY_META[c].shortLabel} [${c}]`).join(' + ')}): Phân bổ cân đối giữa đúng 2 loại này (mỗi loại 2–3 điểm, tổng cộng 4 đến 6 điểm chèn đắt giá nhất).`
        : `CHẾ ĐỘ TÍCH HỢP ĐẦY ĐỦ CẢ 3 LOẠI (NLS + AI + ATNM): Phân bổ hài hòa cả 3 trụ cột (mỗi loại từ 1–3 điểm, tổng cộng 4 đến 8 điểm chèn đắt giá nhất trong bài).`;

  const legalSections: string[] = [];
  if (enabledCategories.NLS) {
    legalSections.push(`- Năng lực số — category = "NLS" (Thông tư số 02/2025/TT-BGDĐT):
   + Đối chiếu chính xác 6 miền năng lực: (1) Khai thác dữ liệu và thông tin (1.1–1.3); (2) Giao tiếp và hợp tác trong môi trường số (2.1–2.6); (3) Sáng tạo nội dung số (3.1–3.4); (4) An toàn (4.1–4.4); (5) Giải quyết vấn đề (5.1–5.4); (6) Ứng dụng Trí tuệ nhân tạo (6.1–6.3).
   + Bắt buộc gắn đúng mã chỉ báo theo cấp học ${levelInfo.label} (ví dụ định dạng mã: ${levelInfo.codeExamples}).`);
  }
  if (enabledCategories.AI) {
    legalSections.push(`- Giáo dục Trí tuệ nhân tạo — category = "AI" (Quyết định số 2422/QĐ-BGDĐT ngày 18/8/2026 & Công văn 5588/BGDĐT-GDPT):
   + Tích hợp sâu sắc theo 4 mạch kiến thức: Mạch 1: Tư duy lấy con người làm trung tâm; Mạch 2: Đạo đức AI (trung thực học thuật, kiểm chứng kết quả AI, nhận diện thiên kiến/ảo giác); Mạch 3: Các kỹ thuật và ứng dụng AI (khai thác công cụ AI hỗ trợ học tập phù hợp bộ môn); Mạch 4: Thiết kế hệ thống AI (tư duy đầu vào – xử lí – đầu ra).
   + Trong indicator_code ghi rõ mạch (ví dụ: "QĐ 2422 - Mạch 2: Đạo đức AI" hoặc "QĐ 2422 - Mạch 3").`);
  }
  if (enabledCategories.ATNM) {
    legalSections.push(`- An toàn, an ninh mạng — category = "ATNM" (Công văn số 8717/BGDĐT-GDĐH ngày 03/12/2026):
   + Lồng ghép tự nhiên kỹ năng bảo vệ dữ liệu cá nhân (ẩn danh thông tin gia đình/học sinh khi xử lý số liệu, không tải dữ liệu nhạy cảm lên nền tảng mở), nhận diện lừa đảo trực tuyến/deepfake, kiểm chứng nguồn tin và sử dụng công cụ số/LMS an toàn.
   + Trong indicator_code ghi rõ trọng tâm (ví dụ: "CV 8717 - Bảo vệ dữ liệu cá nhân" hoặc "CV 8717 - Kiểm chứng nguồn tin").`);
  }

  return `Bạn là Chuyên gia Thiết kế Chương trình Giáo dục Phổ thông Việt Nam (chuẩn Công văn 5512/BGDĐT-GDTrH) và chuyên gia tích hợp Năng lực số, Giáo dục AI, An toàn an ninh mạng vào Kế hoạch bài dạy (giáo án).

THÔNG TIN NGỮ CẢNH BÀI DẠY ĐANG PHÂN TÍCH:
- Cấp học: ${levelInfo.label} (Mức độ Khung năng lực số tương ứng: ${levelInfo.nlsBand})
- Môn học: ${subject || 'Chưa xác định (hãy suy luận từ nội dung bài học)'}
${lessonTitle ? `- Bài dạy cụ thể đang xử lý: ${lessonTitle}` : ''}
- Các trụ cột ĐƯỢC PHÉP tích hợp: [${allowedCategoriesText}]. TUYỆT ĐỐI KHÔNG trả về bất kỳ category nào ngoài danh sách [${allowedCategoriesText}].
- ${modeDescription}

CƠ SỞ PHÁP LÝ BẮT BUỘC PHẢI ĐỐI CHIẾU CHÍNH XÁC:
${legalSections.join('\n\n')}

QUY TẮC XÁC ĐỊNH NỘI DUNG BÀI DẠY & CHỌN ĐỊA CHỈ CHÈN (ANCHOR POINTS):
- Đầu vào là toàn bộ các đoạn văn của RIÊNG BÀI DẠY NÀY đã được đánh mã định danh [P_x] (bao gồm cả đoạn nằm trong bảng).
- Trước khi chọn vị trí chèn, hãy nhận diện chính xác mục tiêu kiến thức, thiết bị/học liệu và từng hoạt động trọng tâm của bài dạy này để đề xuất nội dung tích hợp gắn chặt với bài toán, ngữ liệu và nhiệm vụ thực tế của chính bài này (không viết chung chung hay nhầm sang bài khác).
- Ưu tiên các địa chỉ chèn đắt giá nhất trong cấu trúc CV 5512: Mục I.2. Năng lực; Mục II. Thiết bị dạy học và học liệu; và Bước Tổ chức thực hiện / Chuyển giao nhiệm vụ / Báo cáo thảo luận / Luyện tập - Vận dụng của các Hoạt động học tập. Tránh nhồi nhét gây loãng giáo án.
- Mỗi đối tượng phải có "target_id" khớp CHÍNH XÁC 100% với một mã [P_x] có tồn tại trong danh sách đoạn văn đầu vào.
- Nội dung "inserted_text" phải viết bằng tiếng Việt chuẩn mực sư phạm, ngắn gọn (1–3 câu), tự nhiên. Không lặp lại tiền tố "[Tích hợp ...]" trong inserted_text vì hệ thống sẽ tự định dạng nhãn khi xuất Word.

ĐỊNH DẠNG ĐẦU RA:
Chỉ trả về một mảng JSON hợp lệ (JSON Array), mỗi phần tử gồm đúng 5 trường:
- "target_id": chuỗi mã đoạn gốc chính xác từ đầu vào (ví dụ "P_12")
- "category": một trong [${allowedCategoriesText}]
- "indicator_code": mã chỉ báo / mạch kiến thức chuẩn pháp lý
- "location_label": tên mục hoặc hoạt động nơi chèn (ví dụ "Mục I.2. Về năng lực", "Hoạt động 2 - Bước 2")
- "inserted_text": đoạn nội dung tích hợp ngắn gọn, sát thực tế bài dạy này.`;
}
