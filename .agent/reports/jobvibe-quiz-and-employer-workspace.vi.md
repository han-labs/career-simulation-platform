# Tinh chỉnh Quiz và Enterprise Workspace

Kiểm tra ngày 2026-12-01 tại `career-simulation-platform`, HEAD `32800b9`
với các thay đổi tích hợp trong working tree. Xem [phạm vi](../plans/jobvibe-quiz-and-employer-workspace.md)
và [API analytics](../../docs/api/enterprise-analytics.md).

- Dùng sentence case ở header và cùng chuẩn chiều rộng, khoảng cách, cỡ
  tiêu đề ở Jobs, Career quizzes và Enterprise. Hướng dẫn Quiz và lịch sử
  dùng dialog, giữ nguyên thao tác tải lại, tiếp tục và xem kết quả.
- Workspace đưa thao tác tạo bản nháp, thống kê và hồ sơ công ty lên đầu.
  Analytics có danh sách vị trí đã công bố, bảng riêng theo từng vị trí,
  bộ lọc ngày/trạng thái, bốn thứ tự sắp xếp và khung chi tiết cuộn riêng.
- Backend xác thực doanh nghiệp và từng quyền chia sẻ. Ứng viên không
  chia sẻ chỉ đóng góp vào số liệu tổng hợp. Tên và CV có điều kiện
  riêng. CV dùng API hồ sơ bài nộp hiện có. Mời nhanh vẫn dùng bước
  xem lại và xác nhận. Không có migration mới hoặc tính điểm mới.

## Kết quả

- Frontend lint và build PASS. Vitest 483/483 PASS với 4 workers, timeout
  môi trường 20 giây. Các lần chạy trước ở ngưỡng 5 giây trễ tại nhóm
  kiểm thử Agent Builder. Không đổi cấu hình repo hoặc assertion để
  kéo dài timeout.
- Nhóm controller và Core PostgreSQL: 47 PASS, 0 fail/skip. Sau bổ sung
  thao tác chia sẻ, 8 kiểm thử backend tập trung PASS. Spotless check,
  kiểm tra Compose và git diff --check PASS.
- JobVibe khởi động tại cổng 8080 từ thư mục chính. Trình duyệt dùng Student
  demo để mở hướng dẫn, đóng bằng Escape (focus quay về thẻ), mở lịch sử,
  và vào Jobs. Enterprise demo hiển thị danh sách vị trí, hai dòng đã chia
  sẻ, drawer và hộp thoại mời nhanh. Tại viewport 390 px, phần drawer cuộn
  riêng và không làm trang tràn ngang. Chưa gửi lời mời trong phiên
  trình duyệt. Tài khoản demo hiện chưa có CV chia sẻ, nên quyền tải CV được
  xác minh qua kiểm thử PostgreSQL/API.

## Lần tinh chỉnh bố cục và mời theo đợt

- Gộp KPI vào một thanh và mở bộ lọc khi cần. Danh sách vị trí tìm theo tên, vai trò và nhóm nghề, lọc trạng thái, sắp xếp và chia trang 10. Bảng ứng viên chia trang 20, có số thứ tự và tìm theo tên được chia sẻ hoặc mã. Các khối bằng chứng và tiến độ theo nhiệm vụ đã được đưa khỏi giao diện analytics.
- Chọn nhiều ứng viên đủ quyền trên trang hoặc xem trước theo bộ lọc ngày, vị trí và trạng thái. Có hai mẫu lời mời sửa được. Kênh gửi hiện hành là hộp thư JobVibe. Email và tự gửi theo kết quả tuyển dụng còn thiếu kênh gửi và trạng thái do HR xác nhận.
- Hướng dẫn nằm ngay trong bốn thẻ Quiz. Bắt đầu hoặc tiếp tục dùng đúng loại và phiên bản. Mỗi thẻ mở lịch sử riêng.

Xác minh 484/484 frontend tests, lint, build và 7/7 tests backend tập trung. Docker Compose, Spotless và health qua cổng 8080 đều đạt. Trình duyệt local ở 1280 và 390 px đã kiểm tra Quiz, tìm việc, tìm ứng viên, xem trước đúng hai người và kênh gửi. Phiên browser dừng trước bước xác nhận gửi. Ở 390 px, bảng cuộn trong vùng riêng và trang không tràn ngang.
