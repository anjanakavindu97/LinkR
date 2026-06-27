# Linkr

A full-stack URL shortener with analytics.

## Running locally

### Backend

1. Install Go 1.22.
2. Start PostgreSQL and create a database: `createdb linkr`.
3. From `backend/`:
   - `go mod download`
   - `go run .`

The backend listens on `http://localhost:8080`.

### Frontend

1. From `frontend/`:
   - `npm install`
   - `npm run dev`

The frontend listens on `http://localhost:3000`.

### Authentication

A simple login endpoint exists for the exercise.

POST `http://localhost:8080/api/login`
Body:
```json
{ "username": "admin", "password": "password" }
```

Use the returned token in the `Authorization: Bearer TOKEN` header.
