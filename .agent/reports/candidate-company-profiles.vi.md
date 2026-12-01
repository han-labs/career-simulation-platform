# Hồ sơ ứng viên và doanh nghiệp

Ngày 29/11/2026. Nhánh `feature/employer-student-profiles`, HEAD gốc `ec5139f`. Thay đổi nằm trong worktree của tính năng và đang chờ Hân nghiệm thu.

## Phạm vi bàn giao

| Luồng | Hành vi |
| --- | --- |
| Hồ sơ ứng viên | `/dashboard` mở hồ sơ gồm Tổng quan, CV, Hoạt động và Trải nghiệm đã lưu. Ứng viên chỉnh thông tin, học vấn, kỹ năng, dự án, ảnh đại diện và ảnh bìa. Tab Hoạt động giữ kết quả và luồng Dashboard hiện có. |
| Link chia sẻ | Mặc định tắt. Link khi bật cho người chưa đăng nhập xem bản chỉ đọc. Có thể tắt hoạt động, loại quiz và từng CV. Bản xem chỉ chứa dữ liệu dành cho chia sẻ. Khi tắt link, link cũ hết hiệu lực. Khi bật lại, hệ thống tạo link khác. |
| Thư viện CV | Thêm tối đa 10 PDF, đổi tên, thay tệp, xóa, đặt mặc định. Từng CV tải lên mặc định riêng tư. Bật lại hiển thị sau khi thay PDF để kiểm tra đúng phiên bản sẽ chia sẻ. |
| CV cho trải nghiệm | Chọn sẵn CV mặc định trước khi tạo enrollment và cho đổi sang CV khác. Enrollment giữ đúng tệp đã chọn, kể cả khi thư viện thay hoặc xóa CV. Nếu chưa có CV, ứng viên vẫn có thể bắt đầu. |
| Quyền doanh nghiệp | Chỉ thành viên hiện hành của doanh nghiệp sở hữu bài nộp cuối và có consent `SUBMISSION_SHARE` còn hiệu lực mới tải được CV đính kèm. Công tắc trên hồ sơ ứng viên quản lý riêng quyền qua link. |
| Hồ sơ doanh nghiệp | Người đại diện đang hoạt động cập nhật giới thiệu, ngành, địa điểm, website, logo và ảnh bìa. Từ chi tiết trải nghiệm, ứng viên mở trang doanh nghiệp được xác minh và xem các trải nghiệm đã công bố đang mở của doanh nghiệp đó. |

Giao diện dùng bố cục hồ sơ có ảnh bìa và nhóm thông tin, với màu, chữ, nút và navigation của CareerSim. Màn hình mới có chuỗi EN/VI qua cơ chế i18n của dự án.

## Mã nguồn và dữ liệu

- React: `frontend/src/features/profiles/`, `App.jsx`, `AppShell.jsx`, `CoreSimulationPage.jsx`, `EnterpriseWorkspace.jsx` và Dashboard hiện có.
- Spring Boot: `CandidateProfileController`, `CompanyProfileController`, `SavedScenarioController`, các projection trong package `profiles`, và hai luồng ghi danh/tải bài nộp được tích hợp vào Core.
- Flyway: `V35__candidate_company_profiles.sql` bổ sung bảng hồ sơ, CV, trải nghiệm đã lưu và khóa tệp trên enrollment. V1–V33 giữ nguyên. V34 thuộc nhánh tuyển dụng và chưa có trong worktree này.
- API và quy tắc dữ liệu tệp có trong [hợp đồng API](../../docs/api/candidate-company-profiles.md). [Ghi nhận AI usage](ai/2026-11-29-candidate-company-profiles.md) tách riêng khỏi kết quả nghiệm thu.

## Kiểm tra

| Hạng mục | Kết quả |
| --- | --- |
| Backend toàn bộ, gồm ArchUnit và Testcontainers | `mvnw.cmd -B spotless:apply verify`: BUILD SUCCESS, 571 pass, 0 fail, 0 error, 6 skip. |
| Frontend lint, full Vitest và Vite production build với Core V2 | `npm.cmd run check` với `VITE_CORE_V2_ENABLED=true`: lint PASS, 44 file và 463 test pass, 0 fail, 0 skip. Production build PASS với cảnh báo chunk trên 500 kB. |
| PostgreSQL cô lập | Migration trên DB mới của nhánh và V28 → V35 qua suite. Kiểm tra thêm với bản V34 từ worktree tuyển dụng: DB mới chạy đủ 35 migration, DB ở V34 chỉ chạy thêm V35, Flyway validate và giữ nguyên checksum lịch sử. |
| Browser ở cổng 18085 | Lưu thông tin ứng viên, tải ảnh hồ sơ, mở link trong phiên đăng xuất, tải hai PDF, bật/tắt một CV và thấy thay đổi trên link, đổi CV mặc định thành CV khác lúc bắt đầu và mở bước đầu tiên. |
| Browser doanh nghiệp | Lưu và tải lại thông tin, upload logo và ảnh bìa. Đi từ trải nghiệm sang hồ sơ Hewlett Packard Enterprise và thấy ba trải nghiệm công bố. Tài khoản thử mới hiển thị trạng thái doanh nghiệp chưa xác minh. |
| Browser responsive, ngôn ngữ và đổi tài khoản | Tab CV ở 375 px, chiều rộng nội dung bằng vùng nhìn thấy. Bản demo cuối hiển thị các tiêu đề tiếng Việt và một vùng main. Sau khi đổi sang tài khoản doanh nghiệp và tải lại, navigation Student và dữ liệu đang làm không còn xuất hiện. |

Các nhóm test đi qua gồm `CorePackageAIntegrationTest`, `AgentExperienceUpgradeTest`, `MigrationInventoryTest`, `LayerDependencyTest`, `profiles.test.jsx`, `coreBrowse.test.jsx`, `landingFlows.test.jsx` và `AppShell.test.jsx`. Sáu skip backend thuộc test cần cấu hình môi trường, kiểm tra provider hoặc test điều kiện có sẵn trong suite.

## Phần chờ

- Tích hợp V34 tuyển dụng trước V35 trên nhánh dùng chung. Kết quả migration hợp nhất hiện dùng bản V34 trong worktree tuyển dụng. Nếu nội dung V34 thay đổi trước khi merge, chạy lại cùng kiểm tra trên đúng commit sẽ triển khai.
- Endpoint tải CV đã chốt có kiểm thử tích hợp. Màn hình HR xem bài nộp chưa có nút tải CV dành riêng cho nhánh này. Việc thực hiện toàn bộ bài trải nghiệm đến lúc nộp và tải CV từ màn hình HR chưa được nghiệm thu bằng browser.
- Tab Hoạt động dùng bằng chứng tham gia, completion và kỹ năng thực hành hiện có. Chưa có hệ thống badge riêng. CV đã tải xuống bên ngoài CareerSim nằm ngoài khả năng thu hồi của hệ thống.
- Bản demo 18085 chạy Core với dữ liệu dựng riêng. Luồng Google OAuth, nhà cung cấp AI và môi trường cloud chưa được kiểm tra trong lượt này. Không commit, push, merge hoặc áp dụng vào bản đang chạy ở 8080.

## Tinh chỉnh giao diện ngày 29/11/2026

- Hồ sơ ứng viên bỏ nhãn lặp dưới ảnh đại diện. Tổng quan nhóm học vấn và dự án theo dòng. Hoạt động có tiến độ nhiệm vụ, số liệu, trạng thái rỗng và kế hoạch có thể mở khi cần. Mỗi hàng CV dùng cùng bộ điều khiển và đánh dấu CV mặc định bằng sao.
- Workspace vào thẳng danh sách kịch bản và quyền hiện tại. Khi mở trình chỉnh sửa, nháp cục bộ và hợp đồng lưu/xem trước/công bố tiếp tục dùng luồng hiện có.
- Hồ sơ doanh nghiệp chia cột giới thiệu và danh sách trải nghiệm với cột thông tin, địa chỉ và bản đồ. Danh sách phía HR lấy theo đại diện đang đăng nhập. Trang công khai còn kiểm tra doanh nghiệp đã xác minh.
- V36 thêm quy mô và dữ liệu thực tế cho HPE cùng Datacom, với nguồn trình bày trong [hợp đồng API](../../docs/api/candidate-company-profiles.md). PostgreSQL cô lập đã kiểm tra cài mới V1–V36 và nâng V35 → V36, gồm V34 từ nhánh tuyển dụng. Hồ sơ đã sửa và checksum migration cũ được giữ.
- Browser trên `127.0.0.1:18085`: đổi CV mặc định, xem tiến độ, mở/đóng editor và giữ bản nháp. HPE hiển thị 3 trải nghiệm cùng bản đồ Google thực tế. Datacom hiển thị 6 trải nghiệm và nội dung tiếng Việt. Workspace và Datacom không cuộn ngang ở viewport 375 px. Hồ sơ HR mở được và hiển thị trạng thái rỗng chính xác cho doanh nghiệp demo chưa có trải nghiệm công bố.
- Frontend lint, build và 465 test pass. Lượt backend toàn bộ có 571 test pass, 6 skip, 0 lỗi test. Gate định dạng báo thay đổi test giữa lượt chạy. Sau khi format, `verify` tập trung chạy 13 test hồ sơ/kiến trúc/Flyway thành công, gồm gate định dạng và package cuối. V36 chỉ chạy trên PostgreSQL cô lập.

## Thu gọn bố cục hồ sơ

- Hồ sơ ứng viên đưa phần Tổng quan lên gần hơn, với ảnh bìa 84–144 px và tên 22–28 px, độ đậm 600. Hồ sơ doanh nghiệp dùng logo cạnh tên, ảnh bìa thấp nếu có và điều hướng đến phần giới thiệu hoặc trải nghiệm.
- Browser xác nhận hai cột công ty ở 820 px, một cột ở 375 px và không cuộn ngang ở cả hai độ rộng. Google Maps hiện trong hồ sơ HPE mà không cần bấm để tải. Hồ sơ chưa công bố giữ thao tác mở bản đồ theo yêu cầu.
- Frontend lint, build và 13 test hồ sơ/i18n đều pass. Không thay đổi backend hay migration.

## Hồ sơ và trang chủ ngày 30/11/2026

- Hồ sơ ứng viên tăng kích thước ảnh bìa và avatar. Avatar mở trình cập nhật ảnh, ảnh bìa có nút bút riêng, cụm thao tác bên phải chỉ hiển thị biểu tượng chỉnh sửa và sao chép liên kết khi có link. Hộp liên hệ hỗ trợ vị trí, link và email riêng, mặc định ẩn email trên bản chia sẻ. Tổng quan hỗ trợ tối đa sáu mục bổ sung. CV mặc định được đổi trong form sửa CV. Tab Đã lưu được rút gọn và chỉ có trong hồ sơ chủ tài khoản.
- Trang doanh nghiệp thay điều hướng theo phần bằng số trải nghiệm công bố thực tế. Trang chủ dùng danh mục công bố để tạo carousel, tìm theo tiêu đề/vị trí/từ khóa, chọn nhóm nghề và lọc nhanh độ khó. Nút cờ chuyển EN/VI trực tiếp. Phần Cách sử dụng giới thiệu nhiệm vụ mô phỏng và nêu phản hồi có AI hỗ trợ là hướng phát triển để HR duyệt.
- V37 bổ sung trường hồ sơ, không đổi checksum cũ. Backend verify tập trung chạy 16 test pass, gồm quyền chia sẻ email/CV, compatibility khi client không gửi trường mới, kiến trúc và Flyway mới/V28 → V37. Bản thử PostgreSQL cô lập ở 18085 nâng V36 → V37 và tiếp tục đọc dữ liệu hiện hữu. Mốc tích hợp chung còn cần kiểm tra cùng V34 tuyển dụng.
- Frontend Core V2 qua lint, 468 test trong 44 file và production build. Vite vẫn báo chunk vượt 500 kB.
- Browser 18085 kiểm tra đăng nhập ứng viên mẫu, mở cả hai hộp cập nhật ảnh, lưu vị trí và email mẫu riêng tư, thêm và lưu mục, tìm tùy chọn CV mặc định trong form sửa, xem Đã lưu và Bỏ lưu, kiểm tra link chia sẻ ẩn email cùng tab Đã lưu. Trang chủ đổi ngôn ngữ, chuyển carousel, lọc và gửi tìm kiếm vào danh mục. Trang HPE hiển thị thứ tự dữ liệu và 3 trải nghiệm cùng khung bản đồ. Hồ sơ ứng viên, doanh nghiệp và trang chủ không cuộn ngang tại viewport 390 × 844. Cả hai nút cập nhật đã tải và hiển thị ảnh PNG thử nghiệm, sau đó hồ sơ mẫu được trả về ảnh mặc định.

## Nhận diện JobVibe

- JobVibe dùng wordmark do Hân cung cấp, slogan EN/VI, màu hành động chung và đường dẫn phân cấp có các liên kết cha. Trang khách doanh nghiệp, danh mục công bố và đăng nhập dùng chung nhận diện.
- Nội dung Cách sử dụng tóm tắt vai trò của bài làm trong tuyển dụng. AI hỗ trợ soạn phản hồi là hướng phát triển và HR chịu trách nhiệm duyệt cũng như quyết định tuyển dụng.
- Bản JobVibe ở 18085 và bản thống kê UC-13 ở 18086. Chi tiết kiểm thử có trong [nhật ký hỗ trợ](ai/2026-11-30-jobvibe-presentation.md).
