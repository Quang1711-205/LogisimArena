# 🚀 LOGISIM ARENA - NỀN TẢNG MÔ PHỎNG SỐ LOGISTICS ĐA NGƯỜI CHƠI

Dự án phần mềm web chuyên nghiệp phục vụ cuộc thi Khởi nghiệp Sinh viên EAUT và thương mại hóa đào tạo Logistics thực chiến.

---

## 🛠️ KIẾN TRÚC CÔNG NGHỆ
* **Backend:** [NestJS](https://nestjs.com/) (Node.js framework) + TypeORM + Socket.io (WebSocket Realtime)
* **Frontend:** [ReactJS](https://react.dev/) + Vite + TypeScript + TailwindCSS
* **Database:** MySQL 8.0 (Hỗ trợ JSON, Transactions & Optimistic Locking)
* **Kịch bản mặc định:** *Cao điểm thương mại điện tử 11.11* (Lưới kho 4x5, 30 SKU, 60 đơn hàng, 3 xe, 5 chuỗi sự cố).

---

## 📂 CẤU TRÚC THƯ MỤC DỰ ÁN
```
logisim-arena/
├── docker-compose.yml           # Khởi chạy nhanh MySQL 8.0 nếu dùng Docker
├── backend/                     # NestJS Engine
│   ├── .env.example             # Cấu hình cổng 4000, MySQL database
│   ├── src/
│   │   ├── main.ts              # Điểm khởi chạy API & WebSocket Gateway
│   │   ├── app.module.ts        # Module trung tâm
│   │   ├── entities/            # 13 thực thể TypeORM (Room, Team, Order, Vehicle, DecisionLog, Score...)
│   │   └── modules/
│   │       ├── realtime/        # Socket.io Gateway đồng bộ thời gian thực
│   │       ├── simulation/      # Simulation Clock, Scoring 5 KPI, Decision Logger
│   │       ├── rooms/           # Quản lý phòng, sinh mã PIN 6 ký tự
│   │       ├── warehouse/       # Mặt bằng kho 2D 4x5, quy tắc ABC & FEFO
│   │       ├── orders/          # Quy trình Lấy hàng (Picking) & Đóng gói (Packing)
│   │       ├── transport/       # Điều phối xe (Xe máy, Van), chống quá tải
│   │       └── incidents/       # Quản trị sự cố & Luồng phê duyệt CEO
└── frontend/                    # ReactJS Dashboard
    ├── index.html
    ├── src/
    │   ├── App.tsx              # Điều hướng Lobby -> Teacher -> Student Arena
    │   ├── services/            # Axios API & Socket.io Client
    │   ├── components/
    │   │   ├── KpiCards.tsx     # Hiển thị 5 KPI cốt lõi + Tổng điểm năng lực
    │   │   ├── WarehouseGrid.tsx# Giao diện lưới kho 2D 4x5 kéo thả/xếp SKU
    │   │   ├── OrderFulfillment.tsx # Bảng xử lý đơn, chọn cỡ hộp carton
    │   │   ├── TransportDispatch.tsx# Điều phối xe giao hàng & cân tải trọng
    │   │   ├── IncidentModal.tsx# Còi báo động sự cố & Popup duyệt chi
    │   │   └── DecisionReplay.tsx   # Hộp đen tua lại chuỗi quyết định & Before/After Diff
    │   └── pages/
    │       ├── LobbyPage.tsx        # Màn hình đăng nhập & nhập mã PIN
    │       ├── TeacherDashboard.tsx # Màn hình Giảng viên trình chiếu máy chiếu
    │       └── StudentArenaPage.tsx # Bàn làm việc thực chiến của Đội sinh viên
```

---

## ⚡ HƯỚNG DẪN CÀI ĐẶT & CHẠY DỰ ÁN

### 1. Chuẩn bị Cơ sở Dữ liệu MySQL
Đảm bảo MySQL đang chạy ở cổng `3306` (có thể dùng XAMPP MySQL, MySQL Server 8.0 cục bộ, hoặc Docker: `docker-compose up -d`).
Tạo cơ sở dữ liệu mới có tên:
```sql
CREATE DATABASE logisim_arena CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. Chạy Backend (NestJS)
```bash
cd backend
npm install
npm run start:dev
```
* Backend API hoạt động tại: `http://localhost:4000/api`
* WebSocket Gateway sẵn sàng trên cổng `4000`
* *Lưu ý: TypeORM tự động đồng bộ và sinh toàn bộ bảng dữ liệu vào MySQL khi khởi chạy lần đầu (`synchronize: true`).*

### 3. Chạy Frontend (ReactJS)
Mở một cửa sổ Terminal khác:
```bash
cd frontend
npm install
npm run dev
```
* Mở trình duyệt truy cập: `http://localhost:3000`

---

## 🎯 KỊCH BẢN DEMO 3 PHÚT DỰ THI KHỞI NGHIỆP
1. **Bước 1 (Giảng viên tạo phòng):** Vào tab *Giảng Viên*, bấm *Tạo Phòng*. Màn hình hiển thị mã PIN 6 ký tự (VD: `LGA711`) to rõ.
2. **Bước 2 (Sinh viên vào phòng):** Mở tab ẩn danh hoặc máy tính khác, vào tab *Sinh Viên*, nhập mã PIN `LGA711`, nhập tên và chọn vai trò (*CEO / Quản Lý Kho / Vận Tải*).
3. **Bước 3 (Bắt đầu trận đấu):** Giảng viên bấm `▶️ Bắt Đầu Trận`. Đồng hồ đếm ngược đồng bộ toàn hệ thống.
4. **Bước 4 (Tác nghiệp Logistics):**
   * Vào tab **Kho 2D**: Xếp SKU nhóm A vào Hàng 1 (gần Cửa xuất) để nhận lời khen tối ưu. Nếu xếp vào Hàng 4 sẽ hiện cảnh báo đỏ phạt thời gian!
   * Vào tab **Đơn Hàng**: Bấm *Lấy hàng (Pick)* $\rightarrow$ Bấm *Đóng gói (Pack)* và chọn kích thước hộp.
   * Vào tab **Điều Phối Vận Tải**: Chọn Xe Van hoặc Xe Máy, tích chọn các đơn hàng đã đóng gói và bấm *Khởi Hành Chuyến*. Hệ thống tự động kiểm tra chống quá tải.
5. **Bước 5 (Kích hoạt & Xử lý Sự cố):** Đến phút quy định, còi báo động réo lên (*Xe hỏng hoặc Lệch tồn kho*), CEO bấm duyệt phương án thuê ngoài khẩn cấp.
6. **Bước 6 (Ăn điểm giám khảo với Decision Replay):** Vào tab **Decision Replay**, bấm vào từng sự kiện trong danh sách để xem bảng đối chiếu trạng thái *Trước (Before) vs Sau (After)* và biến động chi phí, chứng minh khả năng học tập từ sai lầm của phần mềm.

