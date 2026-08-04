# Project Startup Guide

This document explains how to start the project locally.

## Prerequisites

Before you begin, make sure the following are installed on your machine:

- Node.js
- npm
- MongoDB connection access

## 1. Install Server Dependencies

Open a terminal and navigate to the server folder:

```bash
cd server
npm install
```

Create a `.env` file in the `server` directory with the required environment variables:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

## 2. Start the Backend

From the `server` folder, run:

```bash
npm run dev
```

The backend will start on:

```text
http://localhost:5000
```

## 3. Install Client Dependencies

Open a second terminal and navigate to the client folder:

```bash
cd client
npm install
```

## 4. Start the Frontend

From the `client` folder, run:

```bash
npm run dev
```

The frontend will start on:

```text
http://localhost:5173
```

## 5. Access the Application

Once both services are running, open the following URL in your browser:

```text
http://localhost:5173
```
