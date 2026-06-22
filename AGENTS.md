# Standard Category Skill

Dưới đây là tài liệu chuẩn hóa về cấu trúc và quy trình (Standard Category Skill) được đúc kết từ màn hình "Questions" để áp dụng cho bất kỳ màn hình Danh mục nào mới trong tương lai.

## 1. Data & State Management Logic
- **Data Load**: Lấy toàn bộ dữ liệu 1 lần từ Firestore (Late loading không phù hợp cho trường hợp này vì dữ liệu đã phân luồng theo client và yêu cầu sort/filter phức tạp trên nhiều field).
- **Trạng thái (States)**:
  - `items`: Danh sách dữ liệu chính.
  - `search`: State lưu trữ chuỗi tìm kiếm text.
  - `filters`: Các state riêng cho bộ lọc (VD: `categoryFilter`, `levelFilter`, `statusFilter`).
  - `selectedIds`: `Set<string>` để lưu trữ các ID của item đang được chọn (phục vụ Bulk Actions).
  - Khung nhìn (View Mode): `viewMode` với các giá trị 'table', 'list', 'card'.
  - **Phân trang (Pagination)**: `currentPage` (trang hiện tại, default 1), `itemsPerPage` (số dòng, default 20/50/100).
- **Derived State (Dữ liệu phái sinh)**:
  - Dữ liệu đã xử lý bộ lọc (`filteredItems`): Là sự kết hợp của Search và Filters.
  - Reset trang: Tự động reset `currentPage = 1` thông qua `useEffect` mỗi khi `search`, `filters`, hoặc độ dài của `items` thay đổi.
  - Dữ liệu hiển thị (`paginatedItems`): Lấy ra từ bảng `filteredItems` bằng hàm `.slice()`.

## 2. Layout Structure
Thứ tự phân bổ UI theo chiều dọc (Vertical Layout):
1. **Header Row**: 
   - Tiêu đề & Tổng số lượng (Total: `filteredItems.length`).
   - Cụm Action: Chuyển đổi View (Thứ tự mặc định: Card, List, Table), nút "Smart Import" và "New [Item]".
2. **Bulk Action Bar (Sticky)**:
   - Hiển thị khi `selectedIds.size > 0`.
   - Classes quan trọng: `sticky`, `z-50`, `overflow-visible`. Flex box cho phép bọc dòng (`flex-wrap`).
   - Thành phần: 
     - Số lượng đang chọn (`selectedIds.size` selected) + Nút "Clear".
     - Control cập nhật hàng loạt (Select Box, Input...). Khi hiện dropdown/suggest (ví dụ Tag suggest), cần z-index rất cao (vd: `z-[100]`) và container để `overflow-visible`.
     - Nút Update & Nút Delete.
     - **Validation**: Bắt buộc giới hạn Bulk Edit tối đa 500 records trong một lần gọi API (Firestore batch limit) - Cảnh báo bằng `alert` và chặn action.
3. **Filter & Search Bar**:
   - Ô Input Search (có Icon).
   - Các Select/Dropdown Filters.
4. **Data Grid (Khung hiển thị dữ liệu gốc)**:
   - Áp dụng render `paginatedItems.map(...)`.
   - **Table View**: Header Checkbox (Select/Deselect All) chỉ áp dụng cho `paginatedItems` (trang hiện tại). View này hỗ trợ sắp xếp.
5. **Pagination Bar (Bottom)**:
   - Chọn `Rows per page` (20/50/100).
   - Đoạn văn bản mô tả Showing [Start] to [End] of [Total].
   - Cụm điều hướng trang (Prev Button, Info Page X of Y, Next Button).

## 3. Bulk Action Atomicity & Safety (Kinh nghiệm rút ra)
- Sử dụng `writeBatch` của Firestore để đóng gói toàn bộ các tiến trình Write và Delete. Đảm bảo an toàn 100% hoặc thất bại 0%.
- Không dùng vòng lặp `.update()` trực tiếp từng Document gây nguy cơ rớt gói dữ liệu (Race Condition / Quota Exceeded).
- Bắt buộc kiểm tra Limit: `if (selectedIds.size > 500) { alert("Max limit 500"); return; }`.

## 4. Giao tiếp khi thêm danh mục mới
Bất cứ khi nào Người dùng (User) yêu cầu "tạo [Tên Danh Mục] chuẩn hóa", AI được chỉ thị phải tra cứu "Standard Category Skill" và áp dụng đầy đủ các component, logic, phân trang và UI design này một cách đồng nhất.

## 5. Standard Entry/Edit Form (Modal) Logic
Để đảm bảo trải nghiệm Entry/Edit dữ liệu (tạo mới / cập nhật) một cách đồng nhất, chuyên nghiệp và hạn chế lỗi, cấu trúc Modal được chuẩn hóa theo các tiêu chí sau:

**A. UI & Layout Structure (Framing):**
- Sử dụng `<AnimatePresence>` kết hợp `motion.div` để tạo hiệu ứng popup.
- Lớp nền (Backdrop): `bg-slate-900/40 backdrop-blur-sm` - block clicking bên ngoài.
- Container: Căn giữa, tuỳ kích thước modal (`max-w-4xl` hoặc nhỏ hơn), `bg-white`, bo góc `rounded-2xl`, vát bóng `shadow-2xl`, phải thiết lập chiều cao dạng flex `flex flex-col` và `max-h-[90vh]` hoặc `h-full` đảm bảo không bị tràn trên thiết bị nhỏ.
- Chia làm 3 phần độc lập (Header, Body, Footer):
  - **Sticky Header**: Chứa Tiêu đề (dựa vào cờ `editingItem` để đổi Text "Edit [Item]" hoặc "Add New [Item]") và nút Close `<X/>`. Phải có viền `border-b border-slate-100`.
  - **Scrollable Body**: Phần nội dung Form chính. Cần có class `flex-1 overflow-y-auto p-6 space-y-6` để thanh cuộc chỉ xuất hiện bên trong Body, không cuộn nguyên màn hình. Các Input, Label phải sử dụng spacing chuẩn, style `border border-slate-200 focus:border-blue-500 rounded-xl`.
  - **Sticky Footer**: Nơi chứa nút Action Buttons (VD: "Save [Item]"). Có nền `bg-slate-50`, viền `border-t border-slate-100 p-6`, không bị cuộn trôi theo Body. Nút bấm chính cần vát bóng `shadow-lg shadow-blue-500/20`.

**B. State Management & Lifecycle:**
- `isModalOpen` (boolean): Bật/tắt Modal.
- `editingItem` (Object | null): Ghi nhận Trạng thái. Null = Tạo mới. Có Data = Cập nhật.
- Hàm `resetForm()`: Bắt buộc được gọi trước khi bật Modal **Tạo Mới** để clear state cũ rác, và tránh tình trạng dính Data của lần Edit trước đó.

**C. Validation & Data Submit (Write Operations):**
- Vô hiệu hoá (Disable) nút Submit liên tục nếu thiếu Data bắt buộc (`disabled={!isValid}`).
- Injection Timestamps: Tạo mới lúc submit `createdAt: serverTimestamp()`. Cập nhật lúc submit `updatedAt: serverTimestamp()`.
- Chặn (Prevent) hành vi submit default của form. Sau khi hoàn thành ghi vào Firestore: 
  1. Fetch lại Data. 
  2. Đóng Modal. 
  3. Xoá (Reset) các form states.

## 6. UI Consistency & Action Button Standards
- **Button Alt-titles (Accessibility)**: Mọi nút bấm (icon-only hoặc text) bắt buộc phải có thuộc tính `title` mô tả hành động (VD: `title="Edit"`, `title="Use Blueprint"`).
- **Core Action Set**: Một màn hình danh mục cơ bản phải cung cấp đủ bộ 4 thao tác:
  1. **Clone**: Sao chép dữ liệu hiện có thành bản ghi mới (mặc định thêm tiền tố " (Copy)" vào tên).
  2. **Edit**: Mở Form chỉnh sửa.
  3. **Use Template / Run**: Kích hoạt quy trình sử dụng (ví dụ: Tạo bài test từ Blueprint).
  4. **Delete**: Xoá dữ liệu (cần có xác nhận).
- **Layout Order Consistency**:
  - Nút Đóng (X) trên Header các Modal luôn nằm ở góc trên cùng bên phải.
  - Các nút bấm thao tác (Buttons) ở thanh công cụ đồng cấp phải có cùng chiều cao (mặc định `h-[42px]` hoặc `h-[40px]`).
  - Thanh **Bulk Action** (khi chọn nhiều item) luôn nằm ngay dưới Header (chứa Total) và nằm trên thanh Search/Filter.
  - Font size, padding, cấu trúc lưới chia cột trên các Settings Panel phải đồng bộ.
- Đảm bảo layout Responsive và căn lề hài hoà, luôn giữ cùng một "Shape" và "Style Guide" cho các yếu tố giao diện giống nhau trong toàn ứng dụng.

# Standard Tree Skill

Dành cho các đối tượng có quan hệ Phả hệ (Parent - Child) như Category, Department, Folder... (Thường có thuộc tính `parentId`).

## 1. Data Processing & Hierarchy Logic
- **Cấu trúc Dữ liệu**:
  - Item cần có `parentId` (lưu ID của item cha, hoặc `null` nếu là Root).
  - Sử dụng hàm `buildTree(items, parentId = null, depth = 0)` theo phương pháp đệ quy để tính toán `depth` phục vụ hiển thị thụt lùi (Indent).
- **Trạng thái (States) bổ sung**:
  - `expandedIds`: `Set<string>` để theo dõi các node đang được mở rộng (Expand).
  - Quản lý trạng thái con-cha qua API hoặc function khi render, không lưu cứng vào DB (ví dụ chỉ cần lưu `parentId` ở bảng chính).

## 2. Table Tree View Layout
- Nếu hiển thị dạng Table, bổ sung một cột "Toggle" nằm ngay sau cột Checkbox:
  - Hiển thị ChevronRight (nếu collapse) hoặc ChevronDown (nếu expanded) nếu node đó có children.
  - Sử dụng left padding `paddingLeft: ${depth * 24}px` để tạo độ thụt lùi (indentation).
- Ở tiêu đề cột "Toggle", click vào sẽ tự động Expand All / Collapse All.
- Các list dạng Card hay List view cũng cần thiết kế label hoặc tooltip cho biết item đó nằm ở level nào hoặc thuộc path nào (ví dụ: `Home > Tech > Software`).

## 3. Bulk Action (Liên quan Phả hệ)
- Ngoài chức năng Delete, một Tree phải có Action "Update Selected Parent" (đổi cha cho nhiều item cùng lúc).
- Sử dụng Custom Dropdown/Selector thay vì `<Select>` thông thường để hiển thị cây danh mục khi chọn Parent. Dropdown này cũng phải render thụt lùi (indentation) `└` để dễ nhìn.
- Phải có tuỳ chọn "No Parent (Root Level)" để kéo các item ra ngoài cùng bảng tra hierarchy.
- Không cho phép gán parentId của một item cho chính con của nó (Tránh tạo cycle/vòng lặp vô tận).

## 4. Delete Logic
- Cảnh báo: Nếu người dùng xoá một Parent (node Cha), giao diện cần báo động rõ hành vi này "Bạn có chắc muốn xóa Parent này. Sẽ không thể xóa nếu bên trong vẫn còn sub-categories tương ứng". Hoặc cung cấp lệnh xoá có chủ đích (ví dụ xoá hết cha và con nếu rỗng).
- Trong ứng dụng Firebase, khuyến nghị chặn xóa nếu node đó có children hoặc reference đang sử dụng. Thao tác xóa cần `writeBatch` cho an toàn và toàn vẹn dữ liệu.

# SearchableSelect Standard

Với các danh sách filter dài hoặc có phân cấp (Categories, Skills, Clients), bắt buộc sử dụng Component `SearchableSelect` thay thế cho `<Select>` mặc định:
- **Tính năng tìm kiếm**: Hỗ trợ ô input gắn sẵn để gõ text giới hạn lựa chọn.
- **Auto-positioning (Viewport Edge Detection)**: Tự động detect vị trí cạnh phải màn hình để neo menu lại, tránh tình trạng menu dropdown bị tràn (overflow) ra ngoài mép màn hình.
- **Cấu hình kích thước linh hoạt**: Hỗ trợ tùy chọn thuộc tính `className` để set chiều rộng (VD: `className="w-full sm:w-40"`), hoặc `menuWidth`.
- **Hỗ trợ Hierarchy**: Cấu trúc tuỳ chọn `{ id, label, prefix }`, có thể gắn `prefix="\u00A0\u00A0\u00A0\u00A0"` để tạo thụt lùi phân cấp như cây thư mục.
- **Cách sử dụng cơ bản**: 
  `<SearchableSelect options={[{ id: '', label: 'Tất cả', isDefault: true }, ...]} value={state} onChange={setState} className="w-40" />`

# Standard Settings Panel / Modal Form Style

Khi thiết kế các Panel cấu hình (Configuration Pane) nằm ở bên trái hoặc bên trong các Modal dạng Form nhiều trường dữ liệu, vui lòng áp dụng những style sau để tạo trải nghiệm Responsive chuẩn mực và tinh giản hiển thị:

## 1. Phân chia khối (Card-based Layout)
- Bọc từng phần cấu hình liên quan vào một khối Card riêng biệt:
  Ví dụ: Basic Detail, Timing & Grading, Test Config, Options.
- Sử dụng các lớp CSS: `bg-white p-4 rounded-2xl border border-slate-200 shadow-sm space-y-4`. (Tối ưu padding trên màn nhỏ bằng `p-3 sm:p-4`).

## 2. Tiêu đề khối (Group Header)
- Tiêu đề phụ (Sub-header) của từng Card nên được thiết kế theo phong cách chữ hoa, in đậm, nhỏ nhắn, để không lấn át label của Input.
- Sử dụng class: `text-[11px] font-bold text-slate-400 uppercase tracking-wider`.

## 3. Form Label & Input Styling
- **Label**: Font size nhỏ lại để tiết kiệm không gian, thu gọn thành `text-xs sm:text-sm`. Thêm `truncate` nếu label quá dài trên mobile, dùng `title` để hiển thị tooltip.
- **Input text/number**: Giảm padding, thu gọn chiều cao chữ.
  - Sử dụng css: `w-full px-3.5 py-2 border border-slate-200 rounded-xl focus:border-blue-500 outline-none text-[13px] sm:text-sm bg-slate-50 focus:bg-white transition-colors`.
- **Toggle Mode/Status Selectors**:
  - Khi cần bộ chọn Status (Draft / Published) hay Mode (Exam / Practice), không dùng native select, mà dùng khối Button liền kề nằm gọn trong Background xám. Bố cục này sẽ giống một thanh switch.
  - Vùng chứa: `flex bg-slate-100 p-1 rounded-xl`.
  - Nút con: `flex-1 py-1.5 px-2 rounded-lg text-[12px] sm:text-[13px] font-bold transition-all`. Trạng thái Active thì thêm `bg-white shadow-sm text-{color}-700`.

## 4. Checkbox Options Styling
- Tránh việc checkbox và text chiếm diện tích quá lớn. Thu gọn checkbox và label.
- **Vùng chứa Label Checkbox**: `flex items-center gap-2 sm:gap-3 p-1.5 sm:p-2 rounded-lg hover:bg-slate-50 cursor-pointer transition-colors group`. Xoá margin âm hụt (-ml) nếu nó làm đè giao diện.
- **Kích thước Checkbox**: Chuyển về `w-4 h-4 sm:w-4.5 sm:h-4.5`.
- **Font-size mô tả checkbox**: Cỡ chữ thu nhỏ: `text-[13px] sm:text-[14px]`.

## 5. Mobile Layout (Responsive)
- Container tổng nên sử dụng màu nền xám nhẹ để tách biệt khỏi khối chính: `bg-slate-50/50 md:bg-white`.
- Hạn chế để độ dài (height) của các phần tử chiếm quá nhiều vùng hiển thị, giúp người dùng dễ dàng croll trên màn hình điện thoại mà không phải lướt quá nhiều vòng.
