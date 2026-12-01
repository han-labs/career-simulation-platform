# Bốn Career Quiz trên JobVibe local

Từ gốc checkout tích hợp, dùng lệnh duy nhất để khởi động và nạp dữ liệu demo.

```powershell
.\scripts\JobVibe.ps1 Start
```

Docker tự chạy fixture local có kiểm tra danh tính PostgreSQL khi cần.
Fixture tái sử dụng bộ câu hỏi và bản dịch EN/VI hiện có. Các phiên bản đã
công bố và các kết quả lưu trong volume được giữ nguyên.

| Quiz | Số câu | Evaluator |
|---|---:|---|
| RIASEC | 42 | riasec-sum/1 |
| Interests | 12 | profile-sum/1 |
| Abilities | 12 | profile-sum/1 |
| Work Activities | 9 | profile-sum/1 |

Mở [Career Quiz](http://localhost:8080/assessment) bằng tài khoản Student demo
trong [README](../../README.md#jobvibe-demo-accounts-and-career-quizzes).
Kiểm tra đủ bốn thẻ, mở hướng dẫn, bắt đầu một bài, lưu nháp rồi tải trang lại.
Dùng `JobVibe.ps1 Stop` và `Start` nếu cần xác minh dữ liệu còn sau khi tắt máy.

Bộ câu hỏi dùng cho demo khám phá nghề nghiệp. Google OAuth và AI dùng cấu hình
và tiêu chí xác minh riêng. Xem [runbook Docker và dữ liệu](../deployment/local-compose.md).
