import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { TodoStore } from './store.js';

const root = dirname(fileURLToPath(import.meta.url));
const dataFile = process.env.TODO_FILE ?? join(root, 'data', 'todos.json');
const port = Number(process.env.PORT ?? 3000);

const store = new TodoStore(dataFile);
const app = express();

const route = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);

app.use(express.json());
app.use(express.static(join(root, 'public')));

app.get('/api/todos', route(async (_req, res) => {
  res.json(await store.list());
}));

app.post('/api/todos', route(async (req, res) => {
  const todo = await store.add(req.body?.title);
  res.status(201).json(todo);
}));

app.patch('/api/todos/:id', route(async (req, res) => {
  const todo = await store.update(req.params.id, req.body ?? {});
  res.json(todo);
}));

app.delete('/api/todos/completed', route(async (_req, res) => {
  const removed = await store.clearCompleted();
  res.json({ removed });
}));

app.delete('/api/todos/:id', route(async (req, res) => {
  await store.remove(req.params.id);
  res.status(204).end();
}));

app.use((error, _req, res, _next) => {
  if (error.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'request body is not valid JSON' });
    return;
  }

  const status = error.status ?? 500;
  if (status >= 500) console.error(error);
  res.status(status).json({ error: error.message });
});

app.listen(port, () => {
  console.log(`Todos running at http://localhost:${port}`);
  console.log(`Storing todos in ${dataFile}`);
});
