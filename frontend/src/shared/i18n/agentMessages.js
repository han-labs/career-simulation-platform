// Presentation only: original documents, quoted evidence and model replies remain unchanged.
export const agentMessages = Object.fromEntries(`
Knowledge base test types ⇢ Hình thức kiểm thử kho kiến thức
Single test ⇢ Test từng câu
Batch test ⇢ Test hàng loạt
Compare retrieval across a set of questions against this knowledge base. ⇢ Đối chiếu kết quả truy xuất của nhiều câu hỏi trong kho kiến thức này.
Test questions ⇢ Câu hỏi kiểm thử
Paste one question per line. Blank lines are ignored. Maximum 20 questions. ⇢ Dán mỗi câu hỏi trên một dòng. Dòng trống được bỏ qua. Tối đa 20 câu hỏi.
Enter at most 20 questions. ⇢ Chỉ nhập tối đa 20 câu hỏi.
Each question must fit within 2,000 characters. ⇢ Mỗi câu hỏi được dài tối đa 2.000 ký tự.
Expected sources (optional) ⇢ Nguồn kỳ vọng (không bắt buộc)
Choose a published source version for any question you want to check automatically. ⇢ Chọn phiên bản nguồn đã công bố cho câu hỏi bạn muốn đối chiếu tự động.
No expected source ⇢ Chưa chọn nguồn kỳ vọng
Expected source ⇢ Nguồn kỳ vọng
Run batch ⇢ Chạy hàng loạt
Stop batch ⇢ Dừng batch
Cases run one at a time. Retrieval may use the configured embedding provider. ⇢ Hệ thống chạy lần lượt từng câu. Truy xuất có thể sử dụng dịch vụ embedding đã cấu hình.
Refresh results to check any accepted run before starting another batch. ⇢ Làm mới kết quả để kiểm tra lượt đã được tiếp nhận trước khi chạy batch khác.
Batch stopped. An accepted execution may still finish. ⇢ Đã dừng gửi câu hỏi mới. Lượt đã được tiếp nhận có thể tiếp tục chạy.
The server did not confirm this execution. ⇢ Máy chủ chưa xác nhận lượt chạy này.
Saved execution is unavailable. ⇢ Không thể truy cập lượt chạy đã lưu.
This run is taking longer than expected. Refresh results to check it. ⇢ Lượt chạy đang mất nhiều thời gian. Hãy làm mới kết quả để kiểm tra.
Batch results ⇢ Kết quả batch
Batch case details ⇢ Chi tiết lượt kiểm thử
Filter batch results ⇢ Lọc kết quả batch
All cases ⇢ Tất cả câu hỏi
Refresh results ⇢ Làm mới kết quả
Processed or skipped ⇢ Đã xử lý hoặc bỏ qua
Source matches ⇢ Khớp nguồn
To review ⇢ Cần xem lại
A source match measures retrieval only. Review the passages and answer for relevance and accuracy. ⇢ Khớp nguồn là kết quả của bước truy xuất. Hãy kiểm tra đoạn trích và câu trả lời để đánh giá độ liên quan và độ chính xác.
Scrollable batch results ⇢ Bảng kết quả batch có thể cuộn
No cases match this filter. ⇢ Không có câu hỏi nào khớp bộ lọc.
Expected source found ⇢ Tìm thấy nguồn kỳ vọng
Expected source missing ⇢ Thiếu nguồn kỳ vọng
No evidence ⇢ Không có bằng chứng
Needs review ⇢ Cần xem lại
Execution error ⇢ Lỗi thực thi
Assessment unavailable ⇢ Chưa thể đối chiếu
No expected source was selected. ⇢ Câu hỏi chưa có nguồn kỳ vọng.
The selected source version is in the retrieved passages. ⇢ Phiên bản nguồn đã chọn có trong các đoạn truy xuất.
The selected source version is outside the retrieved passages. ⇢ Phiên bản nguồn đã chọn không có trong các đoạn truy xuất.
Request rejected ⇢ Yêu cầu bị từ chối
Submission unconfirmed ⇢ Chưa xác nhận gửi
Check execution ⇢ Kiểm tra lượt chạy
Skipped ⇢ Đã bỏ qua
Saved ⇢ Đã lưu
Question ⇢ Câu hỏi
Execution ⇢ Thực thi
Retrieval assessment ⇢ Đối chiếu nguồn
Retrieved passages ⇢ Đoạn truy xuất
Top K ⇢ Số đoạn tối đa
Latency ⇢ Độ trễ
Diagnostic ⇢ Chẩn đoán
View case ⇢ Xem lượt
View details ⇢ Xem chi tiết
This chat uses a different saved version. Start a new chat to test the selected configuration and limits. ⇢ Cuộc trò chuyện này dùng phiên bản đã lưu khác. Hãy tạo cuộc trò chuyện mới để thử cấu hình và giới hạn đang chọn.
This run reached its execution limit. Check the saved configuration or ask a more focused question. Start a new preview after saving any changes. ⇢ Lượt chạy đã chạm giới hạn thực thi. Hãy kiểm tra cấu hình đã lưu hoặc hỏi cụ thể hơn. Bắt đầu lượt xem trước mới sau khi lưu thay đổi.
This request reached the Agent execution limit. Try a more focused question; your conversation is still saved. ⇢ Yêu cầu đã chạm giới hạn thực thi của Agent. Bạn có thể hỏi cụ thể hơn; cuộc trò chuyện vẫn được lưu.
Model rounds limit one request, not the number of chat messages. One round is reserved for the final answer. Save changes and start a new preview to use the revised limits; existing chats keep their saved version. ⇢ Số vòng gọi model giới hạn từng yêu cầu, không giới hạn số tin nhắn trong cuộc trò chuyện. Một vòng được dành để kết luận. Hãy lưu thay đổi và mở lượt xem trước mới để dùng giới hạn mới; các cuộc trò chuyện cũ giữ phiên bản đã lưu.
Sending... ⇢ Đang gửi...
Close preview ⇢ Đóng xem trước
Preview conversation history ⇢ Lịch sử hội thoại xem trước
Continue in the Career Agent popup. Closing it does not stop a response. ⇢ Tiếp tục trong cửa sổ Agent nghề nghiệp. Đóng cửa sổ không dừng phản hồi.
Explore my results ⇢ Khám phá kết quả
Find a simulation ⇢ Tìm bài trải nghiệm
My progress ⇢ Tiến độ của tôi
Compare careers ⇢ So sánh nghề nghiệp
Draft plan ⇢ Kế hoạch nháp
Saved reports ⇢ Báo cáo đã lưu
Reload reports ⇢ Tải lại báo cáo
Loading reports... ⇢ Đang tải báo cáo...
No saved reports yet. Request an insight report from the conversation. ⇢ Chưa có báo cáo đã lưu. Hãy yêu cầu báo cáo trong cuộc trò chuyện.
The report is not available. Please try again. ⇢ Báo cáo hiện chưa khả dụng. Vui lòng thử lại.
No report was saved for this request. Open saved reports or edit your request to try again. ⇢ Yêu cầu này chưa tạo được báo cáo đã lưu. Hãy mở báo cáo đã lưu hoặc sửa yêu cầu để thử lại.
Show next messages ⇢ Xem tin nhắn tiếp theo
Career Agent conversation ⇢ Hội thoại Agent nghề nghiệp
Close ⇢ Đóng
History ⇢ Lịch sử
New Chat ⇢ Chat mới
New conversation ⇢ Cuộc trò chuyện mới
Expand ⇢ Mở rộng
Restore ⇢ Thu gọn
Conversation history ⇢ Lịch sử hội thoại
Close history ⇢ Đóng lịch sử
Loading conversations... ⇢ Đang tải hội thoại...
No conversations yet. ⇢ Chưa có hội thoại.
Resume ⇢ Tiếp tục
Delete ⇢ Xóa
sources ⇢ nguồn
Requested model ⇢ Mô hình được yêu cầu
Effective model ⇢ Mô hình thực tế
Insight report ⇢ Báo cáo khám phá nghề nghiệp
Open report ⇢ Mở báo cáo
Download report ⇢ Tải báo cáo
Directions and evidence ⇢ Hướng khám phá và minh chứng
Source references ⇢ Tham chiếu nguồn
Jump to latest ⇢ Đến tin nhắn mới nhất
Summarize four types of evidence useful for career exploration. ⇢ Tóm tắt 4 nhóm bằng chứng nên dùng khi chọn hướng nghề nghiệp.
Compare Cybersecurity Analyst and Backend Developer. ⇢ So sánh Cybersecurity Analyst và Backend Developer.
How many items are in the incident summary checklist in the source? ⇢ Trong tài liệu, checklist incident summary có bao nhiêu mục?
What could I try if I am unsure between Data Analyst and QA Automation? ⇢ Nếu tôi chưa chắc giữa Data Analyst và QA Automation thì nên thử gì?
Which direction could I explore first based on my assessment results? ⇢ Dựa trên kết quả assessment của tôi, tôi nên khám phá hướng nào trước?
Which simulation could I try next? ⇢ Có simulation nào phù hợp để tôi thử tiếp không?
How am I progressing in my simulations? ⇢ Tôi đang tiến triển thế nào trong các simulation của mình?
Help me compare two career directions using my evidence. ⇢ Giúp tôi so sánh hai hướng nghề nghiệp dựa trên minh chứng của tôi.
My Agents ⇢ Agent của tôi
Processing... ⇢ Đang xử lý...
Messages ⇢ Tin nhắn
Start a conversation with the published Agent. ⇢ Bắt đầu cuộc trò chuyện với Agent đã được công bố.
Ask about your assessments, published simulations or your progress. ⇢ Hỏi về assessment, simulation đã công bố hoặc tiến độ của bạn.
Publish & Assign ⇢ Công bố & phân công
Publication ⇢ Công bố
Refresh status ⇢ Tải lại trạng thái
Not saved ⇢ Chưa lưu
Published version unavailable ⇢ Không tải được phiên bản đã công bố
Save a configuration before publication. ⇢ Lưu cấu hình trước khi công bố.
Unsaved changes must be saved and previewed before publication. ⇢ Cần lưu và xem trước thay đổi trước khi công bố.
Checking publication readiness... ⇢ Đang kiểm tra điều kiện công bố...
Publication readiness ⇢ Điều kiện công bố
Configuration saved ⇢ Cấu hình đã lưu
No unsaved changes ⇢ Không có thay đổi chưa lưu
Agent is not archived ⇢ Agent chưa bị lưu trữ
Knowledge grants available ⇢ Kho tri thức được cấp quyền khả dụng
Successful Preview of this exact saved configuration ⇢ Xem trước thành công đúng cấu hình đã lưu này
Version eligible for publication ⇢ Phiên bản đủ điều kiện công bố
Satisfied ⇢ Đạt
Blocked ⇢ Bị chặn
Not verified ⇢ Chưa xác minh
Run a successful Admin Preview for this exact version. Failed or unavailable Preview does not qualify. ⇢ Cần xem trước thành công đúng phiên bản này. Lượt xem trước lỗi hoặc không khả dụng không đủ điều kiện.
The backend rechecks publication readiness and revision at confirmation. Publishing does not assign Students. ⇢ Máy chủ kiểm tra lại điều kiện và phiên bản cập nhật khi xác nhận. Công bố không tự phân công sinh viên.
Publish version ⇢ Công bố phiên bản
This saved version is published. ⇢ Phiên bản đã lưu này đã được công bố.
Assignments ⇢ Phân công
Search active Students with a Student profile. AI consent is not an assignment requirement. Access requires an active, published Agent and an explicit assignment. ⇢ Tìm sinh viên đang hoạt động và có hồ sơ sinh viên. Đồng ý AI không phải điều kiện phân công. Truy cập cần Agent đang hoạt động, đã công bố và được phân công rõ ràng.
Publish and activate this Agent before assigning Students. ⇢ Công bố và kích hoạt Agent trước khi phân công sinh viên.
Search Students by name ⇢ Tìm sinh viên theo tên
Search Students ⇢ Tìm sinh viên
Loading eligible Students... ⇢ Đang tải sinh viên đủ điều kiện...
Retry Student search ⇢ Tìm lại sinh viên
No eligible Students match this search. ⇢ Không có sinh viên đủ điều kiện khớp tìm kiếm.
Eligible Student ⇢ Sinh viên đủ điều kiện
Choose a Student ⇢ Chọn sinh viên
Account ID ⇢ Mã tài khoản
Load more Students ⇢ Tải thêm sinh viên
This Student already has an active assignment. ⇢ Sinh viên này đã có phân công đang hoạt động.
Assign selected Student ⇢ Phân công sinh viên đã chọn
Assigned Students ⇢ Sinh viên được phân công
Loading assignments... ⇢ Đang tải phân công...
Retry assignments ⇢ Tải lại phân công
No Student assignments yet. ⇢ Chưa phân công sinh viên.
Assigned at ⇢ Thời điểm phân công
Assignments grant Agent access; they do not pin a separate configuration version. The published Agent version is shown above. ⇢ Phân công cấp quyền truy cập Agent, không ghim riêng một phiên bản cấu hình. Phiên bản Agent đã công bố hiển thị ở trên.
Confirm publication ⇢ Xác nhận công bố
Confirm Student assignment ⇢ Xác nhận phân công sinh viên
Confirm assignment revocation ⇢ Xác nhận thu hồi phân công
Confirm publish ⇢ Xác nhận công bố
Confirm assignment ⇢ Xác nhận phân công
Confirm revoke ⇢ Xác nhận thu hồi
Publish this exact saved version? No Student access is granted automatically. ⇢ Công bố đúng phiên bản đã lưu này? Không tự cấp quyền truy cập cho sinh viên.
Grant this Student access to the published Agent? No Student conversation will be created. ⇢ Cấp cho sinh viên này quyền truy cập Agent đã công bố? Không tạo hội thoại sinh viên.
Revoke this Student’s Agent access? Assignment history will remain available. ⇢ Thu hồi quyền truy cập Agent của sinh viên này? Lịch sử phân công được giữ lại.
Publication state changed. Refresh readiness before publishing. ⇢ Trạng thái công bố đã thay đổi. Tải lại điều kiện trước khi công bố.
Publication saved. No Students were assigned automatically. ⇢ Đã công bố. Không tự động phân công sinh viên.
Assignment is active. No Student conversation was created. ⇢ Phân công đang hoạt động. Không tạo hội thoại sinh viên.
Assignment revoked. History is preserved. ⇢ Đã thu hồi phân công. Lịch sử được giữ lại.
Student Experience Preview ⇢ Xem trước trải nghiệm sinh viên
PRESENTATION ONLY ⇢ CHỈ MINH HỌA GIAO DIỆN
A visual example only. No Student is impersonated and no Student conversation, message or memory is created. ⇢ Chỉ minh họa giao diện. Không đóng vai sinh viên, không tạo hội thoại, tin nhắn hay bộ nhớ sinh viên.
Student access requires publication, an active Agent and an active assignment. This preview grants no access. ⇢ Sinh viên cần Agent đã công bố, đang hoạt động và phân công đang hoạt động để truy cập. Bản xem trước này không cấp quyền truy cập.
Granted knowledge bases ⇢ Kho tri thức được cấp quyền
Enabled capabilities ⇢ Khả năng được bật
No domain tools enabled ⇢ Chưa bật công cụ nghiệp vụ
Example Agent answer ⇢ Câu trả lời minh họa của Agent
Example from a successful Admin Preview of the selected saved version. This is not a personalized Student response. ⇢ Ví dụ từ lượt xem trước thành công của quản trị viên cho phiên bản đã lưu đang chọn. Đây không phải phản hồi cá nhân hóa cho sinh viên.
No successful answer for this exact version is available. Run Admin Preview to see an example here. ⇢ Chưa có câu trả lời thành công cho đúng phiên bản này. Chạy xem trước dành cho quản trị viên để xem ví dụ tại đây.
Enter an Agent name. ⇢ Nhập tên Agent.
Enter an Agent purpose. ⇢ Nhập mục đích của Agent.
PREVIEW · SAVED CONFIGURATION ⇢ XEM TRƯỚC · CẤU HÌNH ĐÃ LƯU
Chat Preview ⇢ Hội thoại xem trước
Saved configuration ⇢ Cấu hình đã lưu
Unsaved changes are not used in Preview. Save the configuration to test the new settings. ⇢ Thay đổi chưa lưu không được dùng khi xem trước. Hãy lưu cấu hình để thử các thiết lập mới.
Agent workspace view ⇢ Chế độ xem Agent
Agent configuration ⇢ Cấu hình Agent
Configuration ⇢ Cấu hình
Knowledge search ⇢ Tìm kiếm tri thức
Assessment evidence ⇢ Minh chứng đánh giá
Simulation catalogue ⇢ Danh mục bài trải nghiệm
My simulation evidence ⇢ Minh chứng bài trải nghiệm của tôi
View run details ⇢ Xem chi tiết lượt chạy
Preview ⇢ Xem trước
Sending Preview... ⇢ Đang gửi yêu cầu xem trước...
Send ⇢ Gửi
Save changes ⇢ Lưu thay đổi
Agent Studio ⇢ Studio Agent
+ Create Agent ⇢ + Tạo Agent
Description / purpose ⇢ Mô tả / mục đích
Admin Preview chat ⇢ Hội thoại xem trước của quản trị viên
Admin Preview ⇢ Xem trước dành cho quản trị viên
Each Preview is an independent run of the selected saved version. No Student session or personal Student evidence is used. ⇢ Mỗi lần xem trước là một lượt chạy độc lập của phiên bản đã lưu đang chọn. Không sử dụng phiên sinh viên hay minh chứng cá nhân của sinh viên.
Save a configuration in Brain before opening a Preview. ⇢ Lưu cấu hình trong tab Bộ não trước khi xem trước.
Preview messages ⇢ Tin nhắn xem trước
Try your saved Agent ⇢ Thử Agent đã lưu
Ask a question to test its instructions, granted knowledge and authorized tools. ⇢ Đặt câu hỏi để thử chỉ dẫn, tri thức và công cụ đã được cấp quyền.
Admin message ⇢ Tin nhắn quản trị viên
You ⇢ Bạn
Agent response ⇢ Phản hồi của Agent
Publication and assignments ⇢ Công bố và phân công
Agent configuration workspace ⇢ Không gian cấu hình Agent
Brain ⇢ Bộ não
Chat ⇢ Hội thoại
Integrations ⇢ Tích hợp
Advanced ⇢ Nâng cao
Agent name and purpose are required. ⇢ Cần nhập tên và mục đích của Agent.
Configure a career exploration Agent, save an immutable version and preview exactly what you saved. ⇢ Cấu hình Agent khám phá nghề nghiệp, lưu phiên bản bất biến rồi xem trước đúng phiên bản đã lưu.
Loading Agent Builder... ⇢ Đang tải trình cấu hình Agent...
No Agents yet. Create one to configure its first version. ⇢ Chưa có Agent. Tạo Agent để cấu hình phiên bản đầu tiên.
Selected saved version ⇢ Phiên bản đã lưu đang chọn
Published version ⇢ Phiên bản đang công bố
None selected ⇢ Chưa chọn
Not published ⇢ Chưa công bố
Unsaved changes — Save a new version before Preview. ⇢ Có thay đổi chưa lưu — hãy lưu phiên bản mới trước khi xem trước.
Reload latest Agent ⇢ Tải lại Agent mới nhất
Discard unsaved changes ⇢ Bỏ thay đổi chưa lưu
Identity ⇢ Thông tin Agent
Agent description / purpose ⇢ Mô tả / mục đích của Agent
No saved version yet. Complete the settings below and Save. ⇢ Chưa có phiên bản đã lưu. Hoàn tất cấu hình bên dưới rồi lưu.
Supported model ⇢ Mô hình được hỗ trợ
Choose a supported model. ⇢ Chọn một mô hình được hỗ trợ.
Models come from server configuration. Availability does not guarantee a successful provider call. ⇢ Danh sách mô hình lấy từ cấu hình máy chủ. Trạng thái khả dụng không bảo đảm lời gọi nhà cung cấp thành công.
This model can be saved, but Preview may fail while the provider is unavailable. ⇢ Có thể lưu mô hình này, nhưng xem trước có thể thất bại khi nhà cung cấp chưa khả dụng.
Instructions ⇢ Chỉ dẫn
Describe career exploration, when to use tools, reply language, evidence handling and safe refusals. Your text is versioned and is never replaced automatically. ⇢ Mô tả cách khám phá nghề nghiệp, khi nào dùng công cụ, ngôn ngữ trả lời, xử lý minh chứng và từ chối an toàn. Chỉ dẫn của bạn được lưu theo phiên bản và không bị tự động thay thế.
Policies ⇢ Chính sách thực thi
Model rounds ⇢ Số vòng mô hình
Maximum tool calls ⇢ Số lượt gọi công cụ tối đa
Execution timeout (seconds) ⇢ Giới hạn thời gian thực thi (giây)
Maximum answer characters ⇢ Số ký tự trả lời tối đa
Grounding policy ⇢ Chính sách minh chứng
Require knowledge base evidence ⇢ Yêu cầu minh chứng từ kho tri thức
Allow general exploration guidance ⇢ Cho phép hướng dẫn khám phá tổng quát
General guidance does not turn missing evidence into a grounded answer. Citations must always match evidence from the current run. ⇢ Hướng dẫn tổng quát không biến câu trả lời thiếu minh chứng thành câu trả lời có căn cứ. Trích dẫn luôn phải khớp minh chứng của lượt chạy hiện tại.
One model round is reserved for the final answer. With rounds set to 1, tools cannot run; increase rounds to allow tool use. ⇢ Một vòng mô hình được dành cho câu trả lời cuối. Khi đặt 1 vòng, công cụ không thể chạy; hãy tăng số vòng để cho phép dùng công cụ.
Selected knowledge bases define this Agent’s knowledge scope. Only authorized, published content can be retrieved; empty evidence is not successful grounding. ⇢ Các kho được chọn xác định phạm vi tri thức của Agent. Chỉ truy xuất nội dung đã công bố và được cấp quyền; không có minh chứng không phải là trả lời có căn cứ thành công.
Unavailable knowledge base ⇢ Kho tri thức không khả dụng
No authorized knowledge bases are available. ⇢ Chưa có kho tri thức được cấp quyền khả dụng.
Domain tool grants ⇢ Quyền sử dụng công cụ nghiệp vụ
Search published passages from explicitly granted knowledge bases. ⇢ Tìm đoạn tài liệu đã công bố trong các kho tri thức được cấp quyền rõ ràng.
Interpret the Student’s own authorized assessment results. Private evidence is unavailable in Admin Preview. ⇢ Diễn giải kết quả đánh giá của chính sinh viên trong phạm vi được cấp quyền. Minh chứng riêng tư không khả dụng khi quản trị viên xem trước.
Explore the public simulation catalogue without changing enrollment or results. ⇢ Khám phá danh mục bài trải nghiệm công khai mà không thay đổi việc tham gia hoặc kết quả.
Read the Student’s own authorized simulation progress and results. Unavailable in Admin Preview. ⇢ Đọc tiến độ và kết quả bài trải nghiệm của chính sinh viên trong phạm vi được cấp quyền. Không khả dụng khi quản trị viên xem trước.
Conversation and bounded context ⇢ Hội thoại và ngữ cảnh có giới hạn
Enable bounded Student context ⇢ Bật ngữ cảnh sinh viên có giới hạn
Uses supported, scoped Student history/context in Student runtime. This is not training, autonomous learning or unlimited permanent memory. Admin Preview has no Student history. ⇢ Sử dụng lịch sử/ngữ cảnh sinh viên trong phạm vi và giới hạn được hỗ trợ ở luồng sinh viên. Đây không phải huấn luyện, tự học hay trí nhớ vĩnh viễn không giới hạn. Xem trước của quản trị viên không có lịch sử sinh viên.
Safety ⇢ An toàn
The backend enforces current identity, permissions, read-only tools, execution limits and citation validation. Safety cannot be disabled here. ⇢ Backend kiểm tra danh tính hiện tại, quyền truy cập, công cụ chỉ đọc, giới hạn thực thi và trích dẫn. Không thể tắt các bảo vệ tại đây.
Authorized Students may interpret their own assessment and simulation evidence. Admin Preview never impersonates a Student or reads personal Student evidence. ⇢ Sinh viên được cấp quyền có thể diễn giải minh chứng đánh giá và bài trải nghiệm của chính mình. Xem trước của quản trị viên không giả danh sinh viên hoặc đọc minh chứng cá nhân.
Save creates a version only. It does not publish, assign Students or call the AI provider. ⇢ Lưu chỉ tạo phiên bản. Không công bố, không gán sinh viên và không gọi nhà cung cấp AI.
Save your revised configuration before running Preview. Any displayed result belongs to the previously saved version. ⇢ Lưu cấu hình đã sửa trước khi xem trước. Kết quả đang hiển thị thuộc phiên bản đã lưu trước đó.
Executed preview question ⇢ Câu hỏi đã dùng để xem trước
Retry preview ⇢ Thử xem trước lại
This execution belongs to another saved configuration. Select its version to inspect it. ⇢ Lượt chạy này thuộc cấu hình đã lưu khác. Chọn phiên bản tương ứng để kiểm tra.
Discard unsaved configuration changes? ⇢ Bỏ các thay đổi cấu hình chưa lưu?
The selected saved configuration is unchanged. Discarding restores saved settings. ⇢ Cấu hình đã lưu đang chọn không bị thay đổi. Bỏ thay đổi sẽ khôi phục các thiết lập đã lưu.
Keep editing ⇢ Tiếp tục chỉnh sửa
Discard and restore ⇢ Bỏ thay đổi và khôi phục
Preview result ⇢ Kết quả xem trước
Actual tool calls ⇢ Số lượt gọi công cụ thực tế
Evidence events ⇢ Sự kiện có minh chứng
Safe run details ⇢ Chi tiết thực thi an toàn
Saved configuration ID ⇢ Mã cấu hình đã lưu
Observable execution metadata only. Private model reasoning and provider protocol are never displayed. ⇢ Chỉ hiển thị metadata thực thi quan sát được. Không hiển thị suy luận riêng của mô hình hoặc giao thức nội bộ nhà cung cấp.
Your preserved local draft has been restored. Save before Preview. ⇢ Bản nháp trên máy đã được khôi phục. Hãy lưu trước khi xem trước.
A new immutable version was saved. Nothing was published or activated; no provider was called. ⇢ Đã lưu phiên bản bất biến mới. Không xuất bản hoặc kích hoạt; không gọi nhà cung cấp.
Latest Agent revision loaded. Your unsaved input is preserved. ⇢ Đã tải revision Agent mới nhất. Nội dung chưa lưu của bạn được giữ nguyên.
This Agent has changed. Reload the latest Agent before saving. Your draft is preserved. ⇢ Agent này đã thay đổi. Tải Agent mới nhất trước khi lưu. Bản nháp của bạn được giữ nguyên.
Complete the required agent settings before saving. ⇢ Hoàn tất các thiết lập Agent bắt buộc trước khi lưu.
Enter instructions between 1 and 12000 characters. ⇢ Nhập chỉ dẫn từ 1 đến 12000 ký tự.
Enter a whole number within the displayed bounds. ⇢ Nhập số nguyên trong giới hạn được hiển thị.
Select only supported domain tools. ⇢ Chỉ chọn công cụ nghiệp vụ được hỗ trợ.
Enabled tools require a positive tool-call budget. ⇢ Công cụ đã bật yêu cầu ngân sách gọi công cụ lớn hơn 0.
Choose a supported grounding policy. ⇢ Chọn chính sách minh chứng được hỗ trợ.
Choose whether bounded Student context is enabled. ⇢ Chọn có bật ngữ cảnh sinh viên có giới hạn hay không.
Choose at most ten distinct authorized active knowledge bases. ⇢ Chọn tối đa mười kho tri thức hoạt động, được cấp quyền và không trùng nhau.
Other ⇢ Khác
Source usage rights ⇢ Quyền sử dụng nguồn
Choose source usage rights ⇢ Chọn quyền sử dụng nguồn
Internal / organization-owned document ⇢ Tài liệu nội bộ / thuộc sở hữu tổ chức
Public or official source ⇢ Nguồn công khai hoặc chính thức
Permission granted ⇢ Đã được cấp phép sử dụng
Source usage rights details ⇢ Chi tiết quyền sử dụng nguồn
Record why this document may be used as AI knowledge. Selecting a category does not grant permission. ⇢ Ghi lại lý do tài liệu được phép dùng làm tri thức AI. Chọn một mục không có nghĩa là được cấp quyền.
Briefly describe the permission or terms that allow this use. ⇢ Mô tả ngắn gọn quyền hoặc điều khoản cho phép sử dụng nguồn.
Topic / domain ⇢ Lĩnh vực / chủ đề
For example: BACKEND or DATA. Enter the topic covered by this document. ⇢ Ví dụ: BACKEND hoặc DATA. Nhập lĩnh vực mà tài liệu đề cập.
Upload one file at a time. Repeat to add more documents to this knowledge base. Review each document before publishing. ⇢ Mỗi lần tải lên một tệp. Bạn có thể lặp lại để thêm tài liệu vào cùng kho tri thức. Rà soát từng tài liệu trước khi công bố.
Inspect document ⇢ Kiểm tra tài liệu
Version history ⇢ Lịch sử phiên bản
Processing history ⇢ Lịch sử xử lý
Document version ⇢ Phiên bản tài liệu
Processing record ⇢ Lượt xử lý
Choose a processing record ⇢ Chọn lượt xử lý
No source version is available yet. ⇢ Chưa có phiên bản nguồn.
No processing record is available. ⇢ Chưa có lượt xử lý.
Indexed document chunks ⇢ Các đoạn tài liệu đã lập chỉ mục
Chunk ⇢ Đoạn
Provenance ⇢ Nguồn gốc
Inspection ID ⇢ Mã bản kiểm tra
Delete document ⇢ Xóa tài liệu
Delete this document? ⇢ Xóa tài liệu này?
Confirm delete document ⇢ Xác nhận xóa tài liệu
Keep document ⇢ Giữ tài liệu
Processing failed ⇢ Xử lý không thành công
Too many requests. Wait before trying again. ⇢ Có quá nhiều yêu cầu. Vui lòng chờ trước khi thử lại.
Processing will stop and published content will no longer be available for retrieval. History and provenance are retained. ⇢ Quá trình xử lý sẽ dừng và tài liệu đã xuất bản sẽ không còn được truy xuất. Lịch sử và nguồn gốc được giữ lại.
Document removed from normal use. Publication history is retained. ⇢ Đã gỡ tài liệu khỏi sử dụng. Lịch sử xuất bản được giữ lại.
Choose one file per upload. ⇢ Mỗi lần chỉ chọn một tệp để tải lên.
Choose a TXT, MD, PDF, DOCX or XLSX file. ⇢ Chọn tệp TXT, MD, PDF, DOCX hoặc XLSX.
Choose a non-empty file up to 8 MiB (8,388,608 bytes). ⇢ Chọn tệp có nội dung, tối đa 8 MiB (8.388.608 byte).
Complete the required document information and source authorization confirmation. ⇢ Điền đầy đủ thông tin tài liệu bắt buộc và xác nhận quyền sử dụng nguồn.
Upload saved. Processing the document... ⇢ Đã lưu tệp tải lên. Đang xử lý tài liệu...
Processing failed. Your uploaded file is saved. Retry processing from the document list. ⇢ Xử lý thất bại. Tệp tải lên đã được lưu. Hãy thử xử lý lại từ danh sách tài liệu.
The processing request could not finish. Your uploaded file is saved. Refresh or retry from the document list. ⇢ Chưa thể hoàn tất yêu cầu xử lý. Tệp tải lên đã được lưu. Hãy tải lại hoặc thử xử lý lại từ danh sách tài liệu.
Document ready. Review it before publishing. ⇢ Tài liệu đã sẵn sàng. Hãy rà soát trước khi xuất bản.
This document is already published. ⇢ Tài liệu này đã được xuất bản.
The document is waiting or processing. Its status will update here. ⇢ Tài liệu đang chờ hoặc đang được xử lý. Trạng thái sẽ được cập nhật tại đây.
Choose the replacement file above. Published content stays in use until you review and publish a new version. ⇢ Chọn tệp thay thế ở phía trên. Nội dung đã xuất bản vẫn được sử dụng cho đến khi bạn rà soát và xuất bản phiên bản mới.
Waiting to process ⇢ Đang chờ xử lý
Processing ⇢ Đang xử lý
Upload a document, then review it before publishing. Existing published content stays available during processing. ⇢ Tải tài liệu lên rồi rà soát trước khi xuất bản. Nội dung đã xuất bản vẫn được giữ trong quá trình xử lý.
Drop a document here ⇢ Kéo và thả tài liệu vào đây
TXT, MD, PDF, DOCX or XLSX. One file per upload, up to 8 MiB (8,388,608 bytes). ⇢ TXT, MD, PDF, DOCX hoặc XLSX. Mỗi lần một tệp, tối đa 8 MiB (8.388.608 byte).
Choose another file ⇢ Chọn tệp khác
Browse files ⇢ Chọn tệp
Processing document... ⇢ Đang xử lý tài liệu...
Uploading document... ⇢ Đang tải tài liệu lên...
Replacing an existing document. Its published version remains available until a new version is explicitly published. ⇢ Đang thay thế tài liệu hiện có. Phiên bản đã xuất bản vẫn được giữ cho đến khi phiên bản mới được xác nhận xuất bản.
bytes ⇢ byte
Clear file selection ⇢ Bỏ chọn tệp
This file is already uploaded. Use the document list to retry processing. ⇢ Tệp này đã được tải lên. Dùng danh sách tài liệu để thử xử lý lại.
Document title ⇢ Tên tài liệu
Career area ⇢ Lĩnh vực nghề nghiệp
For example: BACKEND or DATA. Enter the career area covered by this document. ⇢ Ví dụ: BACKEND hoặc DATA. Nhập lĩnh vực nghề nghiệp của tài liệu.
Usage rights or license ⇢ Quyền sử dụng hoặc giấy phép
State the license or permission that allows this content to be used. No permission is assumed. ⇢ Ghi giấy phép hoặc sự cho phép sử dụng nội dung. Hệ thống không tự giả định quyền sử dụng.
Document language ⇢ Ngôn ngữ tài liệu
Choose the language of the document. It is not detected automatically. ⇢ Chọn ngôn ngữ của tài liệu. Hệ thống không tự nhận diện ngôn ngữ.
Choose a language ⇢ Chọn ngôn ngữ
Additional information (optional) ⇢ Thông tin bổ sung (không bắt buộc)
Upload and process ⇢ Tải lên và xử lý
Document list ⇢ Danh sách tài liệu
Your documents ⇢ Tài liệu của bạn
No documents yet. Upload a file to begin. ⇢ Chưa có tài liệu. Tải một tệp lên để bắt đầu.
Document ⇢ Tài liệu
Published version ⇢ Phiên bản đã xuất bản
Replacement did not complete. The published version is still in use. ⇢ Thay thế chưa hoàn tất. Phiên bản đã xuất bản vẫn đang được sử dụng.
Process document ⇢ Xử lý tài liệu
Retry processing ⇢ Thử xử lý lại
Review and publish ⇢ Rà soát và xuất bản
View document ⇢ Xem tài liệu
Document options ⇢ Tùy chọn tài liệu
Inspect another version ⇢ Kiểm tra phiên bản khác
Choose a version ⇢ Chọn phiên bản
Replace document ⇢ Thay thế tài liệu
Inspect processing details ⇢ Kiểm tra chi tiết xử lý
Publish document ⇢ Xuất bản tài liệu
Administrator ⇢ Quản trị viên
Refused ⇢ Đã từ chối
All knowledge bases ⇢ Tất cả cơ sở tri thức
Your knowledge bases ⇢ Cơ sở tri thức của bạn
Knowledge base ⇢ Cơ sở tri thức
Knowledge workspace ⇢ Không gian tri thức
Admin Studio ⇢ Không gian quản trị
Admin Studio navigation ⇢ Điều hướng quản trị
Knowledge Bases ⇢ Cơ sở tri thức
AI Agents ⇢ Agent AI
AI Usage ⇢ Sử dụng AI
Expand Admin navigation ⇢ Mở rộng điều hướng quản trị
Collapse Admin navigation ⇢ Thu gọn điều hướng quản trị
Open Admin navigation ⇢ Mở điều hướng quản trị
Close Admin navigation ⇢ Đóng điều hướng quản trị
Knowledge base navigation ⇢ Điều hướng cơ sở tri thức
Expand knowledge navigation ⇢ Mở rộng điều hướng tri thức
Collapse knowledge navigation ⇢ Thu gọn điều hướng tri thức
Open knowledge navigation ⇢ Mở điều hướng tri thức
Close knowledge navigation ⇢ Đóng điều hướng tri thức
Knowledge base created. ⇢ Đã tạo cơ sở tri thức.
Knowledge base updated. ⇢ Đã cập nhật cơ sở tri thức.
Choose a clear name for this collection of reviewed sources. ⇢ Đặt tên rõ ràng cho bộ sưu tập nguồn đã rà soát này.
Hiding or archiving this knowledge base can revoke access to its sources. ⇢ Ẩn hoặc lưu trữ cơ sở tri thức có thể thu hồi quyền truy cập các nguồn.
Document workflow ⇢ Quy trình tài liệu
Run ingestion ⇢ Chạy xử lý tài liệu
Inspect and publish ⇢ Kiểm tra và xuất bản
Choose a document to upload ⇢ Chọn tài liệu để tải lên
Supported formats: TXT, MD, PDF, DOCX and XLSX. ⇢ Định dạng hỗ trợ: TXT, MD, PDF, DOCX và XLSX.
Use lowercase letters, numbers and hyphens. Reuse this key when replacing a source. ⇢ Dùng chữ thường, số và dấu gạch ngang. Dùng lại mã này khi thay thế nguồn.
Ask a question about the published sources in this knowledge base. ⇢ Đặt câu hỏi về các nguồn đã xuất bản trong cơ sở tri thức này.
Submitting test... ⇢ Đang gửi yêu cầu kiểm thử...
Actual tool trace and resource usage ⇢ Lịch sử công cụ thực tế và mức sử dụng tài nguyên
Advanced validated policies ⇢ Chính sách nâng cao có kiểm tra hợp lệ
Agent Builder ⇢ Trình cấu hình Agent
Agent identity and availability ⇢ Thông tin và trạng thái Agent
Agent name ⇢ Tên Agent
Agent platform administration ⇢ Quản trị nền tảng Agent
Agent purpose ⇢ Mục đích của Agent
Agent status ⇢ Trạng thái Agent
Agents ⇢ Các Agent
Answer model ⇢ Mô hình trả lời
Archived ⇢ Đã lưu trữ
Assign this Agent ⇢ Gán Agent này
Cancel execution ⇢ Hủy lượt thực thi
Cancel ingestion ⇢ Hủy xử lý tài liệu
Cancellation requested ⇢ Đã yêu cầu hủy
Career track code ⇢ Mã hướng nghề nghiệp
Choose a knowledge base to inspect sources or run an independent test. ⇢ Chọn cơ sở tri thức để kiểm tra nguồn hoặc kiểm thử độc lập.
Choose an Agent to edit saved versions and assignments. ⇢ Chọn Agent để xem phiên bản đã lưu và quản lý việc gán.
Content hash ⇢ Mã băm nội dung
Content language ⇢ Ngôn ngữ nội dung
Create Agent ⇢ Tạo Agent
Create knowledge base ⇢ Tạo cơ sở tri thức
Current source inspection ⇢ Kiểm tra nguồn hiện hành
Draft ⇢ Bản nháp
Enabled read-only tools ⇢ Công cụ chỉ đọc được bật
Estimated generation cost ⇢ Chi phí tạo câu trả lời ước tính
Exact configuration hash ⇢ Mã băm cấu hình chính xác
Execution ID ⇢ Mã lượt thực thi
Explicit knowledge base grants ⇢ Quyền truy cập cơ sở tri thức được cấp rõ ràng
File selection is not stored. Metadata drafts are saved for this account. ⇢ Tệp đã chọn không được lưu trong trình duyệt. Bản nháp thông tin được lưu riêng cho tài khoản này.
Granting a knowledge base does not automatically enable its search tool. ⇢ Cấp quyền cơ sở tri thức không tự động bật công cụ tìm kiếm.
Hidden ⇢ Đã ẩn
I reviewed this content and confirm the rights and approved external processing described above. ⇢ Tôi đã rà soát nội dung, xác nhận quyền sử dụng và chấp thuận xử lý bên ngoài như mô tả ở trên.
Immutable saved configurations ⇢ Các cấu hình đã lưu bất biến
Independent KB Test ⇢ Kiểm thử cơ sở tri thức độc lập
Ingestion jobs ⇢ Các lượt xử lý tài liệu
Inspect current source ⇢ Kiểm tra nguồn hiện hành
Inspect extracted version ⇢ Kiểm tra phiên bản đã trích xuất
Knowledge Base Studio ⇢ Không gian quản lý cơ sở tri thức
Knowledge base name ⇢ Tên cơ sở tri thức
Knowledge base settings ⇢ Cài đặt cơ sở tri thức
Knowledge bases ⇢ Các cơ sở tri thức
Knowledge test question ⇢ Câu hỏi kiểm thử tri thức
Knowledge visibility status ⇢ Trạng thái hiển thị tri thức
Loading Agent... ⇢ Đang tải Agent...
Loading assigned Agents... ⇢ Đang tải các Agent được gán...
Loading knowledge base... ⇢ Đang tải cơ sở tri thức...
Loading saved execution... ⇢ Đang tải lượt thực thi đã lưu...
Manage reviewed platform knowledge. Student private uploads and enterprise knowledge are unavailable here. ⇢ Quản lý tri thức nền tảng đã rà soát. Không hỗ trợ tài liệu riêng của sinh viên hoặc tri thức doanh nghiệp tại đây.
Maximum retrieved passages ⇢ Số đoạn truy xuất tối đa
Measured latency ⇢ Độ trễ đo được
Model ⇢ Mô hình
My assigned Agents ⇢ Các Agent được gán cho tôi
Never put credentials in instructions. Platform security rules remain authoritative. ⇢ Không đưa thông tin xác thực vào chỉ dẫn. Quy tắc bảo mật của nền tảng luôn có hiệu lực cao nhất.
New Agent name ⇢ Tên Agent mới
New knowledge base name ⇢ Tên cơ sở tri thức mới
No active Agent is currently assigned to your account. ⇢ Tài khoản của bạn hiện chưa được gán Agent đang hoạt động.
No authorized passage was retrieved. ⇢ Không truy xuất được đoạn nguồn nào trong phạm vi được phép.
No source has been uploaded to this knowledge base. ⇢ Chưa có nguồn nào được tải lên cơ sở tri thức này.
Not applicable ⇢ Không áp dụng
Not reported ⇢ Chưa được báo cáo
Only explicitly assigned active Students can see this active Agent. ⇢ Chỉ sinh viên đang hoạt động được gán rõ ràng mới nhìn thấy Agent đang hoạt động này.
Only reviewed public or synthetic content is allowed. Ingestion sends source text to the configured embedding provider; answer tests send the query and retrieved passages. ⇢ Chỉ dùng nội dung công khai hoặc tổng hợp đã rà soát. Xử lý tài liệu gửi văn bản nguồn đến nhà cung cấp embedding được cấu hình; kiểm thử trả lời gửi câu hỏi và các đoạn truy xuất.
Output and grounding policy ⇢ Chính sách đầu ra và căn cứ nguồn
Persisted execution result ⇢ Kết quả thực thi đã lưu
Preview memory policy ⇢ Chính sách bộ nhớ khi xem thử
Preview question ⇢ Câu hỏi xem thử
Preview uses public knowledge only and never impersonates a Student. Provider unavailability is reported as a failed execution. ⇢ Xem thử chỉ dùng tri thức công khai, không giả danh sinh viên. Nhà cung cấp không khả dụng sẽ được ghi nhận là lượt thực thi thất bại.
Publication revision ⇢ Số lần cập nhật công bố
Publish inspected source version ⇢ Công bố phiên bản nguồn đã kiểm tra
Publish this tested configuration ⇢ Công bố cấu hình đã kiểm thử này
Recorded ingestion attempts ⇢ Các lần xử lý đã ghi nhận
Reload knowledge base ⇢ Tải lại cơ sở tri thức
Reload saved execution ⇢ Tải lại lượt thực thi đã lưu
Reported input tokens ⇢ Token đầu vào được báo cáo
Reported output tokens ⇢ Token đầu ra được báo cáo
Retire source version ⇢ Ngừng sử dụng phiên bản nguồn
Retrieval score ⇢ Điểm xếp hạng truy xuất
Retrieve passages only; do not generate an answer ⇢ Chỉ truy xuất đoạn nguồn; không tạo câu trả lời
Retrieved source passages ⇢ Các đoạn nguồn đã truy xuất
Reviewer ⇢ Người rà soát
Revision ⇢ Phiên bản chỉnh sửa
Revoke assignment ⇢ Thu hồi việc gán
Run KB Test ⇢ Kiểm thử cơ sở tri thức
Run or retry ingestion ⇢ Xử lý hoặc thử lại tài liệu
Run saved configuration preview ⇢ Xem thử cấu hình đã lưu
Save Agent metadata ⇢ Lưu thông tin Agent
Save an immutable configuration, preview that exact version, then publish and assign explicitly. ⇢ Lưu cấu hình bất biến, xem thử đúng phiên bản đó rồi công bố và gán rõ ràng.
Save knowledge base settings ⇢ Lưu cài đặt cơ sở tri thức
Save new immutable version ⇢ Lưu phiên bản bất biến mới
Saved Agent instructions ⇢ Chỉ dẫn Agent đã lưu
Source HTTPS reference (optional) ⇢ Địa chỉ nguồn HTTPS (tùy chọn)
Source file ⇢ Tệp nguồn
Source license or permission ⇢ Giấy phép hoặc quyền sử dụng nguồn
Source locator and profile ⇢ Vị trí nguồn và hồ sơ xử lý
Source title ⇢ Tiêu đề nguồn
Source version ⇢ Phiên bản nguồn
Source versions ⇢ Các phiên bản nguồn
Stable asset key ⇢ Khóa tài liệu ổn định
Stage source upload ⇢ Tải nguồn vào vùng chuẩn bị
Student account ID ⇢ Mã tài khoản sinh viên
Student assignments ⇢ Danh sách gán cho sinh viên
These Agents are assigned to your account by an Administrator. ⇢ Các Agent này được quản trị viên gán cho tài khoản của bạn.
This test has no Student session. Evidence remains visible if answer generation fails. ⇢ Kiểm thử này không có phiên trò chuyện sinh viên. Các đoạn nguồn vẫn hiển thị nếu tạo câu trả lời thất bại.
Tool execution policy ⇢ Chính sách thực thi công cụ
Unavailable ⇢ Không khả dụng
Unknown or not applicable ⇢ Chưa biết hoặc không áp dụng
Upload a reviewed source ⇢ Tải lên nguồn đã rà soát
Local configuration changes are not previewed or published. ⇢ Thay đổi cấu hình cục bộ chưa được xem thử hoặc công bố.
Preview uses the selected saved configuration only. ⇢ Xem thử chỉ dùng cấu hình đã lưu đang được chọn.
Preview saved version ⇢ Xem thử phiên bản đã lưu
Retrieval diagnostic only ⇢ Chỉ chẩn đoán truy xuất
Validated answer ⇢ Câu trả lời đã kiểm tra hợp lệ
Safe fallback or refusal ⇢ Phản hồi dự phòng hoặc từ chối an toàn
Source staged privately. Run ingestion, inspect it, then publish explicitly. ⇢ Nguồn đã được lưu riêng trong vùng chuẩn bị. Hãy xử lý, kiểm tra rồi chủ động công bố.
Restore preserved local draft ⇢ Khôi phục bản nháp cục bộ đã giữ
There is insufficient authorized knowledge to answer this question. ⇢ Không có đủ tri thức trong phạm vi được phép để trả lời câu hỏi này.
The Agent could not complete this request safely. Core assessments and simulations remain available. ⇢ Agent chưa thể hoàn tất yêu cầu này một cách an toàn. Bạn vẫn có thể sử dụng các bài đánh giá và bài trải nghiệm.
Ranked passages retrieved; no answer model called. ⇢ Đã truy xuất các đoạn nguồn theo xếp hạng; không gọi mô hình tạo câu trả lời.

Student Agent ⇢ Agent dành cho sinh viên
Exploration support does not certify professional competence. Your assessments and simulations remain independent of AI. ⇢ Hỗ trợ khám phá không chứng nhận năng lực chuyên môn. Đánh giá và bài trải nghiệm của bạn hoạt động độc lập với AI.
Conversations ⇢ Các cuộc hội thoại
New conversation title ⇢ Tiêu đề hội thoại mới
Optional context from my conversations ⇢ Ngữ cảnh tùy chọn từ hội thoại của tôi
Requires memory enabled in the assigned configuration. Deleted source conversations invalidate derived context. ⇢ Cấu hình được gán phải bật bộ nhớ. Xóa hội thoại nguồn sẽ vô hiệu hóa ngữ cảnh dẫn xuất.
Start conversation ⇢ Bắt đầu hội thoại
Delete my conversation ⇢ Xóa hội thoại của tôi
Confirm conversation deletion ⇢ Xác nhận xóa hội thoại
Deletion also invalidates dependent summaries and stops pending responses. Preserved local drafts remain private to this account. ⇢ Việc xóa cũng vô hiệu hóa bản tóm tắt phụ thuộc và dừng câu trả lời đang xử lý. Bản nháp cục bộ vẫn thuộc riêng tài khoản này.
Confirm deletion ⇢ Xác nhận xóa
Keep conversation ⇢ Giữ hội thoại
Conversation ⇢ Hội thoại
Pinned configuration version ⇢ Phiên bản cấu hình đã cố định
You ⇢ Bạn
Agent response ⇢ Câu trả lời của Agent
This response is no longer available under the current authorization. ⇢ Câu trả lời này không còn khả dụng với quyền truy cập hiện tại.
Load more messages ⇢ Tải thêm tin nhắn
Reconnect saved execution ⇢ Kết nối lại lượt thực thi đã lưu
Message to Agent ⇢ Tin nhắn gửi Agent
Drafts stay with this account. A repeated request resumes its original execution; edit the message to start another. ⇢ Bản nháp thuộc tài khoản này. Gửi lại cùng yêu cầu sẽ tiếp tục lượt thực thi cũ; sửa tin nhắn để tạo yêu cầu khác.
Send message ⇢ Gửi tin nhắn
Request insight report ⇢ Yêu cầu báo cáo nhận định
Suggest draft plan ⇢ Gợi ý bản nháp kế hoạch
Draft exploration plan ⇢ Bản nháp kế hoạch khám phá
Nothing is saved as a plan until you confirm this exact suggestion. ⇢ Kế hoạch chỉ được lưu sau khi bạn xác nhận đúng gợi ý này.
Confirm and save this plan ⇢ Xác nhận và lưu kế hoạch này
My insight reports ⇢ Báo cáo nhận định của tôi
Load saved reports ⇢ Tải báo cáo đã lưu
Difficulties ⇢ Khó khăn
Limitations ⇢ Giới hạn
Suggested next steps ⇢ Bước tiếp theo được gợi ý
Create an evidence-based insight report for me. ⇢ Tạo báo cáo nhận định dựa trên bằng chứng cho tôi.
Suggest an exploration plan draft for me. ⇢ Gợi ý bản nháp kế hoạch khám phá cho tôi.
Exploration plan confirmed. View it on your dashboard. ⇢ Đã xác nhận kế hoạch khám phá. Xem kế hoạch trên bảng tổng quan của bạn.
AI Usage Dashboard ⇢ Bảng thống kê sử dụng AI
Aggregate usage only. Student transcripts and reports are never included. ⇢ Chỉ hiển thị số liệu tổng hợp. Không bao gồm hội thoại và báo cáo riêng tư của sinh viên.
From date (UTC) ⇢ Từ ngày (UTC)
Through date (UTC) ⇢ Đến hết ngày (UTC)
Execution mode ⇢ Chế độ thực thi
All execution modes ⇢ Mọi chế độ thực thi
Load usage ⇢ Tải số liệu sử dụng
Known estimated subtotals exclude unknown costs. Partial metrics are not complete totals or billed amounts. ⇢ Tổng ước tính đã biết không bao gồm chi phí chưa xác định. Số liệu một phần không phải tổng đầy đủ hay số tiền thanh toán.
Executions and known resource usage ⇢ Lượt thực thi và tài nguyên sử dụng đã biết
Actual native tool attempts ⇢ Lượt gọi công cụ gốc thực tế
Server retrieval is excluded from native tool counts. Denied attempts are separate from successful tool executions. ⇢ Truy xuất do máy chủ thực hiện không tính là gọi công cụ gốc. Lượt bị từ chối được tách khỏi lượt thực thi công cụ thành công.
Mode ⇢ Chế độ
Executions ⇢ Lượt thực thi
Mean latency (ms) ⇢ Độ trễ trung bình (ms)
Unknown token executions ⇢ Lượt chưa xác định số token
Known estimated USD ⇢ USD ước tính đã biết
Unknown cost executions ⇢ Lượt chưa xác định chi phí
Partial cost executions ⇢ Lượt có chi phí một phần
Unknown ⇢ Chưa xác định
Input tokens ⇢ Token đầu vào
Output tokens ⇢ Token đầu ra
The stream ended before completion. Reconnect the saved execution. ⇢ Luồng trả lời đã dừng trước khi hoàn tất. Hãy kết nối lại lượt thực thi đã lưu.
Skills practiced ⇢ Kỹ năng đã thực hành
Status ⇢ Trạng thái
Agent resource unavailable. ⇢ Tài nguyên Agent không còn khả dụng.
Conversation unavailable. ⇢ Hội thoại không còn khả dụng.
Recorded model attempts ⇢ Lượt gọi model đã ghi nhận
Unknown model attempt executions ⇢ Lượt chưa xác định số lần gọi model
Latency samples ⇢ Mẫu đo độ trễ
Estimated cost executions ⇢ Lượt có chi phí ước tính
No-model executions ⇢ Lượt không gọi model
Latency averages use finished executions only. Unknown metrics are separate from executions without a model call. ⇢ Độ trễ trung bình chỉ tính lượt đã kết thúc. Số liệu chưa xác định được tách riêng khỏi lượt không gọi model.
Edit knowledge base ⇢ Sửa kho tri thức
Refresh knowledge bases ⇢ Tải lại danh sách kho tri thức
No knowledge bases yet. Create an empty knowledge base to begin. ⇢ Chưa có kho tri thức. Hãy tạo một kho trống để bắt đầu.
Drafts stay with this account and knowledge base. Closing keeps your draft; reloading a list does not change its reviewed revision. ⇢ Bản nháp gắn với tài khoản và kho này. Đóng vẫn giữ bản nháp; tải lại danh sách không thay đổi phiên bản đang sửa.
Close and keep draft ⇢ Đóng và giữ bản nháp
Discard draft and use refreshed version ⇢ Bỏ bản nháp và tải phiên bản mới nhất
Documents ⇢ Tài liệu
Test KB ⇢ Kiểm thử kho tri thức
Knowledge workspace views ⇢ Các chế độ của kho tri thức
Document inspector ⇢ Xem chi tiết tài liệu
Loading document inspection... ⇢ Đang tải chi tiết tài liệu...
Source version inspection ⇢ Xem phiên bản nguồn
Ingestion attempt inspection ⇢ Xem lần xử lý tài liệu
Attempt generation ⇢ Lần thực thi xử lý
Failed stage ⇢ Giai đoạn ghi nhận
Inspection views ⇢ Chế độ xem chi tiết
Extracted text ⇢ Văn bản trích xuất
Chunks ⇢ Các đoạn đã lập chỉ mục
Normalized extraction snapshot ⇢ Bản chụp trích xuất chuẩn hóa
Normalized extracted text ⇢ Văn bản trích xuất chuẩn hóa
Extraction locators and warnings ⇢ Vị trí trích xuất và lưu ý
No extraction snapshot was recorded for this version or attempt. Chunk text is not the original extraction snapshot. ⇢ Phiên bản hoặc lần xử lý này chưa lưu bản chụp trích xuất. Các đoạn chỉ mục không phải bản trích xuất gốc.
Attempt extraction is not an indexed version. Inspect its produced version for stored chunks. ⇢ Bản trích xuất của lần xử lý không phải phiên bản chỉ mục. Hãy xem phiên bản tạo ra để đọc các đoạn đã lưu.
Version or attempt provenance ⇢ Nguồn gốc phiên bản hoặc lần xử lý
Inspect ingestion attempt ⇢ Xem lần xử lý
Latest ingestion attempt ⇢ Lần xử lý mới nhất
Currently published version ⇢ Phiên bản đang công bố
Replace or check unchanged index ⇢ Thay tài liệu hoặc kiểm tra chỉ mục không đổi
Check existing ingestion ⇢ Kiểm tra chỉ mục hiện có
Index unchanged. The existing version was reused; no rebuild or new version was created. ⇢ Chỉ mục không đổi. Đã sử dụng phiên bản hiện có; không tái tạo chỉ mục hay tạo phiên bản mới.
Ingestion ready. Inspect and explicitly publish the version. ⇢ Xử lý hoàn tất. Hãy xem lại và chủ động công bố phiên bản.
Select the source file again to replace or check its index. An identical valid fingerprint remains unchanged. ⇢ Chọn lại file nguồn để thay thế hoặc kiểm tra chỉ mục. Dấu vân tay hợp lệ giống nhau sẽ giữ nguyên chỉ mục.
Confirm source lifecycle action ⇢ Xác nhận thay đổi nguồn
Publish this reviewed version? ⇢ Công bố phiên bản đã xem này?
Retire this source? Current citations will become unavailable. ⇢ Ngừng sử dụng nguồn này? Các trích dẫn hiện tại sẽ không còn khả dụng.
Confirm source action ⇢ Xác nhận thay đổi nguồn
Keep current publication ⇢ Giữ trạng thái công bố hiện tại
Test mode ⇢ Chế độ kiểm thử
Retrieve passages ⇢ Truy xuất các đoạn
Answer with sources ⇢ Trả lời kèm nguồn
Submitted test request ⇢ Yêu cầu kiểm thử đã gửi
Saved request details are unavailable for this historical execution. ⇢ Không có chi tiết yêu cầu đã lưu cho lượt thực thi lịch sử này.
Knowledge base unavailable. ⇢ Kho tri thức không còn khả dụng.
Back to knowledge bases ⇢ Trở về danh sách kho tri thức
Open knowledge base ⇢ Mở kho tri thức
A place for reviewed knowledge ⇢ Nơi lưu tri thức đã được rà soát
Reviewed platform knowledge ⇢ Tri thức nền tảng đã rà soát
Enter a knowledge base name. ⇢ Vui lòng nhập tên kho tri thức.
Close dialog ⇢ Đóng hộp thoại
Close inspector ⇢ Đóng trình xem chi tiết
Saving... ⇢ Đang lưu...
Confirm visibility change ⇢ Xác nhận thay đổi trạng thái hiển thị
Changing availability can revoke access to current sources and results. ⇢ Thay đổi trạng thái có thể thu hồi quyền truy cập nguồn và kết quả hiện tại.
Upload document ⇢ Tải lên tài liệu
Review sources before publishing. Uploads and retries do not replace published knowledge. ⇢ Rà soát nguồn trước khi công bố. Tải lên và thử lại không thay thế tri thức đang công bố.
Published content and the latest ingestion attempt are shown separately. ⇢ Nội dung đang công bố và lần xử lý mới nhất được hiển thị riêng.
No published or staged source versions yet. ⇢ Chưa có phiên bản nguồn đã công bố hoặc đang chuẩn bị.
This version is not published. ⇢ Phiên bản này chưa được công bố.
More document actions ⇢ Thao tác khác với tài liệu
Attempts retain their extraction and diagnostics, including failed replacements. ⇢ Các lần xử lý giữ bản trích xuất và thông tin chẩn đoán, kể cả lần thay thế thất bại.
Attempt details ⇢ Chi tiết lần xử lý
Queued ⇢ Đang chờ
Parsing ⇢ Đang trích xuất
Embedding ⇢ Đang tạo vector
Ready for review ⇢ Sẵn sàng rà soát
Published ⇢ Đã công bố
Failed ⇢ Thất bại
Cancelled ⇢ Đã hủy
Retired ⇢ Đã ngừng sử dụng
Unchanged ⇢ Không thay đổi
Accepted ⇢ Đã tiếp nhận
Running ⇢ Đang thực thi
Succeeded ⇢ Thành công
Publishing replaces the currently published content only after this reviewed version is accepted. ⇢ Nội dung đang công bố chỉ được thay thế sau khi phiên bản đã rà soát này được chấp nhận.
Cancellation preserves the current publication and stops this attempt. ⇢ Hủy sẽ dừng lần xử lý này và giữ nguyên nội dung đang công bố.
No extraction warnings recorded. ⇢ Không ghi nhận lưu ý trích xuất.
Parser profile ⇢ Hồ sơ trích xuất
Text unit ⇢ Đơn vị văn bản
Embedding profile ⇢ Hồ sơ tạo vector
Technical details ⇢ Chi tiết kỹ thuật
Retrieval method ⇢ Phương thức truy xuất
Generated answer ⇢ Câu trả lời được tạo
Test results ⇢ Kết quả kiểm thử
This request could not be completed. ⇢ Không thể hoàn tất yêu cầu này.
Execution diagnostics ⇢ Chẩn đoán lượt thực thi
Retrieve ranked evidence without generating an answer. ⇢ Truy xuất căn cứ theo thứ hạng, không tạo câu trả lời.
Generate an answer grounded in the retrieved passages. ⇢ Tạo câu trả lời dựa trên các đoạn nguồn đã truy xuất.
Inspect evidence, then evaluate the answer. ⇢ Kiểm tra căn cứ trước khi đánh giá câu trả lời.
Submit a question to see ranked passages and a separate answer when requested. ⇢ Gửi câu hỏi để xem các đoạn nguồn theo thứ hạng và câu trả lời riêng khi được yêu cầu.
format ⇢ Định dạng
lineStart ⇢ Dòng bắt đầu
lineEnd ⇢ Dòng kết thúc
page ⇢ Trang
pageStart ⇢ Trang bắt đầu
pageEnd ⇢ Trang kết thúc
paragraph ⇢ Đoạn văn
paragraphStart ⇢ Đoạn văn bắt đầu
paragraphEnd ⇢ Đoạn văn kết thúc
sheet ⇢ Trang tính
sheetName ⇢ Tên trang tính
rowStart ⇢ Hàng bắt đầu
rowEnd ⇢ Hàng kết thúc
heading ⇢ Tiêu đề
section ⇢ Mục

Configure bounded career Agents and their knowledge access. ⇢ Cấu hình Agent nghề nghiệp và quyền truy cập tri thức.
All Agents ⇢ Tất cả Agent
Archive Agent ⇢ Lưu trữ Agent
Archive Agent? ⇢ Lưu trữ Agent?
Confirm archive ⇢ Xác nhận lưu trữ
Archive this Agent? Configuration and execution history are retained. ⇢ Lưu trữ Agent này? Lịch sử cấu hình và lượt chạy được giữ lại.
Version details ⇢ Chi tiết phiên bản
Review the latest revision before saving again. ⇢ Kiểm tra bản sửa đổi mới nhất trước khi lưu lại.
Agent information was saved, but the configuration was not saved. ⇢ Thông tin Agent đã lưu, nhưng cấu hình chưa lưu.
Chat preview ⇢ Xem thử trò chuyện
Message ⇢ Tin nhắn
Each Preview run is independent. ⇢ Mỗi lượt xem thử chạy độc lập.
Expand preview ⇢ Mở rộng xem thử
Restore preview ⇢ Thu gọn xem thử
Configured ⇢ Đã cấu hình
Availability reflects server configuration, not quota or live call success. ⇢ Trạng thái phản ánh cấu hình máy chủ, không xác nhận hạn mức hay khả năng gọi thực tế.
Insert reply-language instruction ⇢ Chèn hướng dẫn ngôn ngữ trả lời
Insert instruction ⇢ Chèn hướng dẫn
Applies to Student runtime only. Admin Preview runs independently. ⇢ Chỉ áp dụng khi sinh viên sử dụng. Xem thử của Admin chạy độc lập.
Advanced execution limits ⇢ Giới hạn thực thi nâng cao
Manage knowledge bases ⇢ Quản lý kho tri thức
Search knowledge bases ⇢ Tìm kho tri thức
selected ⇢ đã chọn
Search published passages from granted knowledge bases. ⇢ Tìm đoạn đã xuất bản trong kho được cấp quyền.
Authorized Student assessment. Public catalogue only in Admin Preview. ⇢ Kết quả đánh giá được phép của sinh viên. Xem thử Admin chỉ có danh mục công khai.
Explore public simulations. ⇢ Khám phá bài trải nghiệm công khai.
Student-owned results. Unavailable in Admin Preview. ⇢ Kết quả thuộc sinh viên. Không có trong xem thử Admin.
Run ⇢ Lượt chạy
Completed ⇢ Hoàn tất
Request failed ⇢ Yêu cầu thất bại
The provider could not complete this request. ⇢ Nhà cung cấp không thể hoàn tất yêu cầu này.
Request refused ⇢ Yêu cầu bị từ chối
This request could not be answered within the permitted scope. ⇢ Không thể trả lời yêu cầu trong phạm vi được phép.
This run was cancelled. You can send another message. ⇢ Lượt chạy đã hủy. Bạn có thể gửi tin nhắn khác.
Cancellation could not be confirmed. Reload this run before trying again. ⇢ Chưa xác nhận được việc hủy. Tải lại lượt chạy trước khi thử lại.
Stop ⇢ Dừng
Stopping... ⇢ Đang dừng...
Cost status ⇢ Trạng thái chi phí
Safe error category ⇢ Nhóm lỗi an toàn
Answer sources ⇢ Nguồn của câu trả lời
Supporting excerpt ⇢ Đoạn trích hỗ trợ
Source evidence ⇢ Bằng chứng nguồn
Source unavailable ⇢ Nguồn không còn khả dụng
Resolving the current source... ⇢ Đang kiểm tra nguồn hiện tại...
Publication details ⇢ Chi tiết xuất bản
Ready to publish ⇢ Sẵn sàng xuất bản
Publication needs attention ⇢ Cần xử lý trước khi xuất bản
Presentation only ⇢ Chỉ minh họa giao diện
Document detail ⇢ Chi tiết tài liệu
Detail ⇢ Chi tiết
Reprocess ⇢ Xử lý lại
Replace file ⇢ Thay tệp
Source publication ⇢ Xuất bản nguồn
published ⇢ đã xuất bản
ready for review ⇢ chờ duyệt
Review pending documents ⇢ Duyệt tài liệu đang chờ
Archive ⇢ Lưu trữ
English ⇢ Tiếng Anh
Vietnamese ⇢ Tiếng Việt
Apply ⇢ Áp dụng
None ⇢ Không có
This knowledge source is no longer available. ⇢ Nguồn tri thức này không còn khả dụng.

Open ⇢ Mở
Counts unavailable ⇢ Chưa có số lượng
documents ⇢ tài liệu
published chunks ⇢ đoạn đã xuất bản
Audience ⇢ Đối tượng
Personal ⇢ Cá nhân
Business ⇢ Doanh nghiệp
Language ⇢ Ngôn ngữ
Bilingual ⇢ Song ngữ
Description ⇢ Mô tả
System instructions / personality ⇢ Chỉ dẫn hệ thống / tính cách
Only {{name}} is supported. Audience and language do not change data permissions. ⇢ Chỉ hỗ trợ {{name}}. Đối tượng và ngôn ngữ không thay đổi quyền dữ liệu.
Opening greeting ⇢ Lời chào mở đầu
Configured text, not an AI response. Blank uses a greeting in the saved language. ⇢ Văn bản cấu hình, không phải phản hồi AI. Để trống sẽ dùng lời chào theo ngôn ngữ đã lưu.
Timezone (IANA) ⇢ Múi giờ (IANA)
Available ⇢ Khả dụng
Conversation ⇢ Hội thoại
Include same-chat history ⇢ Sử dụng lịch sử cùng cuộc trò chuyện
Previous turns ⇢ Số lượt trước
History off keeps the transcript. No cross-chat memory. ⇢ Tắt lịch sử vẫn giữ nội dung trò chuyện. Không có bộ nhớ giữa các cuộc trò chuyện.
Retrieval ⇢ Truy xuất
Sources ⇢ Nguồn
Show source excerpts ⇢ Hiển thị đoạn trích nguồn
Citation links remain available when excerpts are hidden. ⇢ Liên kết trích dẫn vẫn có khi ẩn đoạn trích.
Response ⇢ Phản hồi
Response style ⇢ Phong cách phản hồi
Concise ⇢ Ngắn gọn
Balanced ⇢ Cân bằng
Detailed ⇢ Chi tiết
Variables ⇢ Biến
Name variable ⇢ Biến tên
Optional, plain text, up to 100 characters. Used only as {{name}} in instructions and greeting. ⇢ Tùy chọn, văn bản thuần tối đa 100 ký tự. Chỉ dùng {{name}} trong chỉ dẫn và lời chào.
No expressions, recursive templates or secret variables. ⇢ Không hỗ trợ biểu thức, mẫu đệ quy hoặc biến bí mật.
New chat ⇢ Trò chuyện mới
Chat pinned to ⇢ Trò chuyện gắn với
Resume conversation ⇢ Tiếp tục hội thoại
Select a conversation ⇢ Chọn hội thoại
Selected conversation ⇢ Hội thoại đã chọn
Chat ⇢ Trò chuyện
Clear chat ⇢ Xóa nội dung
Delete chat ⇢ Xóa hội thoại
Loading conversation... ⇢ Đang tải hội thoại...
Start a new chat or resume a saved conversation. ⇢ Bắt đầu trò chuyện mới hoặc tiếp tục hội thoại đã lưu.
Configured greeting ⇢ Lời chào cấu hình
Older turns ⇢ Lượt trước đó
Retry send ⇢ Gửi lại
Clear conversation? ⇢ Xóa nội dung hội thoại?
Delete conversation? ⇢ Xóa hội thoại?
Confirm clear ⇢ Xác nhận xóa nội dung
Confirm delete ⇢ Xác nhận xóa hội thoại
This hides the transcript and stops active work. Immutable execution audit and usage records are retained. ⇢ Thao tác ẩn nội dung trò chuyện và dừng lượt đang chạy. Nhật ký thực thi và sử dụng bất biến được giữ nguyên.

Use {{key}} for a defined variable. Audience and language do not change data permissions. ⇢ Dùng {{key}} cho biến đã khai báo. Đối tượng và ngôn ngữ không thay đổi quyền dữ liệu.
Up to 20 plain-text variables. Use {{key}} in instructions and greeting only. ⇢ Tối đa 20 biến văn bản thuần. Chỉ dùng {{key}} trong chỉ dẫn và lời chào.
Key ⇢ Khóa
Value ⇢ Giá trị
Remove variable ⇢ Xóa biến
Remove ⇢ Xóa
+ Add variable ⇢ + Thêm biến
Use up to 20 unique safe variable keys (1–40 characters). ⇢ Dùng tối đa 20 khóa biến an toàn, không trùng (1–40 ký tự).
Variable values must be plain text without secrets or nested templates, up to 500 characters. ⇢ Giá trị biến phải là văn bản thuần, không có bí mật hoặc mẫu lồng nhau, tối đa 500 ký tự.
Every {{key}} must reference a defined variable. Expressions are unsupported. ⇢ Mỗi {{key}} phải tham chiếu biến đã khai báo. Không hỗ trợ biểu thức.
Publish ⇢ Xuất bản
Publication or role state changed. Refresh before continuing. ⇢ Trạng thái xuất bản hoặc vai trò đã đổi. Tải lại trước khi tiếp tục.
Version published. Role activation is a separate action. ⇢ Đã xuất bản phiên bản. Kích hoạt vai trò là thao tác riêng.
Role availability updated atomically. ⇢ Đã cập nhật vai trò trong cùng giao dịch.
Available to roles ⇢ Khả dụng cho vai trò
Role activation uses the published version. It does not grant private-data permissions. ⇢ Kích hoạt vai trò sử dụng phiên bản đã xuất bản, không cấp quyền dữ liệu riêng tư.
Publish this Agent before role activation. ⇢ Xuất bản Agent trước khi kích hoạt vai trò.
Loading role availability... ⇢ Đang tải trạng thái vai trò...
Currently use ⇢ Hiện sử dụng
No active Agent ⇢ Chưa có Agent hoạt động
Activate ⇢ Kích hoạt
Confirm role activation ⇢ Xác nhận kích hoạt vai trò
Publish this exact saved version? Role availability is unchanged. ⇢ Xuất bản đúng phiên bản đã lưu này? Trạng thái vai trò được giữ nguyên.
Activate instead ⇢ Thay bằng
Remove this Agent from the role? ⇢ Gỡ Agent này khỏi vai trò?
Students ⇢ Sinh viên
Enterprise representatives ⇢ Đại diện doanh nghiệp
Career Agent ⇢ Agent hướng nghiệp
The published Agent available to your role. ⇢ Agent đã xuất bản và được kích hoạt cho vai trò của bạn.
Loading available Agent... ⇢ Đang tải Agent khả dụng...
No published Agent is active for your role. ⇢ Chưa có Agent đã xuất bản hoạt động cho vai trò của bạn.
Enterprise chat runtime is not available. Role publication does not grant Student-private tools. ⇢ Chưa hỗ trợ hội thoại cho doanh nghiệp. Xuất bản theo vai trò không cấp công cụ dữ liệu riêng của sinh viên.
Agent is archived. ⇢ Agent đã được lưu trữ.
Student access requires publication, an active Agent and an active role binding. This preview grants no access. ⇢ Quyền truy cập của sinh viên yêu cầu xuất bản, Agent hoạt động và liên kết vai trò đang hiệu lực. Bản xem trước này không cấp quyền truy cập.
Quick Actions ⇢ Gợi ý nhanh
Ordered fallback models ⇢ Model dự phòng theo thứ tự
Fallback model ⇢ Model dự phòng
Remove fallback ⇢ Xóa model dự phòng
Add fallback model ⇢ Thêm model dự phòng
Jobs and how to apply ⇢ Việc làm và cách ứng tuyển
Applicant activity ⇢ Hoạt động ứng viên
Candidate profile ⇢ Hồ sơ ứng viên
Job recommendations ⇢ Gợi ý việc làm
Use the public quiz catalogue or the applicant’s own saved results. ⇢ Tra cứu trắc nghiệm công khai hoặc kết quả đã lưu của ứng viên.
Read published Jobs, linked experiences and the public application workflow. ⇢ Xem việc làm đã đăng, bài khám phá đi kèm và quy trình ứng tuyển công khai.
Read the applicant’s own experience progress and application timeline. Unavailable in Admin Preview. ⇢ Xem tiến độ bài khám phá và diễn biến hồ sơ của chính ứng viên. Không có trong Xem thử của quản trị viên.
Read the signed-in candidate’s headline, skills, education and projects. ⇢ Đọc tiêu đề hồ sơ, kỹ năng, học vấn và dự án của ứng viên đang đăng nhập.
Suggest personalized IT roles ranked by skills, preferences and quiz fit. ⇢ Đề xuất vị trí IT cá nhân hóa theo kỹ năng, sở thích và mức độ phù hợp từ trắc nghiệm.
Choose up to three unique fallback models from the same provider. ⇢ Chọn tối đa ba model dự phòng khác nhau, cùng nhà cung cấp.
Tried in order only for eligible failures, within the execution deadline. Refusals and authentication errors are not bypassed. ⇢ Thử theo thứ tự với lỗi phù hợp và trong giới hạn thời gian. Không bỏ qua từ chối an toàn hoặc lỗi xác thực.
Requested model ⇢ Model yêu cầu
Effective model ⇢ Model thực tế
Model attempts ⇢ Các lần gọi model
Validation check ⇢ Kiểm tra phản hồi
The model response did not pass validation. No answer was accepted. ⇢ Phản hồi model không vượt qua kiểm tra hợp lệ. Chưa có câu trả lời nào được chấp nhận.
Fallback reason ⇢ Lý do dự phòng
Recommend IT jobs ⇢ Gợi ý việc làm IT
Recommend open IT jobs suited to my skills and career direction right now. ⇢ Gợi ý các việc làm IT đang tuyển phù hợp với kỹ năng và định hướng của tôi.
Check my applications ⇢ Xem hồ sơ ứng tuyển
Analyze my profile ⇢ Phân tích hồ sơ
Analyze my profile, CVs, skills, and explore how well I fit open IT roles. ⇢ Phân tích hồ sơ, CV, kỹ năng của tôi và mức độ phù hợp với các việc làm IT đang mở.
Recommend open IT roles for a Backend or AI Intern. ⇢ Gợi ý các vị trí IT đang mở cho thực tập sinh Backend hoặc AI.
Explain how to apply with CV and Job Explore on JobVibe. ⇢ Giải thích cách ứng tuyển bằng CV và Job Explore trên JobVibe.
What is the latest status of my job applications? ⇢ Trạng thái mới nhất các hồ sơ ứng tuyển của tôi là gì?
Summarize the career quiz options available on JobVibe. ⇢ Tóm tắt các bài trắc nghiệm nghề nghiệp hiện có trên JobVibe.
Memory ⇢ Ghi nhớ Jobi
Synced from your Profile ⇢ Đồng bộ từ Hồ sơ của bạn
Edit in profile ⇢ Sửa trong hồ sơ
Stop reading response ⇢ Dừng đọc phản hồi
Read response aloud ⇢ Nghe Jobi đọc phản hồi
Stop ⇢ Dừng
Listen ⇢ Nghe
Memory suggestions ⇢ Đề xuất ghi nhớ
Remember preference ⇢ Ghi nhớ lựa chọn
Career goal ⇢ Mục tiêu nghề nghiệp
Preferred role ⇢ Vị trí mong muốn
Preferred location ⇢ Địa điểm ưu tiên
Preference ⇢ Tùy chọn
Save to Jobi memory ⇢ Lưu vào bộ nhớ Jobi
Dismiss preference suggestion ⇢ Bỏ qua đề xuất ghi nhớ
Dismiss ⇢ Bỏ qua
Could not save this preference right now. ⇢ Chưa thể lưu tùy chọn này lúc này.
Browser speech playback is unavailable in this browser. ⇢ Trình duyệt này chưa hỗ trợ đọc giọng nói trực tiếp.
Could not read this response aloud. ⇢ Không thể đọc phản hồi này.
Could not play audio for this response. ⇢ Không phát được âm thanh cho phản hồi này.
Candidate profile & CV ⇢ Hồ sơ ứng viên & CV
Read the applicant’s own profile skills, location, major and CVs. Unavailable in Admin Preview. ⇢ Đọc kỹ năng hồ sơ, địa điểm, chuyên ngành và CV của chính ứng viên. Không có trong Xem thử của quản trị viên.
Personalized job matching ⇢ Gợi ý việc làm cá nhân hóa
Rank open IT roles by skill match, level, location and career quiz signals. ⇢ Xếp hạng vị trí IT theo mức khớp kỹ năng, cấp độ, địa điểm và kết quả trắc nghiệm.
Choose at most six tools. ⇢ Chọn tối đa sáu công cụ.
Replace any missing fallback connections. ⇢ Thay các kết nối dự phòng bị thiếu.
You can mix Gemini and OpenAI connections across primary and fallback models. ⇢ Bạn có thể kết hợp kết nối Gemini và OpenAI giữa mô hình chính và mô hình dự phòng.
Credential source ⇢ Nguồn khóa API
Enter dedicated API key ⇢ Nhập khóa API riêng
Reuse saved provider API key ⇢ Dùng lại khóa API đã lưu của nhà cung cấp
Reuse key from connection ⇢ Dùng khóa từ kết nối
Uses the encrypted API key already saved for this provider. ⇢ Sử dụng khóa API đã mã hóa và lưu sẵn cho nhà cung cấp này.
Test as Demo Candidate (Sandbox) ⇢ Thử với dữ liệu Ứng viên mẫu (Sandbox)
Save & apply to preview ⇢ Lưu & áp dụng vào xem trước
Text to speech (Read Replies Aloud) ⇢ Chuyển văn bản thành giọng nói (Đọc phản hồi)
Choose how Jobi reads answers aloud for candidates. ⇢ Chọn cách Jobi đọc thành tiếng câu trả lời cho ứng viên.
Browser speech (Free) ⇢ Giọng nói trình duyệt (Miễn phí)
OpenAI Audio ⇢ Âm thanh OpenAI
Disabled ⇢ Tắt
Speech output mode ⇢ Chế độ phát giọng nói
Voice profile ⇢ Giọng đọc
TTS Model ID ⇢ Mã mô hình TTS
OpenAI TTS API key ⇢ Khóa API OpenAI TTS
Reuse saved OpenAI API key from model pool ⇢ Dùng lại khóa OpenAI đã lưu trong danh sách mô hình
Sample phrase to read aloud ⇢ Câu mẫu để đọc thử
Test TTS playback ⇢ Nghe thử TTS
Save TTS settings ⇢ Lưu cài đặt TTS
Text-to-speech settings saved. ⇢ Đã lưu cài đặt đọc thành tiếng.
Could not save text-to-speech settings. ⇢ Không thể lưu cài đặt đọc thành tiếng.
Text-to-speech playback succeeded. ⇢ Kiểm tra phát giọng nói thành công.
Text-to-speech test failed. ⇢ Kiểm tra phát giọng nói thất bại.
Daily AI usage quota reached. Try again later. ⇢ Đã đạt hạn mức sử dụng AI trong ngày. Hãy thử lại sau.
Enter text to synthesize. ⇢ Nhập nội dung cần đọc thành tiếng.
Text-to-speech is disabled. ⇢ Tính năng đọc thành tiếng đang tắt.
Could not test browser speech. ⇢ Không thể thử giọng nói trình duyệt.
Newer version of Jobi (v{version}) is available. Start a new chat to use the latest update. ⇢ Đã có phiên bản Jobi mới (v{version}). Hãy bắt đầu cuộc trò chuyện mới để dùng bản cập nhật mới nhất.
Newer version of Jobi is available. Start a new chat to use the latest update. ⇢ Đã có phiên bản Jobi mới. Hãy bắt đầu cuộc trò chuyện mới để dùng bản cập nhật mới nhất.
Start new chat ⇢ Bắt đầu cuộc trò chuyện mới
Quick actions ⇢ Thao tác nhanh
Voice chat is not configured by the administrator yet. ⇢ Trò chuyện giọng nói chưa được quản trị viên cấu hình.
Voice chat is currently disabled for this workspace. ⇢ Trò chuyện giọng nói hiện đang tạm tắt cho phân hệ này.
Voice chat requires a compatible browser with microphone access. ⇢ Trò chuyện giọng nói cần trình duyệt hỗ trợ và cấp quyền micro.
Voice input is unavailable in this browser ⇢ Nhập giọng nói không khả dụng trên trình duyệt này
Voice input is currently disabled ⇢ Nhập giọng nói hiện đang bị tắt
Voice input is not configured yet (Admin → Voice Settings) ⇢ Nhập giọng nói chưa được cấu hình (Quản trị → Cài đặt Giọng nói)
Configure a Groq/OpenAI key in Voice Settings to enable voice in Preview ⇢ Cấu hình khóa Groq/OpenAI trong Cài đặt Giọng nói để bật micro khi xem trước
`.trim().split('\n').map(line => line.split(' ⇢ ')))
