# CSKH AI - Deployment Guide

Hướng dẫn deploy web lên cloud (không phải local).

## 🚀 Quick Start (Local with Docker)

```bash
# 1. Clone project
cd c039b977-61fa-47fb-8408-642881733ea5

# 2. Tạo .env file
cp .env.example .env
# Chỉnh sửa .env với các giá trị thực

# 3. Chạy Docker Compose
docker-compose up -d

# 4. Truy cập
# Frontend: http://localhost:3000
# Backend: http://localhost:5000
# Database: localhost:5432
```

---

## ☁️ Deploy lên Cloud

### **Option 1: Railway (Recommend - Easiest)**

Railway là platform tốt nhất để deploy Node.js + PostgreSQL.

**Bước 1: Tạo tài khoản**
1. Vào https://railway.app
2. Đăng ký với GitHub

**Bước 2: Tạo project**
1. Click "New Project"
2. Chọn "Deploy from GitHub repo"
3. Chọn repository của bạn

**Bước 3: Cấu hình services**

Railway sẽ tự detect Docker Compose. Configure:

1. **Database (PostgreSQL)**
   - Railway sẽ tự thêm PostgreSQL
   - Copy `DATABASE_URL` từ Variables

2. **Backend**
   - Root Directory: `cskh-backend`
   - Start Command: `npm install && npm start`
   - Port: 5000
   - Environment Variables:
     ```
     DATABASE_URL=<copied from PostgreSQL>
     NODE_ENV=production
     FB_VERIFY_TOKEN=your_token
     FB_APP_ID=your_app_id
     FB_PAGE_ACCESS_TOKEN=your_page_token
     ```

3. **Frontend**
   - Root Directory: `cskh-frontend`
   - Start Command: `npm install && npm start`
   - Port: 3000
   - Environment Variables:
     ```
     NODE_ENV=production
     BACKEND_URL=https://<backend-railway-url>
     ```

**Bước 4: Deploy**
- Railway tự deploy khi push lên GitHub
- Link truy cập: `https://your-project.up.railway.app`

---

### **Option 2: Render (Free tier available)**

**Bước 1: Vào https://render.com**

**Bước 2: Tạo PostgreSQL Database**
1. Click "New +"
2. Chọn "PostgreSQL"
3. Name: `cskh-db`
4. Region: Singapore (nearest)
5. Copy Internal Database URL

**Bước 3: Deploy Backend**
1. Click "New +"
2. Chọn "Web Service"
3. Connect GitHub repo
4. Config:
   - Name: `cskh-backend`
   - Environment: `Node`
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Port: 5000
   - Environment Variables:
     ```
     DATABASE_URL=<PostgreSQL URL>
     NODE_ENV=production
     FB_VERIFY_TOKEN=...
     ```
5. Deploy

**Bước 4: Deploy Frontend**
1. Click "New +"
2. Chọn "Web Service"
3. Config:
   - Name: `cskh-frontend`
   - Root Directory: `cskh-frontend`
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Port: 3000
   - Environment Variables:
     ```
     NODE_ENV=production
     BACKEND_URL=https://cskh-backend.onrender.com
     ```

**Link truy cập:** `https://cskh-frontend.onrender.com`

---

### **Option 3: Vercel (Best for Frontend only)**

Vercel không hỗ trợ backend Node.js full, nhưng có thể dùng cho frontend + serverless.

Tốt hơn là dùng Railway hoặc Render.

---

### **Option 4: Docker Hub + Self-hosted Server**

Nếu bạn có VPS riêng (DigitalOcean, AWS, Linode, etc.):

**Bước 1: Build Docker images**
```bash
docker-compose build
```

**Bước 2: Push lên Docker Hub**
```bash
docker login
docker tag cskh-frontend:latest your-username/cskh-frontend:latest
docker tag cskh-backend:latest your-username/cskh-backend:latest

docker push your-username/cskh-frontend:latest
docker push your-username/cskh-backend:latest
```

**Bước 3: SSH vào VPS**
```bash
ssh root@your-vps-ip
```

**Bước 4: Clone docker-compose.yml**
```bash
git clone <your-repo> /app/cskh
cd /app/cskh
cp .env.example .env
# Chỉnh sửa .env
```

**Bước 5: Chạy**
```bash
docker-compose up -d
```

**Bước 6: Setup domain với Nginx reverse proxy**
```nginx
server {
    listen 80;
    server_name yourdomain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /api {
        proxy_pass http://localhost:5000;
    }
}
```

---

## 🔒 Production Checklist

- [ ] Cấu hình HTTPS/SSL (Let's Encrypt)
- [ ] Cấu hình domain riêng
- [ ] Cấu hình password database mạnh
- [ ] Setup Facebook App credentials
- [ ] Cấu hình CORS properly
- [ ] Setup logging và monitoring
- [ ] Backup database thường xuyên
- [ ] Cấu hình rate limiting
- [ ] Setup email notifications

---

## 📝 Environment Variables (Production)

Trước khi deploy, bạn cần:

1. **Facebook Credentials:**
   - `FB_VERIFY_TOKEN`: Verification token từ Facebook App
   - `FB_APP_ID`: App ID
   - `FB_PAGE_ACCESS_TOKEN`: Page access token

2. **Database:**
   - `DB_USER`, `DB_PASSWORD`: Credentials (generate random strong password)
   - `DATABASE_URL`: Connection string

3. **Security:**
   - Tất cả passwords phải random, 16+ characters
   - Không commit `.env` file lên Git
   - Dùng `.env.example` để show structure

---

## 🧪 Testing Deployment

```bash
# Check backend health
curl https://your-backend-url/health

# Check frontend
curl https://your-frontend-url

# Check database connection
curl https://your-backend-url/admin/config
```

---

## 📊 Monitoring

Cấu hình monitoring cho production:
- Uptime monitoring
- Error logging (Sentry, LogRocket)
- Performance monitoring (New Relic, Datadog)
- Database backups

---

## 🆘 Troubleshooting

**Database connection error:**
```bash
# Check DATABASE_URL format
postgresql://user:password@host:port/dbname
```

**Frontend can't reach backend:**
- Cấu hình `BACKEND_URL` correctly
- Check CORS headers trong backend

**Port already in use:**
```bash
# Kill process
lsof -i :3000
kill -9 <PID>
```

---

## 📞 Support

Nếu gặp vấn đề, hãy check:
1. Logs: `docker-compose logs backend`
2. Database connection
3. Environment variables
4. Firewall rules
