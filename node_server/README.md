# Email Agent Server

Node.js server for the Email Agent application.

## Installation

```bash
npm install
```

## Configuration

Copy `.env.example` to `.env` and configure your environment variables:

```bash
cp .env.example .env
```

## Running the Server

### Development mode (with auto-reload)
```bash
npm run dev
```

### Production mode
```bash
npm start
```

The server will start on `http://localhost:3000` (or the port specified in `.env`).

## API Endpoints

- `GET /` - Server status
- `GET /health` - Health check endpoint
- `GET /api/test` - Test API endpoint

## Project Structure

```
node_server/
├── server.js          # Main server file
├── routes/            # API routes
│   └── api.js        # API routes
├── .env.example      # Environment variables template
├── .gitignore        # Git ignore file
└── package.json      # Dependencies and scripts
```
