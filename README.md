# React Tailwind App

Project React với Tailwind CSS được setup bằng Vite.

## Cài đặt

```bash
npm install
```

## Chạy development server

Sao chép `.env.example` thành `.env.local`, rồi đặt `VITE_CINEMA_API_BASE_URL` thành URL gateway của backend. Có thể nhập `https://api.example.com` hoặc `https://api.example.com/api`. Vite dùng cùng gateway cho API, media và chatbot trên localhost.

```bash
npm run dev
```

## Build production

```bash
npm run build
```

Trên Vercel, thêm `VITE_CINEMA_API_BASE_URL` trong **Project Settings → Environment Variables** cho môi trường cần triển khai. Vite đọc giá trị khi build, nên deploy lại sau khi đổi biến. Dùng gateway HTTPS nếu FE chạy trên HTTPS. Gateway cần chấp nhận origin của FE và cookie đăng nhập nếu FE và BE chạy khác domain.

Nếu dùng Docker Compose, đặt cùng biến trong shell hoặc file `.env` của Compose, rồi chạy `docker compose up -d --build`. Khi bỏ trống biến, bản frontend gọi API và chatbot cùng origin với FE.

## Preview production build

```bash
npm run preview
```

## Cấu trúc project

```
├── src/
│   ├── App.jsx          # Component chính
│   ├── main.jsx         # Entry point
│   └── index.css        # Tailwind CSS imports
├── index.html           # HTML template
├── vite.config.js       # Vite configuration
├── tailwind.config.js   # Tailwind configuration
└── postcss.config.js    # PostCSS configuration
```
