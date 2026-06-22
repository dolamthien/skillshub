# Kế hoạch Việt Hóa (Localization Plan)

Tài liệu này hệ thống lại toàn bộ các component, màn hình và chức năng cần được Việt hóa (i18n), chia thành từng giai đoạn (Phase) để dễ theo dõi và triển khai một cách rành mạch, không bị sót.

Trạng thái: 
- [ ] Chưa bắt đầu
- [x] Hoàn thành / Cơ bản hoàn thành
- [~] Đang làm / Cần rà soát

## Phase 1: Core Layout & Shared Components (Khung giao diện chung)
Các thành phần hiển thị ở mọi màn hình, thanh công cụ dùng chung.
- [x] Sidebar Navigation (`nav` & `menu` trong `vi.json` / `en.json`)
- [x] Topbar / Header (Menu người dùng, đổi ngôn ngữ)
- [x] Standard Components (`StandardToolbar`, `StandardFilterBar`, `StandardBulkBar`, `StandardPagination`)
- [x] Common Actions / Text (`common` words: Thêm, Sửa, Xóa, Hủy, Lưu, Đóng, Tổng đếm...)

## Phase 2: Nền tảng Dữ liệu (Core Data / Taxonomies)
Hệ thống các danh mục làm cơ sở định cấu trúc cho câu hỏi.
- [x] **Danh mục (Categories)**: `CategoriesManager.tsx` & `SmartCategoryImportModal.tsx`
- [x] **Kỹ năng (Skills)**: `SkillsManager.tsx` & `SmartSkillImportModal.tsx`
- [x] **Cấp độ (Levels)**: `LevelsManager.tsx`
- [x] **Thẻ (Tags)**: `TagsManager.tsx`
- [x] **Công cụ tạo dữ liệu chung**: `SmartImportModal.tsx`

## Phase 3: Ngân hàng câu hỏi (Question Bank)
Màn hình cốt lõi quản lý hệ thống nội dung câu hỏi.
- [x] **Danh sách câu hỏi**: `QuestionsManager.tsx`
- [x] **Form chi tiết câu hỏi (Tạo/Sửa)**: `QuestionFormModal.tsx` 
- [x] **Tạo nội dung tự động (AI)**: `SmartContentManager.tsx` & `SmartDataGeneratorModal.tsx`

## Phase 4: Kịch bản và Đề thi (Blueprints & Tests)
Quản lý cấu trúc đề và đề thi tĩnh/động.
- [~] **Kịch bản (Blueprints)**: `TestBlueprintManager.tsx` & `SmartBlueprintModal.tsx` *(Đang thực hiện)*
- [ ] **Danh sách Đề thi**: `TestsManager.tsx`
- [ ] **Tạo đề thi thủ công**: `TestBuilderModal.tsx`
- [ ] **Tạo đề thi tự động (AI)**: `SmartBuilderModal.tsx`

## Phase 5: Quản trị Người dùng & Phân quyền (Users & Administration)
- [ ] **Người dùng**: `UsersManager.tsx`
- [ ] **Clients (Nguồn)**: `ClientsManager.tsx` & `ClientSelector.tsx`
- [ ] **Phân quyền (Roles)**: `RoleManager.tsx`
- [ ] **Lịch sử đăng nhập**: `LoginActivityManager.tsx`
- [ ] **Lịch sử hoạt động / Làm bài**: `HistoryManager.tsx`

## Phase 6: Tổ chức thi / Đợt thi (Campaigns)
- [ ] **Các chiến dịch & đợt thi**: `CampaignsManager.tsx`

---

## 💡 Phương pháp tiến hành đề xuất:
1. Mỗi **Phase**, chúng ta sẽ rà soát các file tương ứng.
2. Thêm toàn bộ các khóa ngôn ngữ (translation keys) còn thiếu vào `src/i18n/locales/vi.json` và `en.json`.
3. Thay thế các chuỗi ký tự "cứng" (hard-coded strings) trong file `.tsx` thành hàm `t('key', 'Default text')`.
4. Sau khi xong một chức năng, chúng ta đánh dấu `[x]` vào file plan này để theo dõi tiến độ.
