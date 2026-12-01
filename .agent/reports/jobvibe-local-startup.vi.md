# Chuẩn hóa môi trường local JobVibe

## Phạm vi

Kiểm tra ngày 2026-12-01 trên worktree tích hợp, nhánh
`feature/employer-student-profiles`, HEAD
`af66bf1b628b5306fdcec70ffe512783c02474fd`, với các sửa đổi tích hợp trong
working tree. `origin/main` tại thời điểm kiểm tra là
`645c3c02700df4ff7dfcac6334fb24a04165e6be`. Đội cần đưa các thay đổi tích hợp
và cấu hình local vào cùng phiên bản trước khi hướng dẫn clone nhánh đó.

`scripts/JobVibe.ps1` cung cấp Start, Status, Stop trên Compose có sẵn trong
repo. Start build source của chính checkout, đợi health check và chỉ chuẩn
bị dữ liệu demo còn thiếu. Dữ liệu nền và tệp được lưu trong hai volume cố
định của project `careersimfresh`. Không cần Compose sinh trong
`backend/target`. Xem [README](../../README.md) và
[runbook local](../../docs/deployment/local-compose.md).

## Kết quả kiểm tra

| Kiểm tra | Kết quả quan sát |
| --- | --- |
| PowerShell 5.1 và cấu hình Compose | PASS. Kiểm tra khởi tạo môi trường tạo riêng hai giá trị ngẫu nhiên, giữ cấu hình đã có và từ chối JWT key không hợp lệ. Compose config hợp lệ. |
| LocalQuizBootstrapGuardTest | 3 PASS, 0 lỗi, 0 skip. |
| Build Docker | Build backend, frontend và image bootstrap thành công. |
| Cài mới trên PostgreSQL riêng | V1–V37 thành công. Hai nhóm bootstrap chạy thành công, có bốn Quiz và hai tài khoản demo. |
| Nâng cấp bản sao dữ liệu 8080 | Khôi phục bản sao database và tệp trước khi nâng cấp. Flyway xác thực V34 và áp dụng V35–V37. Có 5 kết quả Quiz và 22 lời mời trước và sau. Quiz bootstrap skip có chủ đích vì đã có đủ bốn Quiz. Demo bootstrap PASS. |
| Gateway 8080 sau chuyển đổi | Health HTTP 200 và HTML JobVibe. Đăng nhập HR/Student, mở hồ sơ và bốn Quiz, đọc Analytics với 6 lượt tham gia, 4 lượt đã bắt đầu, 2 lượt hoàn thành và 2 mục bằng chứng được phép. Database 8080 vẫn có 5 kết quả Quiz và 22 lời mời, dùng lại volume database và tệp trước đó. |
| Gửi lời mời và khởi động lại | HR gửi lời mời tổng hợp trên stack thử. Student nhận trong JobVibe. Sau Stop/Start, database thử còn đúng một lời mời. Các stack thử đã được dừng và giữ volume. |

V34 giữ checksum `747206288`. V35, V36 và V37 lần lượt có checksum
`1362669060`, `843977577` và `-398727998`. Đợt chuẩn hóa startup không sửa
SQL migration. Bản sao database và tệp tạo trước khi chuyển 8080 được giữ
ngoài Git. Preview 18087 đã dừng và có archive riêng. Không trộn các hàng từ
hai database đã được khởi tạo độc lập.

Smoke test đi qua gateway và API thật. Đợt này chưa chạy lại toàn bộ suite,
browser UAT, Google OAuth, live AI hoặc gửi email thật. Các đăng nhập cũ
trong README vẫn được ghi lại như tài khoản thuộc bộ demo cũ. Database mới
tạo cặp HR/Student tổng hợp, không mang theo hồ sơ, file, kết quả Quiz, KB
hoặc lịch sử của máy người khác.

## Chuyển điểm chạy về thư mục chính

Điểm chạy đã chuyển từ worktree Profiles về `career-simulation-platform`.
Đã tích hợp mã và cấu hình vào working tree tại HEAD `32800b9`. Kiểm tra
hash xác nhận 31 file có thay đổi từ trước và `.env` của thư mục chính
được giữ nguyên. Worktree phụ dùng tên dự án Compose riêng trong `.env`
local. Tập lệnh từ chối điều khiển bộ container chung từ checkout khác.

`docker compose ls` xác nhận cả bốn container của `careersimfresh` dùng
Compose trong thư mục chính. PowerShell 5.1 chạy Stop rồi Start thành công.
Gateway trả HTTP 200, Flyway vẫn ở V37, còn 5 kết quả Quiz và 22 lời mời.
Trình duyệt mở `http://localhost:8080/` hiển thị JobVibe, tiêu đề
“Thử việc thật, bắt đúng chất” và ô tìm kiếm theo nhóm nghề. Các thay đổi
tích hợp vẫn ở working tree local.
