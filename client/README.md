# SyncText

SyncText is a real-time text-sharing application that allows multiple people to collaborate in a shared room.

Live app: https://synctext.vercel.app/

## Features

- Create rooms with unique access keys.
- Join rooms using an access key.
- Edit shared text in real time.
- Automatic saving of room content.
- Copy room keys and text.
- Clear shared text.
- Delete rooms manually.
- No account or login required.

## Technology Stack

**Frontend**
- React
- Vite
- Socket.IO Client

**Backend**
- Node.js
- Express.js
- Socket.IO

**Database**
- PostgreSQL
- Neon

## Local Development

### Frontend

```bash
cd client
npm install
npm run dev
```

### Backend

```bash
cd server
npm install
npm run dev
```

## Environment Variables

Create a `.env` file inside the server directory:

```env
DATABASE_URL=your_neon_postgresql_connection_string
```

Never publish your database credentials.

## Project Status

Under development.

## License

MIT
