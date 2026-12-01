# Bản tích hợp JobVibe và thống kê doanh nghiệp

Ngày 30/11/2026. Worktree Profiles, nhánh `feature/employer-student-profiles`, HEAD `af66bf1`. Bản chạy thử `jobvibe-local-uat` phục vụ cổng 18087 với volume PostgreSQL và tệp riêng. Bản 8080 dùng project `careersimfresh` và volume khác. Không kiểm tra hay chuyển dữ liệu cá nhân từ 8080.

- Khôi phục xanh/navy, sửa gạch chân “Cách sử dụng”, cho hai khối khám phá bằng chiều cao và để điều khiển tạm dừng dưới dạng biểu tượng trên ảnh. Trình duyệt xác nhận hai khối bằng 269 px ở desktop và viewport 390 px, tiêu đề có một gạch chân, không cuộn ngang và không có dòng tạm dừng.
- Workspace nối tới Analytics. Tổng số và tiến độ đọc từ API theo doanh nghiệp. Lọc theo chương trình, ngày đăng ký và trạng thái; giữ quy tắc nhóm nhỏ. Từ minh chứng có nút mời từng người, chọn nhiều dòng hoặc xem trước theo bộ lọc. Hiện trạng giao/phản hồi cạnh minh chứng.
- Dùng V34 và luồng mời từ worktree tuyển dụng. Preview và xác nhận khóa người nhận, kiểm tra lại quyền chia sẻ hoàn thành, đồng ý nhận lời mời và phạm vi doanh nghiệp. Student nhận trong tab Hoạt động. Không có bộ gửi email ngoài hoặc chấm theo Rubric trong luồng này.

## Bằng chứng kiểm tra

| Hạng mục | Kết quả |
| --- | --- |
| Frontend lint, Vitest, Vite build | PASS. 482 test trong 46 file, không fail. Build có cảnh báo kích thước chunk. |
| Backend kiểm tra tập trung | 21 PASS, 0 fail/skip. Gồm Analytics, tuyển dụng, migration inventory, nâng cấp và kiến trúc. Build image backend thành công; không chạy toàn bộ suite backend trong lượt này. |
| Flyway và PostgreSQL | PostgreSQL cô lập cài mới chạy 37 migration, trong đó V34 → V35 → V36 → V37 theo thứ tự. Kiểm tra nâng cấp V28 → V37 giữ checksum và dữ liệu lịch sử của fixture. V35 tại workspace có cùng blob với `origin/main@645c3c0`. |
| API tuyển dụng trên gateway 18087 | PASS với fixture giả lập. Đăng nhập HR A/B và Student, từ chối truy cập sai doanh nghiệp, kiểm tra thu hồi consent giữa preview và send, replay, Accept/Decline, phân trang và mời batch 20. |
| Browser Analytics và Career Quiz | PASS. HR lọc trạng thái về rỗng rồi xóa lọc, mở minh chứng và mời một người sau xác nhận. Student thấy thư trong hộp thư, bước tiếp theo còn ẩn. Bootstrap local công bố bốn loại quiz và RIASEC hiện 42 câu. |
| Khởi động lại | `stop` và `up -d --no-build --wait` phục hồi gateway 18087. Browser tải lại đúng lựa chọn đã lưu trong Quiz nháp và thư vẫn có trong hộp thư. |

Hân nghiệm thu trên 18087. Khi đưa lên bản dùng lâu dài, xác minh lịch sử Flyway và diễn tập nâng cấp trên bản sao **cả database lẫn volume tệp**. Môi trường 8080 tiếp tục phục vụ dữ liệu đang có.

## AI assistance

Codex dùng hướng dẫn UI/UX, shell, Docker/Testcontainers và browser. Hân cung cấp yêu cầu màu xanh và hướng dẫn sửa trang chủ. AI hỗ trợ nối route, điều khiển UI và bằng chứng với API hiện có, kiểm tra quyền giao thư và tiêu chí giữ dữ liệu. Giữ điều khiển tạm dừng bằng biểu tượng để hỗ trợ người dùng bàn phím. Không tự chấm nghiệm thu thay Hân.
