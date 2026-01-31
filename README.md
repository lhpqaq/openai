# LLM API Manager

一个轻量级、跨平台的大模型 API 管理工具。支持 OpenAI、Anthropic 及自定义渠道，提供统一的 API 接口分发、负载均衡和 API Key 管理功能。

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Platform](https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-lightgrey.svg)

## ✨ 主要特性

*   **多渠道管理**: 支持 OpenAI、Anthropic 和自定义 BaseURL 的服务商。
*   **统一接口**: 提供兼容 OpenAI 格式的统一 API (`/v1/chat/completions`)，无缝对接现有应用。
*   **模型映射**: 支持将请求的模型（如 `gpt-4`）重定向到特定渠道的特定模型（如 `gpt-4-turbo`）。
*   **API Key 管理**: 创建分发用的 API Key，支持额度限制和用量统计。
*   **自动发现**: 支持自动从渠道获取可用模型列表，并支持批量导入。
*   **跨平台客户端**: 提供基于 Electron 的原生桌面客户端（macOS/Windows/Linux），同时也支持纯 Web 部署。
*   **数据持久化**: 数据库自动存储于系统标准配置目录，确保 Web 版和客户端数据互通。

## 🛠️ 技术栈

*   **前端**: React, Tailwind CSS, Lucide Icons, Vite
*   **后端**: Go (Golang), Gin, GORM, SQLite
*   **桌面端**: Electron

## 🚀 快速开始

### 前置要求

*   Go 1.21+
*   Node.js 18+
*   NPM

### 开发模式

你可以通过以下两种方式运行应用进行开发：

#### 1. 桌面客户端开发模式 (推荐)

这是最方便的方式，会同时启动后端服务并打开一个原生的桌面窗口：

```bash
# 在项目根目录执行
npm run electron:dev
```

#### 2. Web 浏览器开发模式

如果你更喜欢在浏览器中调试，可以分别启动后端和前端：

**启动后端 API:**
```bash
cd backend
go run cmd/main.go
```

**启动前端 (新终端):**
```bash
# 在项目根目录执行
npm run dev
```
访问: `http://localhost:5173`

### 📦 构建与部署

#### 1. 构建桌面客户端 (macOS/Windows/Linux)

将应用打包成一个独立的可执行文件（如 macOS 的 `.dmg` 或 `.app`）：

```bash
# 在项目根目录执行
npm run electron:build
```
*   **构建产物**: 位于 `release/` 目录下。
*   **运行**: 构建完成后，双击 `release/` 中的安装包（如 `LLM API Manager-1.0.0.dmg`）进行安装，或直接打开 `mac-arm64/` 目录下的 `.app` 文件即可。

#### 2. 纯 Web 服务器部署

1.  **编译前端**:
    ```bash
    npm run build
    ```
2.  **编译后端**:
    ```bash
    cd backend
    go build -o llm-api-manager cmd/main.go
    ```
3.  **运行**:
    后端会自动检测并服务 `dist/` 目录下的静态文件。
    ```bash
    ./backend/llm-api-manager
    ```
    访问 `http://localhost:8080` 即可在网页端使用。

## 📂 数据存储位置

为了保证数据的一致性，应用使用系统标准的配置目录存储 SQLite 数据库 (`llm-api.db`)。

*   **macOS**: `~/Library/Application Support/llm-api-manager/llm-api.db`
*   **Windows**: `%APPDATA%\llm-api-manager\llm-api.db`
*   **Linux**: `~/.config/llm-api-manager/llm-api.db`

你可以随时备份此文件以保存你的配置。

## 🤝 贡献

欢迎提交 Issue 或 Pull Request 来帮助改进这个项目！

## 📄 开源协议

MIT License
