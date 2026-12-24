// System labels only. Never translate authored names, instructions, conversations or quotations.
export const workspaceMessages = Object.fromEntries(`
Agent is preparing a response ⇢ Trợ lý đang chuẩn bị phản hồi
Thinking... ⇢ Đang suy nghĩ...
Knowledge Bases ⇢ Kho tri thức
Knowledge Base ⇢ Kho tri thức
AI Agents ⇢ Trợ lý AI
Brain ⇢ Cấu hình chính
English (EN) ⇢ Tiếng Anh (EN)
Vietnamese (VI) ⇢ Tiếng Việt (VI)
ACTIVE ⇢ Hoạt động
DRAFT ⇢ Bản nháp
PUBLISHED ⇢ Đã công bố
ARCHIVED ⇢ Đã lưu trữ
HIDDEN ⇢ Đã ẩn
READY ⇢ Sẵn sàng
SUCCEEDED ⇢ Thành công
FAILED ⇢ Thất bại
REFUSED ⇢ Đã từ chối
CANCELLED ⇢ Đã hủy
RUNNING ⇢ Đang chạy
ACCEPTED ⇢ Đã tiếp nhận
NOT_APPLICABLE ⇢ Không áp dụng
UNKNOWN ⇢ Chưa xác định
KB_TEST ⇢ Kiểm thử kho tri thức
ADMIN_PREVIEW ⇢ Xem trước quản trị
STUDENT_CHAT ⇢ Trò chuyện sinh viên
STUDENT ⇢ Sinh viên
ADMIN ⇢ Quản trị viên
ADMINISTRATOR ⇢ Quản trị viên
ENTERPRISE ⇢ Doanh nghiệp
GENERAL_ALLOWED ⇢ Cho phép hỗ trợ tổng quát
KB_ONLY ⇢ Chỉ dựa trên kho tri thức
MODEL_ATTEMPT ⇢ Lần gọi mô hình
ACTUAL_NATIVE_CALL ⇢ Gọi công cụ
OUTPUT_VALIDATION ⇢ Kiểm tra đầu ra
OUTPUT_REPAIR ⇢ Sửa định dạng đầu ra
EVIDENCE_RECONSIDERATION ⇢ Xem xét lại bằng chứng
PRIMARY ⇢ Mô hình chính
CHAT ⇢ Trò chuyện
INSIGHT_REPORT ⇢ Báo cáo tổng hợp
PLAN_SUGGESTION ⇢ Gợi ý kế hoạch nháp
NOT_RECORDED ⇢ Chưa ghi nhận
ESTIMATED ⇢ Ước tính
Sign in is required. ⇢ Vui lòng đăng nhập.
The supplied value is invalid. ⇢ Giá trị được cung cấp không hợp lệ.
If-Match revision is required. ⇢ Cần gửi phiên bản đối chiếu If-Match.
Final submissions cannot be changed. ⇢ Không thể thay đổi bài đã nộp chính thức.
The request conflicts with the current state. ⇢ Yêu cầu xung đột với trạng thái hiện tại.
Please try again later. ⇢ Vui lòng thử lại sau.
The service is temporarily unavailable. ⇢ Dịch vụ tạm thời không khả dụng.
The request is invalid. ⇢ Yêu cầu không hợp lệ.
You are not allowed to perform this action. ⇢ Bạn không có quyền thực hiện thao tác này.
The requested resource was not found. ⇢ Không tìm thấy tài nguyên được yêu cầu.
One or more fields are invalid. ⇢ Một hoặc nhiều trường không hợp lệ.
The request could not be completed. Please try again later. ⇢ Chưa thể hoàn tất yêu cầu. Vui lòng thử lại sau.
Career Simulations ⇢ Trải nghiệm nghề
Career Quizzes ⇢ Trắc nghiệm
For Enterprise ⇢ Doanh nghiệp
How It Works ⇢ Cách sử dụng
Sign In / Sign Up ⇢ Đăng nhập / Đăng ký
AI-Assisted Research ⇢ Nghiên cứu với sự hỗ trợ của AI
AI Collaboration ⇢ Cộng tác với AI
AI-Guided Problem Solving ⇢ Giải quyết vấn đề với AI
Analytical Skills ⇢ Kỹ năng phân tích
Analytical Thinking ⇢ Tư duy phân tích
API Development ⇢ Phát triển API
Attention to Detail ⇢ Chú ý đến chi tiết
Basic HTML Troubleshooting ⇢ Khắc phục lỗi HTML cơ bản
Business Communication ⇢ Giao tiếp trong công việc
Command Line ⇢ Dòng lệnh
Communication ⇢ Giao tiếp
Critical Thinking ⇢ Tư duy phản biện
Data Visualization ⇢ Trực quan hóa dữ liệu
Development Tools ⇢ Công cụ phát triển
Documentation ⇢ Tài liệu
Effective Communication ⇢ Giao tiếp hiệu quả
Information Security ⇢ An toàn thông tin
Information Synthesis ⇢ Tổng hợp thông tin
Infrastructure Management ⇢ Quản lý hạ tầng
Initiative and Self-Led Learning ⇢ Chủ động và tự học
IT Service Management ⇢ Quản lý dịch vụ CNTT
Java Programming ⇢ Lập trình Java
Open Source Intelligence ⇢ Thu thập thông tin từ nguồn mở
Options Analysis ⇢ Phân tích các phương án
Presentation Design ⇢ Thiết kế bài trình bày
Presentation Skills ⇢ Kỹ năng thuyết trình
Problem Solving ⇢ Giải quyết vấn đề
Process Improvement ⇢ Cải tiến quy trình
Prompt Engineering ⇢ Kỹ thuật viết yêu cầu cho AI
Proposal Development ⇢ Xây dựng đề xuất
Report Writing ⇢ Viết báo cáo
Requirements Analysis ⇢ Phân tích yêu cầu
Research ⇢ Nghiên cứu
REST API Development ⇢ Phát triển REST API
Risk Assessment ⇢ Đánh giá rủi ro
Risk Management ⇢ Quản lý rủi ro
Root Cause Analysis ⇢ Phân tích nguyên nhân gốc rễ
Sales Management ⇢ Quản lý kinh doanh
Sales Process ⇢ Quy trình kinh doanh
Security Analysis ⇢ Phân tích an ninh
Service Delivery ⇢ Cung cấp dịch vụ
Software Evaluation ⇢ Đánh giá phần mềm
Stakeholder Communication ⇢ Giao tiếp với các bên liên quan
Technical Communication ⇢ Giao tiếp kỹ thuật
Test Frameworks ⇢ Công cụ kiểm thử
Time Management ⇢ Quản lý thời gian
Unit Testing ⇢ Kiểm thử đơn vị
Version Control ⇢ Quản lý phiên bản
Visual Storytelling ⇢ Kể chuyện bằng hình ảnh
Written Communication ⇢ Giao tiếp bằng văn bản
Submit a zip file containing your Java code here ⇢ Nộp tệp ZIP chứa mã Java tại đây
Submit your Excel worksheet here ⇢ Nộp bảng tính Excel tại đây
Submit your PowerPoint presentation here ⇢ Nộp bài trình bày PowerPoint tại đây
Submit your proposal here ⇢ Nộp bản đề xuất tại đây
Submit your Solution Options Spreadsheet here ⇢ Nộp bảng phân tích phương án giải pháp tại đây
Task response ⇢ Bài làm
Type your answer below ⇢ Nhập câu trả lời bên dưới
Upload a Python file containing the unit tests here ⇢ Tải lên tệp Python chứa các kiểm thử đơn vị tại đây
Upload a zip file containing your Java code here ⇢ Tải lên tệp ZIP chứa mã Java tại đây
Upload your completed Risk Assessment template here ⇢ Tải lên biểu mẫu đánh giá rủi ro đã hoàn thành tại đây
Upload your Findings and Recommendations Document here ⇢ Tải lên tài liệu kết quả và khuyến nghị tại đây
Upload your process flow chart here ⇢ Tải lên sơ đồ quy trình tại đây
Upload your repository link here ⇢ Nhập link kho mã tại đây
Upload your task status email here ⇢ Tải lên email cập nhật tình trạng công việc tại đây
Upload your ZIP folder of the code base here ⇢ Tải lên tệp ZIP chứa mã nguồn tại đây
Q 1/11: Datacom solution areas include: ⇢ Câu 1/11: Các lĩnh vực giải pháp của Datacom gồm:
Learn about Java Spring Boot ⇢ Tìm hiểu Java Spring Boot
HPE Greenlake Video ⇢ Video giới thiệu HPE GreenLake
HPE GreenLake Website ⇢ Trang web HPE GreenLake
How to Create a REST API using Java Spring Boot ⇢ Cách tạo REST API bằng Java Spring Boot
Gradle Install ⇢ Cài đặt Gradle
Building a RESTful Web Service ⇢ Xây dựng dịch vụ web RESTful
GitHub for gs-rest-service ⇢ Kho mã GitHub gs-rest-service
Creating a RESTful HTTP Server in Spring Boot (Java) - With Full Examples ⇢ Tạo máy chủ HTTP RESTful bằng Spring Boot (Java), kèm ví dụ
Unit Testing in Spring Boot Project Using Mockito and JUnit ⇢ Kiểm thử đơn vị cho Spring Boot bằng Mockito và JUnit
Guide to Unit Testing Spring Boot REST APIs ⇢ Hướng dẫn kiểm thử đơn vị cho REST API Spring Boot
The basic principles of customer service excellence ⇢ Các nguyên tắc chăm sóc khách hàng hiệu quả
Incident Report Template ⇢ Biểu mẫu báo cáo sự cố
Step-by-step guidance to create a GitHub account ⇢ Hướng dẫn tạo tài khoản GitHub
Tutorial: Get started with Visual Studio Code ⇢ Hướng dẫn bắt đầu với Visual Studio Code
Step-by-step guidance to create an Azure free account ⇢ Hướng dẫn tạo tài khoản Azure miễn phí
Site to create an Azure free account ⇢ Trang tạo tài khoản Azure miễn phí
Git Configuration Instructions ⇢ Hướng dẫn cấu hình Git
Step-by-step guidance to create a new repository ⇢ Hướng dẫn tạo kho mã mới
Terminal user guide (MacOS) ⇢ Hướng dẫn sử dụng terminal trên macOS
Terminal user guide (Windows) ⇢ Hướng dẫn sử dụng terminal trên Windows
Install Git (MacOS) ⇢ Cài đặt Git trên macOS
Install Git (Windows) ⇢ Cài đặt Git trên Windows
Step-by-step guidance to create a repository ⇢ Hướng dẫn sao chép kho mã về máy
Step-by-step guidance to create a variable in GitHub ⇢ Hướng dẫn tạo biến trên GitHub
Step-by-step guidance to create a GitHub Action Workflow ⇢ Hướng dẫn tạo quy trình GitHub Actions
Customer Questions Worksheet ⇢ Bảng câu hỏi dành cho khách hàng
Customer Questions with Answers ⇢ Câu hỏi và phản hồi của khách hàng
Solutions Options Spreadsheet ⇢ Bảng phân tích các phương án giải pháp
PowerPoint Template with Instructions ⇢ Mẫu PowerPoint kèm hướng dẫn
HPE Nimble Storage dHCI QuickSpecs ⇢ Thông số kỹ thuật HPE Nimble Storage dHCI
HPE - Hyperconverged Infrastructure ⇢ HPE - Hạ tầng siêu hội tụ
HPE Presentation Template ⇢ Mẫu bài trình bày HPE
Welcome to HPE Sales Professional Document ⇢ Tài liệu nhập môn kinh doanh HPE
HPE Website ⇢ Trang web HPE
How to Give a Killer Presentation ⇢ Cách thuyết trình thuyết phục
HPE Customer Research Template ⇢ Biểu mẫu nghiên cứu khách hàng HPE
Customers ⇢ Khách hàng
Error Log ⇢ Nhật ký lỗi
Process Data ⇢ Xử lý dữ liệu
Transactions ⇢ Giao dịch
Task 2 Instructions ⇢ Hướng dẫn nhiệm vụ 2
Task 3 Instruction ⇢ Hướng dẫn nhiệm vụ 3
Threat and Vulnerability Identification Template ⇢ Biểu mẫu nhận diện mối đe dọa và lỗ hổng
Customer Feedback ⇢ Phản hồi khách hàng
Link to Sandbox Environment ⇢ Mở môi trường thực hành
What are browser developer tools? ⇢ Công cụ dành cho nhà phát triển trên trình duyệt là gì?
Learn React ⇢ Học React
JavaScript Tutorial ⇢ Hướng dẫn JavaScript
Where X=javascript ⇢ Tìm hiểu JavaScript qua ví dụ
JobVibe for Enterprise ⇢ JobVibe cho Doanh nghiệp
Practical recruitment platform ⇢ Nền tảng tuyển dụng thực tế
Job Experience ⇢ Bài trải nghiệm
Job experience ⇢ Bài trải nghiệm
Job experiences ⇢ Bài trải nghiệm
Work Sample ⇢ Bài làm thực tế
Work sample ⇢ Bài làm thực tế
Apply now ⇢ Ứng tuyển ngay
Create job from JD ⇢ Tạo tin từ JD
Enterprise navigation ⇢ Điều hướng doanh nghiệp
Recruitment management ⇢ Quản lý tuyển dụng
Experience library ⇢ Thư viện bài trải nghiệm
Candidates & evaluation ⇢ Ứng viên & Đánh giá
From your existing JD, create a short job experience to evaluate candidates on real tasks. ⇢ Từ JD sẵn có, tạo bài trải nghiệm ngắn giúp đánh giá thực chất năng lực ứng viên.
View guide ⇢ Xem hướng dẫn
Close enterprise navigation ⇢ Đóng điều hướng doanh nghiệp
Negotiable ⇢ Thỏa thuận
From ⇢ Từ
Up to ⇢ Tối đa
Onsite ⇢ Tại văn phòng
Hybrid ⇢ Kết hợp (Hybrid)
Remote ⇢ Từ xa (Remote)
Could not load recruitment hub. ⇢ Không thể tải trang quản lý tuyển dụng.
Could not update job availability. ⇢ Không thể cập nhật trạng thái tin tuyển dụng.
Could not create a new version. ⇢ Không thể tạo phiên bản mới.
Job posts paired with practical job experiences ⇢ Tin tuyển dụng kèm bài trải nghiệm công việc thực tế
Your enterprise account is pending publishing approval. You can save drafts, but publishing requires administrator approval. ⇢ Tài khoản doanh nghiệp đang chờ phê duyệt đăng tin. Bạn có thể lưu bản nháp nhưng cần quản trị viên duyệt để công bố.
Unable to load recruitment management ⇢ Không thể tải quản lý tuyển dụng
Recruitment summary ⇢ Tổng quan tuyển dụng
Total job posts ⇢ Tổng tin tuyển dụng
Open ⇢ Đang mở
Drafts ⇢ Bản nháp
Filter job posts by status ⇢ Lọc tin tuyển dụng theo trạng thái
All ⇢ Tất cả
Closed ⇢ Đã đóng
Search position, skill, or job experience... ⇢ Tìm vị trí, kỹ năng hoặc bài trải nghiệm...
Status filter ⇢ Bộ lọc trạng thái
All statuses ⇢ Tất cả trạng thái
Loading job posts… ⇢ Đang tải danh sách tin tuyển dụng…
No job posts yet ⇢ Chưa có tin tuyển dụng nào
No matching job posts ⇢ Không có tin tuyển dụng phù hợp
Create your first job post from a JD and pair it with a practical job experience. ⇢ Tạo tin tuyển dụng đầu tiên từ JD và gắn kèm bài trải nghiệm thực tế.
Try adjusting your search query or status filter. ⇢ Hãy thử thay đổi từ khóa tìm kiếm hoặc bộ lọc trạng thái.
Position ⇢ Vị trí tuyển dụng
Status ⇢ Trạng thái
Applicants ⇢ Ứng viên
Deadline ⇢ Hạn nộp
Actions ⇢ Thao tác
min ⇢ phút
Continue editing ⇢ Tiếp tục sửa
Manage ⇢ Quản lý
More actions for ⇢ Thao tác khác cho
View public post ⇢ Xem tin công khai
Close job ⇢ Đóng tin
Reopen job ⇢ Mở lại tin
Create new version ⇢ Tạo phiên bản mới
Pagination ⇢ Phân trang
Could not load job wizard. ⇢ Không thể tải trình tạo tin tuyển dụng.
Draft saved. ⇢ Đã lưu bản nháp.
Could not save draft. ⇢ Không thể lưu bản nháp.
Could not publish job post. ⇢ Không thể công bố tin tuyển dụng.
Edit job post & experience ⇢ Chỉnh sửa tin & bài trải nghiệm
Wizard steps ⇢ Các bước tạo tin
1. Job details (JD) ⇢ 1. Thông tin công việc (JD)
2. Choose or create experience ⇢ 2. Chọn bài trải nghiệm
3. Preview & publish ⇢ 3. Xem trước & Đăng tin
Loading job wizard... ⇢ Đang tải trình tạo tin...
Could not extract text from this JD file. ⇢ Không thể trích xuất văn bản từ tệp JD này.
Enter the recruitment details and job description. You can upload a PDF, DOCX, or TXT file to prefill. ⇢ Nhập thông tin tuyển dụng và mô tả công việc. Bạn có thể tải tệp PDF, DOCX hoặc TXT để điền nhanh.
Position title ⇢ Chức danh tuyển dụng
e.g. Backend Java Engineer ⇢ VD: Backend Java Engineer
Experience level ⇢ Cấp bậc kinh nghiệm
Work mode ⇢ Hình thức làm việc
Location ⇢ Địa điểm làm việc
e.g. Ho Chi Minh City ⇢ VD: TP. Hồ Chí Minh
Application deadline ⇢ Hạn nộp hồ sơ
Salary range ⇢ Mức lương
Minimum salary ⇢ Lương tối thiểu
Min ⇢ Tối thiểu
Maximum salary ⇢ Lương tối đa
Max ⇢ Tối đa
Salary currency ⇢ Đơn vị tiền tệ
Experience mode ⇢ Chế độ làm bài
Open-book allows external references. Closed-book records tab switches and fullscreen exits. ⇢ Mở (Open-book) cho phép tham khảo tài liệu ngoài. Đóng (Closed-book) ghi nhận khi chuyển tab hoặc thoát toàn màn hình.
Upload JD file (PDF, DOCX, TXT) ⇢ Tải lên tệp JD (PDF, DOCX, TXT)
Extracts plain text directly without OCR to populate the JD field below. ⇢ Trích xuất văn bản trực tiếp (không OCR) để điền vào ô JD bên dưới.
Loaded ⇢ Đã tải
Choose JD file ⇢ Chọn tệp JD
Job description (JD) ⇢ Nội dung mô tả công việc (JD)
Paste or upload the job description responsibilities, required skills, and context... ⇢ Dán hoặc tải lên mô tả trách nhiệm công việc, kỹ năng yêu cầu và bối cảnh...
Optional sample context or data ⇢ Bối cảnh hoặc dữ liệu mẫu tùy chọn
Optional: describe realistic scenarios or sample datasets to include in the job experience... ⇢ Tùy chọn: mô tả tình huống thực tế hoặc dữ liệu mẫu muốn đưa vào bài trải nghiệm...
Do not include confidential company data, personal information, or production credentials. ⇢ Không nhập dữ liệu mật, thông tin cá nhân hoặc thông tin xác thực hệ thống thật.
Advanced URL slug ⇢ Tùy chọn đường dẫn nâng cao
Public job URL slug ⇢ Đường dẫn tin tuyển dụng (slug)
Continue to experience ⇢ Tiếp tục chọn bài trải nghiệm
AI generator is currently unavailable; a structured template was loaded for you to customize. ⇢ Trình tạo AI tạm thời chưa khả dụng; hệ thống đã tải mẫu cấu trúc sẵn để bạn tùy chỉnh.
Draft generated with Gemini. Review and customize tasks and rubric below before publishing. ⇢ Đã tạo bản nháp bằng Gemini. Hãy kiểm tra và tùy chỉnh nhiệm vụ, Rubric bên dưới trước khi đăng.
Could not generate draft. You can edit manually below. ⇢ Không thể tạo bản nháp tự động. Bạn có thể chỉnh sửa thủ công bên dưới.
Edit JD ⇢ Chỉnh sửa JD
Which job experience would you like to use for this role? ⇢ Bạn muốn dùng bài trải nghiệm nào cho vị trí này?
Experience source ⇢ Nguồn bài trải nghiệm
Use existing experience ⇢ Dùng bài trải nghiệm đã có
Reuse an approved experience and rubric without calling AI again. ⇢ Tái sử dụng đề và Rubric đã duyệt. Không gọi AI lại.
Create new with Gemini ⇢ Tạo bài trải nghiệm mới bằng Gemini
Generate draft tasks, sample context, and a 100% rubric from your JD. ⇢ AI tự động gợi ý đề bài, dữ liệu mẫu và Rubric 100% từ JD.
Choose from experience library ⇢ Chọn từ thư viện bài trải nghiệm
Search by title, role, or track... ⇢ Tìm theo tên bài, vị trí hoặc lĩnh vực...
No existing experiences found. Switch to "Create new with Gemini" or edit manually. ⇢ Chưa có bài trải nghiệm nào. Hãy chuyển sang "Tạo bài trải nghiệm mới bằng Gemini" hoặc viết thủ công.
JD match ⇢ Khớp JD
Evaluation rubric ⇢ Rubric đánh giá
This experience has been used in previous campaigns. Consider light edits to avoid duplicate prompts. ⇢ Bài này đã dùng trong đợt tuyển trước. Cân nhắc chỉnh sửa nhẹ nếu muốn tránh trùng đề.
Use this experience & customize ⇢ Dùng bài này & Tùy chỉnh
Select an experience to preview its summary and rubric. ⇢ Chọn một bài trải nghiệm để xem tóm tắt và Rubric.
Introductory ⇢ Cơ bản (Introductory)
Intermediate ⇢ Trung cấp (Intermediate)
Advanced ⇢ Nâng cao (Advanced)
Number of tasks ⇢ Số lượng nhiệm vụ
Generating with Gemini... ⇢ Đang tạo bằng Gemini...
Generate draft with Gemini ⇢ Tạo bản nháp bằng Gemini
Write manually instead ⇢ Tự soạn thủ công
Candidate-facing content ⇢ Nội dung ứng viên nhìn thấy
Switch source ⇢ Đổi nguồn bài
Experience title ⇢ Tên bài trải nghiệm
Short summary ⇢ Tóm tắt ngắn
Workplace introduction ⇢ Giới thiệu bối cảnh làm việc
Remove ⇢ Xóa
Task title ⇢ Tiêu đề nhiệm vụ
Workplace context ⇢ Bối cảnh công việc
Instructions & sample data ⇢ Hướng dẫn & dữ liệu mẫu
Deliverable name ⇢ Tên sản phẩm nộp
Submission format ⇢ Định dạng nộp bài
Quick screening quiz ⇢ Câu hỏi sàng lọc nhanh (Quick Quiz)
Not graded — helps HR know availability and schedule interviews. ⇢ Không tính điểm — giúp HR biết thời gian nhận việc và lịch phỏng vấn.
Add question ⇢ Thêm câu hỏi
Screening question ⇢ Câu hỏi sàng lọc
Remove question ⇢ Xóa câu hỏi
HR internal rubric ⇢ Rubric đánh giá (Nội bộ HR)
Total ⇢ Tổng
Rubric criteria weights must total 100% before continuing. ⇢ Tổng trọng số các tiêu chí Rubric phải bằng 100% trước khi tiếp tục.
Criterion name ⇢ Tên tiêu chí
Weight % ⇢ Trọng số %
Remove criterion ⇢ Xóa tiêu chí
Criterion description ⇢ Mô tả tiêu chí đánh giá
What HR should look for in the work sample... ⇢ Điều HR cần quan sát trong bài làm thực tế...
Add criterion ⇢ Thêm tiêu chí
JD mapping ⇢ Bảng ánh xạ JD
AI assumptions ⇢ Giả định kỹ thuật từ AI
Preview as candidate ⇢ Xem trước như ứng viên
Continue to publish ⇢ Tiếp tục xem trước & đăng tin
Candidate preview ⇢ Xem trước giao diện ứng viên
Close preview ⇢ Đóng xem trước
Job post published! ⇢ Đã đăng tin tuyển dụng!
Candidates can now view the job post, apply with their CV, and complete the practical job experience. ⇢ Ứng viên hiện có thể xem tin tuyển dụng, nộp CV và thực hiện bài trải nghiệm thực tế.
Link copied ⇢ Đã sao chép liên kết
Copy job link ⇢ Sao chép liên kết tin
Back to recruitment management ⇢ Về trang quản lý tuyển dụng
Review the public job post and confirm publication rights before making it visible to candidates. ⇢ Kiểm tra nội dung tin tuyển dụng công khai và xác nhận quyền công bố trước khi mở cho ứng viên.
Paired job experience ⇢ Bài trải nghiệm đi kèm
practical task(s) ⇢ nhiệm vụ thực tế
I have reviewed the JD, experience content, assumptions, and publication rights. ⇢ Tôi đã rà soát JD, nội dung bài trải nghiệm, các giả định và quyền công bố.
Approve & publish job ⇢ Duyệt & Đăng tin tuyển dụng
Back ⇢ Quay lại
Position title is required. ⇢ Vui lòng nhập chức danh tuyển dụng.
Job description (JD) is required. ⇢ Vui lòng nhập nội dung mô tả công việc (JD).
URL slug must contain only lowercase letters, numbers, and hyphens. ⇢ Đường dẫn slug chỉ được chứa chữ thường, số và dấu gạch ngang.
Salary values must be zero or positive. ⇢ Mức lương không được âm.
Minimum salary cannot exceed maximum salary. ⇢ Lương tối thiểu không được lớn hơn lương tối đa.
Experience title is required. ⇢ Vui lòng nhập tên bài trải nghiệm.
Every rubric criterion requires a name. ⇢ Mỗi tiêu chí Rubric cần có tên.
At least one practical task is required. ⇢ Cần có ít nhất một nhiệm vụ thực tế.
Each task requires a title, workplace context, and instructions. ⇢ Mỗi nhiệm vụ cần có đủ tiêu đề, bối cảnh công việc và hướng dẫn.
IT Jobs ⇢ Việc làm công nghệ thông tin
Apply with a short practical job experience to understand the role and show your skills beyond a CV. ⇢ Ứng tuyển kèm bài trải nghiệm thực tế ngắn để hiểu rõ công việc và thể hiện năng lực vượt ngoài CV.
Search jobs ⇢ Tìm việc làm
Search by job title, company, or skill ⇢ Tìm theo vị trí, công ty hoặc kỹ năng
All work modes ⇢ Tất cả hình thức
Sort by ⇢ Sắp xếp theo
Default order ⇢ Thứ tự mặc định
Newest ⇢ Mới nhất
Closing soon ⇢ Sắp hết hạn
Job catalogue pages ⇢ Các trang danh mục việc làm
Loading job experiences ⇢ Đang tải bài trải nghiệm
Job experiences are unavailable ⇢ Không tải được danh sách việc làm
The job catalogue could not be loaded. Please try again. ⇢ Không thể tải danh mục việc làm. Vui lòng thử lại.
No jobs match your search. Try changing the filters. ⇢ Không có việc làm phù hợp với tìm kiếm. Hãy thử thay đổi bộ lọc.
No jobs are currently available. Please check back later. ⇢ Hiện chưa có việc làm nào. Vui lòng quay lại sau.
No job experiences yet ⇢ Chưa có bài trải nghiệm
Quick Quiz ⇢ Câu hỏi nhanh
Back to jobs ⇢ Về danh sách việc làm
View submitted application ⇢ Xem hồ sơ đã nộp
Continue job experience ⇢ Tiếp tục bài trải nghiệm
Saved job ⇢ Đã lưu việc làm
Save job ⇢ Lưu việc làm
Job details tabs ⇢ Thẻ chi tiết việc làm
Job experience info ⇢ Thông tin bài trải nghiệm
How applying with JobVibe works ⇢ Quy trình ứng tuyển cùng JobVibe
Choose CV & basic info ⇢ Chọn CV & thông tin cơ bản
Complete a short job experience ⇢ Làm bài trải nghiệm ngắn
Send full package to HR ⇢ Gửi trọn bộ hồ sơ tới HR
Estimated duration ⇢ Thời lượng ước tính
Structure ⇢ Cấu trúc
What you will explore ⇢ Bạn sẽ khám phá gì
Skills you will practice ⇢ Kỹ năng bạn sẽ thực hành
Practical role skills aligned with the JD. ⇢ Kỹ năng thực tế gắn liền với mô tả công việc.
Application details ⇢ Thông tin ứng tuyển
Ready for the job experience ⇢ Sẵn sàng cho bài trải nghiệm
Choose your CV ⇢ Chọn CV của bạn
No CV in your profile yet. Upload a PDF CV to attach. ⇢ Bạn chưa có CV trong hồ sơ. Hãy tải lên tệp PDF CV để đính kèm.
Uploading CV... ⇢ Đang tải CV lên...
Upload new PDF CV ⇢ Tải lên CV PDF mới
Could not upload CV. ⇢ Không thể tải CV lên.
Full name ⇢ Họ và tên
Phone or portfolio link (optional) ⇢ Số điện thoại hoặc liên kết portfolio (tùy chọn)
Short note to HR (optional) ⇢ Lời nhắn ngắn gửi HR (tùy chọn)
Your selected CV and job experience submission will be shared with this company for this recruitment post. ⇢ CV đã chọn và bài trải nghiệm của bạn sẽ được chia sẻ với doanh nghiệp cho tin tuyển dụng này.
Submit profile & continue ⇢ Nộp hồ sơ & tiếp tục
Save for later ⇢ Lưu lại để làm sau
Start job experience ⇢ Bắt đầu bài trải nghiệm
Loading job experience... ⇢ Đang tải bài trải nghiệm...
This job experience is unavailable. ⇢ Bài trải nghiệm này hiện không khả dụng.
Job experience details could not be loaded. Please try again. ⇢ Không thể tải thông tin bài trải nghiệm. Vui lòng thử lại.
You do not have permission to view these job experience results. ⇢ Bạn không có quyền xem kết quả bài trải nghiệm này.
Return to my job experience history ⇢ Về lịch sử bài trải nghiệm của tôi
Exit ⇢ Thoát
You have unsaved local changes. Exit anyway? ⇢ Bạn có thay đổi chưa lưu trên máy chủ. Bạn vẫn muốn thoát?
Saved ⇢ Đã lưu
Local draft ⇢ Bản nháp trên máy
Job experience tasks ⇢ Các bước bài trải nghiệm
Quick quiz for HR ⇢ Câu hỏi nhanh cho HR
A few quick questions to help HR know your availability and preferences before scheduling an interview (not graded). ⇢ Một vài câu hỏi ngắn giúp HR biết lịch rảnh và mong muốn của bạn trước khi xếp lịch phỏng vấn (không tính điểm).
Your responses ⇢ Câu trả lời của bạn
Complete & send to recruiter ⇢ Hoàn tất & gửi tới nhà tuyển dụng
Finish the job experience to view your completion record. ⇢ Hoàn tất bài trải nghiệm để xem xác nhận đã nộp.
View completion record ⇢ Xem xác nhận tham gia
Browse more jobs ⇢ Xem thêm việc làm khác
Loading completion status… ⇢ Đang tải trạng thái hoàn tất…
Completion details could not be loaded. Please try again. ⇢ Không thể tải thông tin hoàn tất. Vui lòng thử lại.
You do not have permission to view this completion record. ⇢ Bạn không có quyền xem hồ sơ hoàn tất này.
Completed! Your application and job experience have been submitted ⇢ Hoàn tất! Hồ sơ và bài trải nghiệm của bạn đã được gửi
HR will review your CV alongside your work sample and get back to you soon. ⇢ Bộ phận tuyển dụng sẽ xem xét CV cùng bài làm thực tế của bạn và phản hồi sớm.
Skills you practiced & demonstrated ⇢ Kỹ năng bạn đã thực hành & thể hiện
Submitted ⇢ Đã nộp
Submission summary ⇢ Tóm tắt hồ sơ đã gửi
Submitted at ⇢ Thời gian gửi
View participation record ⇢ Xem giấy xác nhận tham gia
Track application status ⇢ Theo dõi trạng thái hồ sơ
Could not load evaluation. ⇢ Không thể tải đánh giá ứng viên.
Could not draft feedback. ⇢ Không thể soạn nháp phản hồi.
Feedback saved and queued for candidate. ⇢ Đã lưu và xếp hàng gửi phản hồi tới ứng viên.
Feedback draft saved. ⇢ Đã lưu bản nháp phản hồi.
Could not save feedback. ⇢ Không thể lưu phản hồi.
View original CV (PDF) ⇢ Xem CV gốc (PDF)
HR decision ⇢ Quyết định của HR
Reviewing ⇢ Đang xem xét
Invite to interview ⇢ Mời phỏng vấn
Not suitable ⇢ Chưa phù hợp
AI analysis is for reference only based on submission evidence. HR reviews the original work and makes the interview decision. ⇢ Phân tích AI chỉ mang tính tham khảo dựa trên bằng chứng bài làm. HR xem bài gốc và tự quyết định mời phỏng vấn.
Candidate work sample (Original) ⇢ Bài làm gốc của ứng viên (Work Sample)
Completed tasks ⇢ Nhiệm vụ đã hoàn thành
Review the candidate submission directly alongside the original CV before checking AI reference notes. ⇢ Hãy xem trực tiếp bài làm và CV gốc của ứng viên trước khi tham khảo nhận xét từ AI.
Quick screening quiz ⇢ Câu hỏi sàng lọc nhanh
Availability, interview schedule preferences, and candidate questions for HR. ⇢ Thời gian nhận việc, lịch rảnh phỏng vấn và câu hỏi gửi HR.
Loading AI reference analysis… ⇢ Đang tải phân tích tham khảo từ AI…
CV–JD Match (Reference) ⇢ Đối chiếu CV–JD (Tham khảo)
Matched on CV ⇢ Điểm khớp trên CV
Verify in work sample / interview ⇢ Cần kiểm chứng qua bài làm / phỏng vấn
Objective summary & Rubric suggestions (AI) ⇢ Tóm tắt trung thực & Gợi ý Rubric (AI)
Suggested interview probes ⇢ Gợi ý câu hỏi phỏng vấn
Candidate feedback (Optional) ⇢ Phản hồi ứng viên (Tùy chọn)
Send feedback email with learning suggestions ⇢ Gửi email phản hồi kèm gợi ý rèn luyện
Draft feedback with AI ⇢ AI soạn nháp phản hồi
Feedback draft ⇢ Bản nháp phản hồi
Write or generate a constructive feedback draft for HR review... ⇢ Nhập hoặc tạo bản nháp phản hồi để HR duyệt trước khi gửi...
Save & send feedback ⇢ Lưu & gửi phản hồi
Could not load experience library. ⇢ Không thể tải thư viện bài trải nghiệm.
Manage reusable practical job experiences and rubrics across recruitment campaigns. ⇢ Quản lý và tái sử dụng bài trải nghiệm thực tế cùng Rubric qua nhiều đợt tuyển dụng.
Create with Gemini ⇢ Tạo mới bằng Gemini
Total experiences ⇢ Tổng số bài trải nghiệm
Approved ⇢ Đã duyệt
Filter experiences ⇢ Lọc bài trải nghiệm
No experiences found ⇢ Không tìm thấy bài trải nghiệm nào
Role & track ⇢ Vai trò & lĩnh vực
Use for new job ⇢ Dùng cho tin mới
Editing an approved experience creates a new draft version. Submissions from previous recruitment campaigns remain unchanged. ⇢ Chỉnh sửa bài trải nghiệm đã duyệt sẽ tạo một phiên bản nháp mới. Bài nộp của ứng viên ở các đợt tuyển trước được giữ nguyên.
Could not load experience details. ⇢ Không thể tải chi tiết bài trải nghiệm.
Experience not found ⇢ Không tìm thấy bài trải nghiệm
Back to experience library ⇢ Về thư viện bài trải nghiệm
Create edited version ⇢ Tạo phiên bản chỉnh sửa
Use for new campaign ⇢ Dùng cho đợt tuyển mới
Experience sections ⇢ Các mục bài trải nghiệm
Tasks & Rubric ⇢ Nhiệm vụ & Rubric
Version history ⇢ Lịch sử phiên bản
Used campaigns ⇢ Đợt tuyển đã dùng
Select version ⇢ Chọn phiên bản
View candidates & evaluation ⇢ Xem ứng viên & đánh giá
2. Job experience & Rubric ⇢ 2. Bài trải nghiệm & Rubric
3. Quick screening quiz ⇢ 3. Câu hỏi sàng lọc nhanh
4. Preview & publish ⇢ 4. Xem trước & đăng tin
Preview & publish ⇢ Xem trước & đăng tin
Include a Job Experience with this job? ⇢ Kèm Bài trải nghiệm công việc cho tin này?
Yes — attach a practical Job Experience ⇢ Có — đính kèm Bài trải nghiệm thực tế
No — standard CV-only application ⇢ Không — chỉ nhận CV trực tiếp
Choose Yes to add practical tasks, rubric, and screening quiz, or No to publish a direct CV application. ⇢ Chọn Có để thêm nhiệm vụ thực tế, rubric và câu hỏi sàng lọc, hoặc Không để đăng tin nhận CV trực tiếp.
Continue to screening quiz ⇢ Tiếp tục đến câu hỏi sàng lọc
CV Application · Direct HR review ⇢ Nộp CV trực tiếp · HR xét duyệt
Optional short questions candidates answer before starting the Job Experience. ⇢ Câu hỏi ngắn tùy chọn để ứng viên trả lời trước khi bắt đầu Bài trải nghiệm.
No screening questions added yet. You can add questions or continue to Preview & publish. ⇢ Chưa có câu hỏi sàng lọc nào. Bạn có thể thêm câu hỏi hoặc tiếp tục sang Xem trước & đăng tin.
e.g. How many years of experience do you have with SQL? ⇢ VD: Bạn có bao nhiêu năm kinh nghiệm với SQL?
Answer type ⇢ Loại câu trả lời
Single choice ⇢ Chọn một đáp án
Short text ⇢ Văn bản ngắn
Choices ⇢ Các lựa chọn
Add option ⇢ Thêm lựa chọn
Option ⇢ Lựa chọn
Remove option ⇢ Xóa lựa chọn
Continue to preview ⇢ Tiếp tục xem trước
Submit application ⇢ Nộp hồ sơ ứng tuyển
Completed! Your CV application has been submitted ⇢ Hoàn tất! CV ứng tuyển của bạn đã được gửi đi
HR will review your CV and get back to you soon. ⇢ HR sẽ xem xét CV của bạn và phản hồi sớm.
Job & Experience ⇢ Vị trí & Trải nghiệm
CV-only ⇢ Chỉ nhận CV
candidates ⇢ ứng viên
Candidates ⇢ Ứng viên
Edit / New version ⇢ Sửa / Phiên bản mới
View applicants ⇢ Xem ứng viên
minutes ⇢ phút
Required & practiced skills ⇢ Kỹ năng yêu cầu & thực hành
Job experience task outline ⇢ Tổng quan nhiệm vụ trải nghiệm
View task details ⇢ Xem chi tiết nhiệm vụ
Included tasks ⇢ Các nhiệm vụ trong trải nghiệm
Position and company information ⇢ Thông tin vị trí và công ty
Recruitment information ⇢ Thông tin vị trí tuyển dụng
Position ⇢ Vị trí tuyển dụng
Compensation ⇢ Mức lương / Đãi ngộ
Work location ⇢ Địa điểm làm việc
Application flow ⇢ Quy trình ứng tuyển
CV application only ⇢ Chỉ nộp CV trực tiếp
CV + Job Experience ⇢ Nộp CV + Làm bài trải nghiệm
About ⇢ Giới thiệu
Employer ⇢ Doanh nghiệp tuyển dụng
Verified employer recruiting via JobVibe. ⇢ Doanh nghiệp đã xác thực đang tuyển dụng qua JobVibe.
Headquarters ⇢ Trụ sở chính
Draft generated with Gemini, including task context, step-by-step instructions, and focused reference links. Review below before publishing. ⇢ Đã tạo bản nháp bằng Gemini kèm ngữ cảnh, hướng dẫn từng bước và nguồn tham khảo trọng tâm. Hãy rà soát trước khi công bố.
Reference sources ⇢ Nguồn tham khảo
Reference source ⇢ Nguồn tham khảo
Add reference ⇢ Thêm nguồn tham khảo
Reference title ⇢ Tiêu đề nguồn tham khảo
Reference URL ⇢ Liên kết nguồn tham khảo
Remove reference ⇢ Xóa nguồn tham khảo
Open reference link ⇢ Mở liên kết nguồn tham khảo
Focused official documentation or trusted guides directly relevant to this task. Candidates can open these links as reference sources. ⇢ Tài liệu chính thống hoặc hướng dẫn trọng tâm liên quan trực tiếp đến nhiệm vụ này. Ứng viên có thể mở xem làm nguồn tham khảo.
No reference sources attached yet. ⇢ Chưa đính kèm nguồn tham khảo nào.
Reference title (e.g. Spring REST Guide) ⇢ Tiêu đề tài liệu (VD: Hướng dẫn Spring REST)
Describe the team role, business situation, system issue, and constraints candidates need to know... ⇢ Mô tả vai trò trong nhóm, bối cảnh dự án/nghiệp vụ, vấn đề phát sinh và các ràng buộc ứng viên cần nắm...
Include objective, realistic sample data (payload/log/SQL), numbered steps, and deliverable expectations... ⇢ Ghi rõ mục tiêu, dữ liệu mẫu thực tế (payload/log/SQL), từng bước thực hiện và kết quả cần nộp...
Each reference source requires a title and a valid HTTPS URL. ⇢ Mỗi nguồn tham khảo cần có tiêu đề và đường dẫn HTTPS hợp lệ.
Quick screening quiz for HR ⇢ Câu hỏi sàng lọc nhanh cho HR
Tech stack & skills ⇢ Công nghệ & kỹ năng
Confirm, add, or remove tech stack tools and role skills shown as bubbles on the public job post. ⇢ Xác nhận, thêm hoặc xóa bớt công nghệ và kỹ năng để hiển thị nổi bật trên tin tuyển dụng.
Suggest from JD ⇢ Gợi ý từ JD
Remove skill ⇢ Xóa kỹ năng
No skills confirmed yet. Add skills manually or extract suggestions from your JD. ⇢ Chưa xác nhận kỹ năng nào. Hãy nhập thủ công hoặc bấm gợi ý từ JD.
Add tech stack or skill ⇢ Thêm công nghệ hoặc kỹ năng
Type skills (e.g. Java 21, Spring Boot, Docker) and press Add ⇢ Nhập kỹ năng (VD: Java 21, Spring Boot, Docker) rồi bấm Thêm
Add skill ⇢ Thêm kỹ năng
Confirm tech stack & skills ⇢ Xác nhận công nghệ & kỹ năng
Closed-book mode hides external reference links during candidate attempts. ⇢ Chế độ Closed-book sẽ ẩn các liên kết tham khảo bên ngoài khi ứng viên làm bài.
Switch to Open-book ⇢ Chuyển sang Open-book
Tasks & reference sources ⇢ Nhiệm vụ & nguồn tham khảo
Closed-book mode is active: external HTTPS links will stay hidden when candidates start the attempt. ⇢ Đang bật chế độ Closed-book: các liên kết HTTPS tham khảo sẽ bị ẩn khi ứng viên bắt đầu làm bài.
Verified employer ⇢ Doanh nghiệp đã xác thực
Try preview ⇢ Xem trước bài
Sign in and submit your CV required ⇢ Yêu cầu đăng nhập & nộp CV
You must sign in and select or upload your CV in the Apply flow before starting this job experience. ⇢ Bạn cần đăng nhập và chọn hoặc tải lên CV ở bước ứng tuyển trước khi bắt đầu làm bài trải nghiệm thực tế này.
Position highlights ⇢ Điểm nhấn vị trí
Experience ⇢ Kinh nghiệm
Hiring format ⇢ Hình thức ứng tuyển
Closed-Book policy ⇢ Cấu hình Đề kín
Time limit (min) ⇢ Giới hạn thời gian (phút)
Max interruptions before alert ⇢ Số lần gián đoạn tối đa trước khi cảnh báo
Max attempts ⇢ Số lần làm bài tối đa
Optional answer key: mark a correct option for knowledge checks, or leave blank for HR logistics questions. ⇢ Đáp án đúng (tùy chọn): đánh dấu phương án đúng cho câu hỏi kiến thức, hoặc để trống với câu hỏi thông tin HR.
Mark correct answer (optional) ⇢ Đánh dấu đáp án đúng (tùy chọn)
Answer key ⇢ Đáp án đúng
Correct ⇢ Đúng
Incorrect ⇢ Sai
HR Info ⇢ Thông tin HR
correct ⇢ đúng
High-risk Closed-Book alert ⇢ Cảnh báo Đề kín mức rủi ro cao
Closed-Book integrity notice ⇢ Lưu ý giám sát Đề kín
interruptions exceeded threshold ⇢ lần gián đoạn đã vượt ngưỡng
max ⇢ tối đa
review submission carefully in interview. ⇢ hãy rà soát kỹ bài làm khi phỏng vấn.
focus/screen interruption(s) recorded ⇢ lần rời màn hình/mất focus đã được ghi nhận
Tab/window ⇢ Rời tab/cửa sổ
Fullscreen exit ⇢ Thoát toàn màn hình
Attempt ⇢ Lượt làm bài
Duration ⇢ Thời lượng
min ⇢ phút
`.trim().split('\n').map(line => line.split(' ⇢ ')))
