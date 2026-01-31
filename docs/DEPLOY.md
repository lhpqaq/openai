# LLM API Manager 部署文档

## 1. 部署概述

本文档提供 LLM API Manager 的详细部署指南，包括开发环境配置、生产环境部署、Docker部署和常见问题解决。

## 2. 系统要求

### 2.1 硬件要求

**最低配置**:
- CPU: 2核
- 内存: 2GB
- 磁盘: 10GB

**推荐配置**:
- CPU: 4核+
- 内存: 4GB+
- 磁盘: 20GB+

### 2.2 软件要求

**后端**:
- Go 1.21 或更高版本
- SQLite 3

**前端**:
- Node.js 18 或更高版本
- npm 9 或更高版本

**可选**:
- Docker 20.10+
- Docker Compose 2.0+
- Nginx (反向代理)
- Git (版本控制)

## 3. 开发环境部署

### 3.1 克隆项目

```bash
git clone <repository-url>
cd llm-api-manager
```

### 3.2 后端部署

#### 3.2.1 安装Go依赖

```bash
cd backend
go mod download
```

#### 3.2.2 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env` 文件：

```env
SERVER_PORT=8080
DB_PATH=./data/llm-api.db
ENVIRONMENT=development
```

#### 3.2.3 启动后端服务

```bash
# 开发模式（热重载）
go run cmd/main.go

# 或使用 air 进行热重载
# 首次安装 air
go install github.com/cosmtrek/air@latest
air
```

后端服务将在 `http://localhost:8080` 启动。

#### 3.2.4 验证后端服务

```bash
# 健康检查
curl http://localhost:8080/health

# 应该返回
{"status":"ok"}
```

### 3.3 前端部署

#### 3.3.1 安装依赖

```bash
cd ..
npm install
```

#### 3.3.2 配置后端API地址

如果后端服务地址不是 `http://localhost:8080`，需要修改前端代码中的 `baseURL`。

编辑 `src/App.tsx`：

```typescript
private baseURL = 'http://your-backend-server:8080/api'
```

#### 3.3.3 启动开发服务器

```bash
npm run dev -- --host 0.0.0.0
```

前端应用将在 `http://localhost:5173` 启动。

## 4. 生产环境部署

### 4.1 后端部署

#### 4.1.1 编译后端程序

```bash
cd backend
go build -o llm-api-server cmd/main.go
```

#### 4.1.2 配置生产环境变量

创建 `.env.production` 文件：

```env
SERVER_PORT=8080
DB_PATH=/var/lib/llm-api-manager/data/llm-api.db
ENVIRONMENT=production
```

#### 4.1.3 创建服务目录

```bash
sudo mkdir -p /var/lib/llm-api-manager/data
sudo mkdir -p /var/log/llm-api-manager
sudo chown $USER:$USER /var/lib/llm-api-manager
sudo chown $USER:$USER /var/log/llm-api-manager
```

#### 4.1.4 复制程序和配置

```bash
cp llm-api-server /usr/local/bin/
chmod +x /usr/local/bin/llm-api-server
cp .env.production /etc/llm-api-manager/.env
```

#### 4.1.5 创建Systemd服务

创建 `/etc/systemd/system/llm-api.service`：

```ini
[Unit]
Description=LLM API Manager Service
After=network.target

[Service]
Type=simple
User=llm-api
WorkingDirectory=/etc/llm-api-manager
ExecStart=/usr/local/bin/llm-api-server
Restart=on-failure
RestartSec=5

Environment="SERVER_PORT=8080"
EnvironmentFile=/etc/llm-api-manager/.env

# 日志设置
StandardOutput=append:/var/log/llm-api-manager/server.log
StandardError=append:/var/log/llm-api-manager/error.log

[Install]
WantedBy=multi-user.target
```

创建系统用户：

```bash
sudo adduser --system --group --home /var/lib/llm-api-manager llm-api
sudo chown -R llm-api:llm-api /var/lib/llm-api-manager
```

#### 4.1.6 启动服务

```bash
sudo systemctl daemon-reload
sudo systemctl enable llm-api
sudo systemctl start llm-api
sudo systemctl status llm-api
```

#### 4.1.7 查看日志

```bash
# 实时日志
sudo journalctl -u llm-api -f

# 错误日志
sudo tail -f /var/log/llm-api-manager/error.log
```

### 4.2 前端部署

#### 4.2.1 构建前端

```bash
cd ..
npm run build
```

构建产物将生成在 `dist` 目录。

#### 4.2.2 使用Nginx部署

安装Nginx：

```bash
sudo apt update
sudo apt install nginx
```

创建Nginx配置文件 `/etc/nginx/sites-available/llm-api-manager`：

```nginx
server {
    listen 80;
    server_name your-domain.com;

    # 前端静态文件
    location / {
        root /var/www/llm-api-manager;
        index index.html;
        try_files $uri $uri/ /index.html;
    }

    # 后端API代理
    location /api {
        proxy_pass http://localhost:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # 健康检查
    location /health {
        proxy_pass http://localhost:8080;
    }

    # Gzip压缩
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/x-javascript application/xml+rss application/json;
}
```

启用配置：

```bash
sudo ln -s /etc/nginx/sites-available/llm-api-manager /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

#### 4.2.3 部署前端文件

```bash
sudo mkdir -p /var/www/llm-api-manager
sudo cp -r dist/* /var/www/llm-api-manager/
sudo chown -R www-data:www-data /var/www/llm-api-manager
```

#### 4.2.4 配置HTTPS（使用Let's Encrypt）

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com
```

## 5. Docker部署

### 5.1 创建Dockerfile

#### 5.1.1 后端Dockerfile

创建 `backend/Dockerfile`：

```dockerfile
# 多阶段构建
# 构建阶段
FROM golang:1.21-alpine AS builder

WORKDIR /app

# 复制依赖文件
COPY go.mod go.sum ./
RUN go mod download

# 复制源代码
COPY . .

# 编译
RUN CGO_ENABLED=1 GOOS=linux go build -o llm-api-server cmd/main.go

# 运行阶段
FROM alpine:latest

RUN apk --no-cache add ca-certificates sqlite

WORKDIR /root/

# 复制编译好的程序
COPY --from=builder /app/llm-api-server .
COPY --from=builder /app/.env.example .env

# 创建数据目录
RUN mkdir -p /data

# 暴露端口
EXPOSE 8080

# 健康检查
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget --no-verbose --tries=1 --spider http://localhost:8080/health || exit 1

# 启动程序
CMD ["./llm-api-server"]
```

#### 5.1.2 前端Dockerfile

创建 `Dockerfile`：

```dockerfile
# 构建阶段
FROM node:18-alpine AS builder

WORKDIR /app

# 复制依赖文件
COPY package*.json ./
RUN npm install

# 复制源代码
COPY . .

# 构建
RUN npm run build

# 运行阶段
FROM nginx:alpine

# 复制构建产物
COPY --from=builder /app/dist /usr/share/nginx/html

# 复制Nginx配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
```

创建 `nginx.conf`：

```nginx
server {
    listen 80;
    server_name localhost;

    root /usr/share/nginx/html;
    index index.html;

    location / {
        try_files $uri $uri/ /index.html;
    }

    location /api {
        proxy_pass http://backend:8080;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    location /health {
        proxy_pass http://backend:8080;
    }

    gzip on;
    gzip_types text/plain text/css text/xml text/javascript application/json;
}
```

### 5.2 创建docker-compose.yml

创建 `docker-compose.yml`：

```yaml
version: '3.8'

services:
  backend:
    build:
      context: ./backend
      dockerfile: Dockerfile
    container_name: llm-api-backend
    ports:
      - "8080:8080"
    environment:
      - SERVER_PORT=8080
      - DB_PATH=/data/llm-api.db
      - ENVIRONMENT=production
    volumes:
      - llm-api-data:/data
      - ./backend/.env:/root/.env
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:8080/health"]
      interval: 30s
      timeout: 10s
      retries: 3
      start_period: 40s

  frontend:
    build:
      context: .
      dockerfile: Dockerfile
    container_name: llm-api-frontend
    ports:
      - "80:80"
    depends_on:
      - backend
    restart: unless-stopped

volumes:
  llm-api-data:
    driver: local
```

### 5.3 使用Docker Compose部署

```bash
# 构建并启动
docker-compose up -d

# 查看日志
docker-compose logs -f

# 停止服务
docker-compose down

# 停止并删除数据卷
docker-compose down -v
```

### 5.4 使用Docker单独部署

```bash
# 构建后端镜像
docker build -t llm-api-backend:latest ./backend

# 构建前端镜像
docker build -t llm-api-frontend:latest .

# 运行后端容器
docker run -d \
  --name llm-api-backend \
  -p 8080:8080 \
  -v llm-api-data:/data \
  -e SERVER_PORT=8080 \
  -e DB_PATH=/data/llm-api.db \
  llm-api-backend:latest

# 运行前端容器
docker run -d \
  --name llm-api-frontend \
  -p 80:80 \
  --link llm-api-backend:backend \
  llm-api-frontend:latest
```

## 6. 数据库管理

### 6.1 数据备份

```bash
# 备份数据库
cp /var/lib/llm-api-manager/data/llm-api.db /var/lib/llm-api-manager/backups/llm-api-$(date +%Y%m%d-%H%M%S).db

# 或使用脚本定期备份
cat > /usr/local/bin/backup-llm-api.sh << 'EOF'
#!/bin/bash
BACKUP_DIR="/var/lib/llm-api-manager/backups"
DB_PATH="/var/lib/llm-api-manager/data/llm-api.db"
DATE=$(date +%Y%m%d-%H%M%S)

mkdir -p $BACKUP_DIR
cp $DB_PATH $BACKUP_DIR/llm-api-$DATE.db

# 保留最近7天的备份
find $BACKUP_DIR -name "llm-api-*.db" -mtime +7 -delete
EOF

chmod +x /usr/local/bin/backup-llm-api.sh

# 添加到crontab每天凌晨2点备份
crontab -e
# 添加这行
0 2 * * * /usr/local/bin/backup-llm-api.sh
```

### 6.2 数据恢复

```bash
# 停止服务
sudo systemctl stop llm-api

# 恢复数据库
cp /var/lib/llm-api-manager/backups/llm-api-20260131-120000.db /var/lib/llm-api-manager/data/llm-api.db

# 启动服务
sudo systemctl start llm-api
```

### 6.3 数据迁移

```bash
# 导出数据
sqlite3 /var/lib/llm-api-manager/data/llm-api.db .dump > backup.sql

# 导入数据
sqlite3 new-database.db < backup.sql
```

## 7. 监控和日志

### 7.1 日志管理

```bash
# 查看应用日志
sudo journalctl -u llm-api -n 100

# 实时日志
sudo journalctl -u llm-api -f

# 查看Nginx日志
sudo tail -f /var/log/nginx/access.log
sudo tail -f /var/log/nginx/error.log
```

### 7.2 性能监控

#### 7.2.1 系统监控

```bash
# CPU和内存使用
top
htop

# 磁盘使用
df -h

# 网络连接
netstat -tulpn
```

#### 7.2.2 应用监控

```bash
# 查看进程
ps aux | grep llm-api

# 查看端口占用
lsof -i :8080
```

### 7.3 告警配置

建议使用以下工具进行监控告警：
- Prometheus + Grafana
- Datadog
- New Relic
- Sentry (错误追踪)

## 8. 安全配置

### 8.1 防火墙配置

```bash
# 使用UFW
sudo ufw allow 22/tcp    # SSH
sudo ufw allow 80/tcp    # HTTP
sudo ufw allow 443/tcp   # HTTPS
sudo ufw enable

# 使用firewalld
sudo firewall-cmd --permanent --add-service=http
sudo firewall-cmd --permanent --add-service=https
sudo firewall-cmd --reload
```

### 8.2 API密钥管理

```bash
# 设置正确的文件权限
chmod 600 /etc/llm-api-manager/.env
chown llm-api:llm-api /etc/llm-api-manager/.env
```

### 8.3 SSL/TLS配置

```bash
# 使用强加密套件
# 编辑 /etc/nginx/nginx.conf
ssl_protocols TLSv1.2 TLSv1.3;
ssl_ciphers HIGH:!aNULL:!MD5;
ssl_prefer_server_ciphers on;
```

## 9. 性能优化

### 9.1 后端优化

```go
// 调整并发控制
// 在 main.go 中添加
runtime.GOMAXPROCS(runtime.NumCPU())

// 配置数据库连接池
// 在 repository.go 中调整
sqlDB, _ := db.DB()
sqlDB.SetMaxOpenConns(100)
sqlDB.SetMaxIdleConns(10)
sqlDB.SetConnMaxLifetime(time.Hour)
```

### 9.2 前端优化

```bash
# 启用生产构建
npm run build

# 分析打包大小
npm run build -- --report

# 优化图片
# 使用 WebP 格式
# 压缩图片
```

### 9.3 Nginx优化

```nginx
# 启用缓存
proxy_cache_path /var/cache/nginx levels=1:2 keys_zone=my_cache:10m max_size=1g;

location /api {
    proxy_cache my_cache;
    proxy_cache_valid 200 5m;
    proxy_cache_use_stale error timeout updating;
}
```

## 10. 常见问题

### 10.1 后端无法启动

**问题**: 后端服务启动失败

**解决方案**:
```bash
# 检查日志
sudo journalctl -u llm-api -n 50

# 检查端口占用
sudo lsof -i :8080

# 检查文件权限
ls -la /var/lib/llm-api-manager
```

### 10.2 数据库连接失败

**问题**: 无法连接到数据库

**解决方案**:
```bash
# 检查数据库文件
ls -la /var/lib/llm-api-manager/data/llm-api.db

# 检查权限
chmod 644 /var/lib/llm-api-manager/data/llm-api.db

# 检查磁盘空间
df -h
```

### 10.3 前端无法连接后端

**问题**: 前端显示连接错误

**解决方案**:
```bash
# 检查后端服务
curl http://localhost:8080/health

# 检查Nginx配置
sudo nginx -t

# 检查防火墙
sudo ufw status
```

### 10.4 代理连接失败

**问题**: 使用代理的渠道无法连接

**解决方案**:
```bash
# 测试代理连接
curl -x http://proxy.example.com:8080 http://example.com

# 检查代理地址格式
# 确保使用正确的协议前缀
http://proxy.example.com:8080
socks5://proxy.example.com:1080
```

## 11. 更新和升级

### 11.1 更新应用

```bash
# 停止服务
sudo systemctl stop llm-api

# 备份数据
cp /var/lib/llm-api-manager/data/llm-api.db /var/lib/llm-api-manager/backups/llm-api-backup.db

# 更新代码
git pull origin main

# 重新编译
cd backend
go build -o /usr/local/bin/llm-api-server cmd/main.go

# 启动服务
sudo systemctl start llm-api
```

### 11.2 回滚

```bash
# 停止服务
sudo systemctl stop llm-api

# 恢复数据
cp /var/lib/llm-api-manager/backups/llm-api-backup.db /var/lib/llm-api-manager/data/llm-api.db

# 恢复代码
git checkout <previous-commit>

# 重新编译和启动
```

## 12. 维护任务

### 12.1 定期维护清单

- [ ] 每日备份数据库
- [ ] 每周检查日志文件
- [ ] 每月更新系统补丁
- [ ] 每季度审查安全配置
- [ ] 监控磁盘空间使用
- [ ] 检查SSL证书有效期

### 12.2 清理任务

```bash
# 清理旧日志
sudo find /var/log -name "*.log" -mtime +30 -delete

# 清理Docker镜像
docker image prune -a

# 清理Nginx缓存
sudo rm -rf /var/cache/nginx/*
```

## 13. 联系支持

如果遇到问题，请：

1. 查看本文档的常见问题部分
2. 检查应用日志
3. 在GitHub上提交Issue
4. 联系技术支持团队

---

**文档版本**: v1.0  
**最后更新**: 2026-01-31  
**维护者**: LLM API Manager Team
