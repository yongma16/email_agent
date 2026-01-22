# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR, TypeScript, and some ESLint rules.

## Features

- ⚡️ Vite - Fast build tool and dev server
- ⚛️ React 19 - Latest React with Hooks
- 📘 TypeScript - Type-safe development
- 🔥 Hot Module Replacement (HMR)
- 🎨 ESLint - Code linting

## Getting Started

### Install Dependencies

```bash
npm install
```

### Environment Configuration

创建 `.env` 文件并配置 Dify API Key:

```bash
# 复制示例文件
cp .env.example .env

# 编辑 .env 文件，填入你的 Dify API Key
VITE_DIFY_API_KEY=your-dify-api-key-here
```

> 获取 API Key: 登录 [Dify 平台](https://dify.ai/)，在设置中获取你的 API Key

### Development

```bash
npm run dev
```

The app will be available at:
- Local: `http://localhost:5173`
- Network: `http://<your-ip>:5173` (accessible from other devices on the same network)

To find your IP address:
- Windows: Run `ipconfig` in Command Prompt and look for "IPv4 Address"
- Mac/Linux: Run `ifconfig` or `ip addr` in Terminal

### CORS 说明

前端直接调用 Dify API 可能会遇到 CORS 跨域问题。如果遇到 CORS 错误，可以：
1. 使用浏览器扩展（如 CORS Unblock）临时解决
2. 配置 Vite 代理（见 `vite.config.ts` 中的注释）
3. 使用后端代理（推荐生产环境使用）

### Build

```bash
npm run build
```

### Preview Production Build

```bash
npm run preview
```

## Project Structure

```
web/
├── src/
│   ├── App.tsx          # Main App component
│   ├── main.tsx         # Application entry point
│   ├── vite-env.d.ts    # Vite type definitions
│   └── assets/          # Static assets
├── public/              # Public assets
├── index.html           # HTML template
├── vite.config.ts       # Vite configuration
├── tsconfig.json        # TypeScript configuration
└── package.json         # Dependencies and scripts
```

## TypeScript

This project uses TypeScript for type safety. The configuration is in `tsconfig.json` with strict mode enabled.

## ESLint

ESLint is configured with React-specific rules. Run linting with:

```bash
npm run lint
```
