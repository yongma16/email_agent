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
