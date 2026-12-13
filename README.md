# Todos

A small todo list with a browser UI. Todos are stored in `data/todos.json`.

## Requirements

- Node.js 20 or newer (24+ LTS recommended)

## Run

```bash
npm install
npm start
```

Open <http://localhost:3000>.

For auto-restart while editing the server:

```bash
npm run dev
```

## Test

```bash
npm test
```

## Configuration

| Variable    | Default            | Purpose                       |
| ----------- | ------------------ | ----------------------------- |
| `PORT`      | `3000`             | HTTP port                     |
| `TODO_FILE` | `data/todos.json`  | Where the todo list is stored |

## API

| Method   | Path                  | Body                     | Result             |
| -------- | --------------------- | ------------------------ | ------------------ |
| `GET`    | `/api/todos`          |                          | all todos          |
| `POST`   | `/api/todos`          | `{ "title": "..." }`     | created todo (201) |
| `PATCH`  | `/api/todos/:id`      | `{ "title"?, "completed"? }` | updated todo   |
| `DELETE` | `/api/todos/:id`      |                          | 204, no content    |
| `DELETE` | `/api/todos/completed`|                          | `{ "removed": n }` |

A todo looks like:

```json
{
  "id": "9c8f...",
  "title": "Buy milk",
  "completed": false,
  "createdAt": "2026-12-13T12:00:00.000Z"
}
```

## Layout

```
server.js          Express server and JSON API
store.js           Todo storage (atomic writes to the JSON file)
public/            Browser UI (HTML, CSS, vanilla JS)
test/store.test.js Tests using node:test
data/todos.json    Created on first write
```
