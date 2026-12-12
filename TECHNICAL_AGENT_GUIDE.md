# Hướng dẫn kỹ thuật frontend CinemaStar

## Quy tắc xác nhận thao tác xóa

- Nút Xóa, Gỡ hoặc Bỏ qua có làm thay đổi dữ liệu phải mở `ConfirmModal` dùng chung và hiển thị tên mục. Chỉ gọi API khi người dùng chọn **Đồng ý**. Áp dụng cho cả nút trong bảng và nút trong màn chi tiết.
- Nếu màn chi tiết dùng native `dialog`, đóng màn chi tiết trước khi mở `ConfirmModal` để hộp xác nhận nhận được focus và thao tác. Trong lúc gửi yêu cầu, khóa xác nhận để tránh gửi trùng.

## Đêm điện ảnh, bản đầu (2026-12-05)

- `CinemaPage.jsx` và `cinemaPage.css` quản lý giao diện sáng/tối dùng chung cho trang phim, chọn ghế và các màn xác thực đã refactor. Mặc định theo thiết bị. Sau khi đổi bằng nút trên header, lựa chọn được lưu vào `cinemastar:color-theme`. Các route chưa cập nhật tiếp tục theo giao diện hệ thống.
- `MovieList.jsx` và `MovieCard.jsx` dùng dữ liệu danh mục để hiển thị phim nổi bật, poster và bộ lọc. API tìm kiếm giữ HTTP QUERY và phân trang theo cursor. Yêu cầu tải thêm bị hủy khi bộ lọc thay đổi.
- `SeatFoodSelection.jsx` dùng lại `HallLayoutForm.jsx` để chọn ghế. Chế độ đặt vé dùng nút native cho chuột, cảm ứng và bàn phím. Ghế có nhãn và ký hiệu theo trạng thái. Màn hẹp cuộn riêng lưới ghế. Nút tiếp tục dùng chung cho desktop và mobile, giữ cách ghi booking draft và chuyển sang thanh toán.
- `CinemaAuthLayout.jsx` dùng chung bố cục cho `Login.jsx`, `Register.jsx` và `ForgotPassword.jsx`. Đăng ký và quên mật khẩu tiếp tục tới màn OTP hiện có. Đăng xuất tiếp tục gọi API từ `AppHeader.jsx`. Ảnh `public/assets/cinema-auditorium.jpg` được tạo cho phần xác thực và nén xuống khoảng 181 KB.
- `npm run build` và `git diff --check` thành công. ESLint các file JSX đã đổi qua với rule prop-types tắt vì repo không dùng khai báo PropTypes nhất quán. Chromium kiểm tra bằng API giả lập, gồm đổi theme, tìm phim, chọn ghế, chuyển draft, đăng nhập/đăng xuất và chuyển tiếp OTP. Đã thử độ rộng 320, 390, 768 và 1440 px.
- Chưa kiểm tra OAuth Google, email OTP, MoMo hoặc backend thật. Chưa triển khai bản refactor.

## Đêm điện ảnh, tiếp tục luồng đặt vé (2026-12-05)

- `VerifyOtp.jsx` dùng chung `CinemaAuthLayout.jsx`, giữ hai luồng đăng ký và đặt lại mật khẩu. Sáu ô OTP co theo chiều rộng và nhận mã dán hoặc tự điền ở ô đầu. Lỗi xác nhận hiển thị ngay trong form.
- `MovieDetail.jsx` dùng chung `CinemaPage.jsx`, hiển thị poster, thông tin phim, trailer và đánh giá. CTA chuyển sang chọn suất theo đúng ID phim.
- `CinemaBookingLayout.jsx` chia sẻ thanh tiến độ ở chọn suất, chọn ghế và thanh toán. `CinemaOrderSummary.jsx` chia sẻ tóm tắt, tổng tiền và nút chính với một nút dùng trên cả desktop và mobile. Ngày chiếu và sơ đồ ghế cuộn trong vùng riêng khi màn hẹp.
- `src/api/payment.js` gửi `idempotencyKey` đã được màn thanh toán tạo, đúng trường UUID của backend. Khi thử lại cùng đơn và tùy chọn sau lỗi tạo phiên, màn thanh toán gửi cùng khóa.
- Build, kiểm tra diff và lint các file đã đổi với cấu hình như bản đầu đều qua. Chromium chạy các luồng bằng API giả lập, gồm OTP đăng ký/đổi mật khẩu, chi tiết phim đến chọn suất/ghế và thử lại phiên MoMo. Đã kiểm tra tràn ngang ở 320, 390 và 768 px. Chưa gửi OTP hoặc tạo giao dịch MoMo thật, chưa deploy bản này.

## Kết quả đặt vé, vé cá nhân và cấu hình gateway (2026-12-05)

- `BookingResult.jsx`, `BookingDetail.jsx` và `BookingHistory.jsx` dùng chung `CinemaTicketStatus.jsx` và `bookingPresentation.js`. Hiển thị riêng thanh toán và trạng thái vé. Chỉ hiện mã đặt vé để vào rạp khi đã thu tiền và Booking trả `CONFIRMED`. Đơn hoàn tiền hoặc cần đối soát có nhãn riêng.
- `useBookingUpdates.js` đọc Payment và Booking độc lập, giữ phản hồi đã xác minh gần nhất nếu một trong hai service tạm gián đoạn, rồi cập nhật đơn đang xử lý mỗi 5 giây. Vé của tôi kiểm tra thêm đơn gần nhất được lưu trong phiên của đúng tài khoản. Hai endpoint danh sách phía Booking vẫn có phạm vi riêng, nên dấu hiệu đơn vừa thanh toán trên thiết bị khác có thể chỉ xuất hiện sau khi Booking đồng bộ.
- `VITE_CINEMA_API_BASE_URL` là biến công khai lúc build cho FE, dùng chung cho API, media và chatbot. Vite dùng backend đã cấu hình làm proxy khi chạy dev. Docker nhận biến qua build arg. `.env.local` được Git và Docker bỏ qua, còn `.env.example` chứa ví dụ.
- Chromium với API giả lập đã kiểm tra Payment báo PAID trong lúc Booking lỗi, chuyển thành vé xác nhận khi Booking hồi phục, ẩn nút trả tiền/hủy trong lúc chờ cấp vé và hiển thị trạng thái hoàn tiền. Đã thử chiều rộng 320, 390, 768 px và chạy lại luồng đặt vé, OTP, MoMo giả lập. Build với host khác xác nhận không còn URL backend cũ gắn cứng vào mã nguồn FE.

## Mật độ trang Phim và giao diện quản lý (2026-12-06)

- `cinemaPage.css` thu gọn banner, bộ lọc và header của trang Phim trên desktop. Lưới dùng 2–5 cột theo chiều rộng. Poster khoảng 228 px ở viewport 1440 px, tương đương khoảng 80% chiều rộng cũ.
- `ManagementLayout.jsx`, `AdminSidebar.jsx` và `management.css` dùng một bố cục cho toàn bộ route quản lý. Sidebar gom mục theo nghiệp vụ, giữ quyền hiển thị theo vai trò và thu thành menu trên màn hẹp. Bảng rộng cuộn bên trong vùng bảng.
- `useCinemaTheme.js` lưu chung lựa chọn sáng/tối của trang Phim và khu Quản lý. Layout quản lý gắn theme lên body trong thời gian route hoạt động để các hộp thoại render bằng portal cũng dùng đúng màu.
- Build và lint các file đã đổi đạt. Chromium với API giả lập kiểm tra trang Phim ở 320, 390, 768, 1024 và 1440 px, 16 màn quản lý ở 320, 390 và 1440 px, đổi theme, mở hộp xác nhận và điều hướng mobile. Các tổ hợp đã thử không tràn ngang trang.
- Các kiểm tra giao diện quản lý dùng API giả lập. Chưa kiểm tra thao tác ghi dữ liệu thật trên Production.

## Tìm phim khi đang gõ (2026-12-06)

- `MovieList.jsx` đợi 350 ms sau thay đổi tên phim, hủy yêu cầu trước khi bộ lọc đổi và giữ các poster đã tải trong lúc chờ dữ liệu mới. Trạng thái tải nằm cạnh tiêu đề. Chỉ hiện thông báo không có phim khi API trả danh sách rỗng.
- `cinemaPage.css` dùng 6 cột và banner thấp hơn khi viewport từ 1440 px. Màn 320 px giữ 2 cột.
- Build và lint đạt. Chromium với API giả lập kiểm tra nhập nhanh, API chậm, phản hồi cũ, lỗi, kết quả rỗng, xóa từ khóa và tràn ngang ở 320, 768, 1280 và 1440 px. Chưa thử thao tác ghi dữ liệu trên Production.

## Giao diện hồ sơ (2026-12-06)

- `UserProfile.jsx` dùng chung `CinemaPage` để áp dụng header và lựa chọn giao diện sáng/tối của trang Phim. `userProfile.css` thu gọn avatar và các nhóm thông tin, giới hạn chiều rộng trang trên desktop và xếp các trường theo một cột trên mobile nhỏ.
- Vai trò quản trị xem hồ sơ. Các vai trò được phép chỉnh sửa tiếp tục dùng API theo vai trò, với thông tin ngân hàng dành cho quản lý và điểm thưởng dành cho khách hàng.
- Build thành công. Chrome ở zoom 100% dùng API giả lập để kiểm tra bố cục từ 320 đến 1440 px, chuyển sáng/tối, lưu hồ sơ khách hàng và mở form ngân hàng của quản lý.

## Bộ lọc trang Phim cho khách (2026-12-06)

- `MovieList.jsx` dùng lại `QUERY /api/films/customer/search` cho danh mục khách, bỏ cookie và xử lý `401` ngay tại danh sách phim. Bộ lọc cho khách gồm diễn viên, đạo diễn, thể loại, độ tuổi, ngày chiếu và năm phát hành. Khách hàng đăng nhập giữ bộ lọc rạp và các danh sách chọn hiện có.
- `film.js` chuyển năm phát hành thành khoảng ngày từ đầu đến cuối năm. Chrome với API giả lập ở 320 px đã kiểm tra kết quả, payload bộ lọc và trường hợp `401` không dẫn sang trang đăng nhập.
- Trang Phim dùng các API tìm diễn viên, đạo diễn và thể loại để cung cấp lựa chọn cho khách. Frontend sinh các năm từ 1975 đến năm hiện tại, tự bổ sung năm mới.
- `Login.jsx` xác minh phiên đã lưu qua `GET /users/me`, chuyển phiên hợp lệ về trang Phim bằng điều hướng thay thế và xóa trạng thái xác thực local nếu phiên hết hạn.

## Chi tiết phim và đăng nhập khi đặt vé (2026-12-07)

- Khách mở chi tiết phim qua API danh mục công khai với bộ lọc ID. Các request xem đánh giá, bình luận và phản hồi của khách bỏ cookie và không kích hoạt chuyển hướng đăng nhập.
- Nút Đặt vé lưu đường dẫn chọn suất cùng ID phim. Đăng nhập bằng email hoặc Google tiếp tục đúng phim đã chọn. Đích chuyển hướng được giới hạn vào đường dẫn đặt vé nội bộ.
- Chỉ Khách hàng được tiếp tục đặt vé trực tuyến sau đăng nhập. Tài khoản vận hành đăng nhập từ nút Đặt vé sẽ về khu Quản lý. `BookingAccess.jsx` kiểm tra cả khi mở trực tiếp đường dẫn và cho tài khoản vận hành tiếp tục dùng chế độ bán vé tại quầy với `staffSell=1`.

## Hộp thoại mã giảm giá (2026-12-07)

- `PromotionModal.jsx` tra tên các rạp đã chọn theo nhóm qua tìm kiếm có phạm vi quyền. Rạp thiếu quyền xem hiển thị nhãn thay cho UUID. Việc đổi phân công rạp giữ nguyên các rạp đã gắn với mã.
- Hộp thoại rộng tối đa 1.024 px trên desktop và giữ tiêu đề cùng các nút thao tác trong tầm nhìn khi cuộn.
- `PromotionManagement.jsx` xác nhận phạm vi rạp theo nhóm trên mỗi trang. Quản lý có đủ phạm vi được sửa và xóa mã. Quản lý có một phần phạm vi được mở Sửa để ngừng áp dụng tại từng rạp mình phụ trách qua endpoint riêng của payment-service.
- ESLint và build đã qua. Kiểm thử Chrome với API giả lập xác nhận B chỉ gỡ rạp 3 và A có nút lưu toàn bộ mã khi phạm vi còn rạp 1 và 2. Cần triển khai cùng phiên bản payment-service có API mới.
- Mục Rạp áp dụng dùng cùng danh sách theo hàng cho cả hai chế độ sửa. Mặc định hiện tối đa bốn rạp và có thể mở rộng trong vùng cuộn. Với mã dùng chung, nút Gỡ khỏi rạp chỉ hiện ở rạp Quản lý còn phụ trách và mở xác nhận gỡ rạp.
- Bảng mã giảm giá hiển thị Chưa bắt đầu, Đang hiệu lực, Hết hạn hoặc Hết lượt dưới khoảng ngày trong cột Hiệu lực. `promotionDisplay.js` hiểu giờ không kèm múi giờ là giờ Việt Nam. Cột Trạng thái tiếp tục hiển thị cấu hình Hoạt động hoặc Tắt.
- `SearchableMultiSelect.jsx` hiển thị các lựa chọn theo hàng ở mọi nơi sử dụng, gồm phim và rạp áp dụng, diễn viên, thể loại, nhân viên và bộ lọc doanh thu. Danh sách hiện bốn mục đầu và mở rộng trong vùng cuộn khi cần.
- Khi có từ hai mục đã chọn, bộ chọn có ô Lọc theo tên hỗ trợ tìm tiếng Việt không dấu. Bộ lọc chạy trên các mục đã chọn trong trình duyệt và giữ nguyên tổng số lựa chọn.
- Mục Nhân viên chiếm một hàng hết chiều rộng phần nhân sự. Trang chi tiết dùng danh sách chỉ xem có lọc tên và thu gọn đồng nhất với bộ chọn nhiều ở trang chỉnh sửa.

## Kế hoạch 08/12/2026 — Tải danh sách nhân viên rạp và hiển thị CCCD đã che

1. **Tách kiểm tra quyền khỏi dữ liệu hiển thị.** Luồng kiểm tra Quản lý và Nhân viên có cùng rạp chỉ truy vấn ID rạp, giữ nguyên quy tắc phân quyền hiện tại. Nhánh này bỏ bước lấy tên quản lý qua `user-service`. Kết thúc các transaction đọc DB trước khi gọi service khác.
2. **Gom danh sách nhân viên theo rạp.** `GET /api/cinemas/{id}` kiểm tra quyền xem rạp một lần rồi trả thêm `staffs` với `id`, `name` và `maskedCccd` nếu có. `cinema-service` lấy thông tin nhân viên đã phân công bằng một RPC nội bộ. `user-service` đọc theo nhóm ID và chỉ trả dữ liệu cần cho danh sách. Giữ `staffIds` để tương thích với các luồng đang dùng trường này.
3. **Che CCCD tại backend.** Repo hiện chưa có trường CCCD. Cần chốt nguồn năm số cuối. Nếu nhập trong CinemaStar, đề xuất chỉ Admin được nhập hoặc cập nhật và chỉ lưu năm số cuối dưới dạng chuỗi để giữ số 0 ở đầu. Backend tạo `maskedCccd: "xxxxxxx12345"` trước khi phản hồi. API chi tiết rạp và API tìm nhân viên để thêm vào rạp dùng cùng định dạng.
4. **Cập nhật frontend.** Bỏ các lượt `GET /api/users/{id}` riêng lẻ ở form rạp. Trang xem lấy danh sách từ API chi tiết. Trang sửa dùng cùng danh sách cho người đã phân công và gọi API tìm kiếm khi chọn thêm. Hiển thị `Tên nhân viên - xxxxxxx12345` hoặc chỉ tên nếu thiếu hậu tố. Bộ lọc tên vẫn chạy tại trình duyệt.
5. **Kiểm thử trước khi phát hành.** Trên môi trường local với PostgreSQL, dùng pool 6 kết nối cho `user-service` và 4 cho `cinema-service`. Dùng rạp có 9 nhân viên giả lập và chạy nhiều lượt mở chi tiết cùng lúc, xen kẽ request kiểm tra quyền. Đếm request trên trình duyệt, theo dõi kết nối đang dùng và chờ, độ trễ, timeout Hikari và lỗi `9105`/`9500`. Kiểm tra vai trò ngoài phạm vi bị từ chối, tên trùng, hậu tố bắt đầu bằng 0, hồ sơ thiếu hậu tố và phản hồi API chỉ có CCCD đã che.

**Kết quả triển khai local.** Admin nhập hoặc cập nhật năm số cuối trong form sửa nhân viên. Đã kiểm tra bằng Chrome rằng trang xem chi tiết chỉ gọi `GET /api/cinemas/{id}`, bộ chọn ở trang sửa tải tìm kiếm khi mở, hai nhân viên trùng tên hiển thị đúng hậu tố đã che và ô Admin chỉ gửi năm số khi cập nhật. Chưa phát hành lên VPS hoặc Vercel.
