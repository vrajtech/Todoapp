import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';

export class ValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

export class NotFoundError extends Error {
  constructor(message) {
    super(message);
    this.status = 404;
  }
}

function normalizeTitle(title) {
  if (typeof title !== 'string') {
    throw new ValidationError('title must be a string');
  }
  const text = title.trim();
  if (!text) {
    throw new ValidationError('title must not be empty');
  }
  if (text.length > 200) {
    throw new ValidationError('title must be 200 characters or fewer');
  }
  return text;
}

export class TodoStore {
  #file;
  #todos = null;
  #pendingWrite = Promise.resolve();

  constructor(file) {
    this.#file = file;
  }

  async #load() {
    if (this.#todos !== null) return this.#todos;

    try {
      const raw = await readFile(this.#file, 'utf8');
      const data = JSON.parse(raw);
      if (!Array.isArray(data)) {
        throw new Error(`${this.#file} does not contain a todo list`);
      }
      this.#todos = data;
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      this.#todos = [];
    }

    return this.#todos;
  }

  #save() {
    // Snapshot now; queue the write so concurrent requests cannot interleave.
    const body = `${JSON.stringify(this.#todos, null, 2)}\n`;

    this.#pendingWrite = this.#pendingWrite.then(async () => {
      await mkdir(dirname(this.#file), { recursive: true });
      const temp = `${this.#file}.${process.pid}.tmp`;
      await writeFile(temp, body, 'utf8');
      await rename(temp, this.#file);
    });

    return this.#pendingWrite;
  }

  async list() {
    const todos = await this.#load();
    return todos.map((todo) => ({ ...todo }));
  }

  async add(title) {
    const todo = {
      id: randomUUID(),
      title: normalizeTitle(title),
      completed: false,
      createdAt: new Date().toISOString(),
    };

    const todos = await this.#load();
    todos.unshift(todo);
    await this.#save();
    return { ...todo };
  }

  async update(id, changes) {
    const todos = await this.#load();
    const todo = todos.find((item) => item.id === id);

    if (!todo) {
      throw new NotFoundError(`no todo with id ${id}`);
    }

    if ('title' in changes) {
      todo.title = normalizeTitle(changes.title);
    }

    if ('completed' in changes) {
      if (typeof changes.completed !== 'boolean') {
        throw new ValidationError('completed must be a boolean');
      }
      todo.completed = changes.completed;
    }

    await this.#save();
    return { ...todo };
  }

  async remove(id) {
    const todos = await this.#load();
    const index = todos.findIndex((item) => item.id === id);

    if (index === -1) {
      throw new NotFoundError(`no todo with id ${id}`);
    }

    const [removed] = todos.splice(index, 1);
    await this.#save();
    return { ...removed };
  }

  async clearCompleted() {
    const todos = await this.#load();
    const remaining = todos.filter((todo) => !todo.completed);
    const removed = todos.length - remaining.length;

    this.#todos = remaining;
    await this.#save();
    return removed;
  }
}
