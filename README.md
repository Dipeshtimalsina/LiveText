# SyncText

**Share text instantly. Collaborate in real time.**

Live app: https://synctext.vercel.app/

SyncText is a real-time text-sharing application that allows multiple people to collaborate in a shared room from different devices.

## Features

- Create rooms with unique access keys.
- Join rooms using an access key.
- Edit shared text in real time.
- Automatic saving of room content.
- Copy room keys and shared text.
- Clear shared text.
- Delete rooms manually.
- No account or login required.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express.js |
| Real-time communication | Socket.IO |
| Database | PostgreSQL, Neon |

## Project Structure

```text
LiveText/
├── client/
│   ├── public/
│   └── src/
│       ├── services/
│       ├── App.jsx
│       ├── App.css
│       └── index.css
├── server/
│   ├── db.js
│   ├── schema.sql
│   └── server.js
├── .gitignore
└── README.md
```

## Getting Started

### 1. Clone the repository

```bash
git clone YOUR_REPOSITORY_URL
cd LiveText
```

### 2. Install backend dependencies

```bash
cd server
npm install
```

Create a `.env` file inside `server`:

```env
DATABASE_URL=your_neon_postgresql_connection_string
```

### 3. Start the backend

```bash
npm run dev
```

### 4. Install and start the frontend

Open another terminal:

```bash
cd client
npm install
npm run dev
```

## Project Status

Under development.

## Security

Room access keys provide access to shared content. Do not use SyncText rooms to share confidential information.

Never commit database credentials or `.env` files.

## License

MIT
