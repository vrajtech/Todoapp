import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TodoStore } from '../store.js';

async function withStore(run) {
  const dir = await mkdtemp(join(tmpdir(), 'todos-'));
  const file = join(dir, 'todos.json');
  try {
    return await run(new TodoStore(file), file);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

test('starts with an empty list when the file is missing', async () => {
  await withStore(async (store) => {
    assert.deepEqual(await store.list(), []);
  });
});

test('adds todos newest first and gives each a unique id', async () => {
  await withStore(async (store) => {
    const first = await store.add('Write the plan');
    const second = await store.add('  Build the app  ');

    const todos = await store.list();
    assert.equal(todos.length, 2);
    assert.deepEqual(todos.map((todo) => todo.title), ['Build the app', 'Write the plan']);
    assert.notEqual(first.id, second.id);
    assert.equal(first.completed, false);
    assert.ok(Date.parse(first.createdAt));
  });
});

test('rejects empty and non-string titles', async () => {
  await withStore(async (store) => {
    await assert.rejects(store.add('   '), /must not be empty/);
    await assert.rejects(store.add(undefined), /must be a string/);
    await assert.rejects(store.add('x'.repeat(201)), /200 characters/);
  });
});

test('renames a todo', async () => {
  await withStore(async (store) => {
    const todo = await store.add('old name');
    const updated = await store.update(todo.id, { title: 'new name' });
    assert.equal(updated.title, 'new name');
  });
});

test('toggles completion and validates the value', async () => {
  await withStore(async (store) => {
    const todo = await store.add('ship it');
    const done = await store.update(todo.id, { completed: true });
    assert.equal(done.completed, true);

    await assert.rejects(store.update(todo.id, { completed: 'yes' }), /must be a boolean/);
    const [stored] = await store.list();
    assert.equal(stored.completed, true);
  });
});

test('removes a todo', async () => {
  await withStore(async (store) => {
    const todo = await store.add('temporary');
    await store.remove(todo.id);
    assert.deepEqual(await store.list(), []);
  });
});

test('unknown ids raise a 404-style error', async () => {
  await withStore(async (store) => {
    await assert.rejects(store.update('nope', { completed: true }), (error) => error.status === 404);
    await assert.rejects(store.remove('nope'), (error) => error.status === 404);
  });
});

test('clearCompleted removes only finished todos', async () => {
  await withStore(async (store) => {
    const keep = await store.add('keep me');
    const drop = await store.add('drop me');
    await store.update(drop.id, { completed: true });

    const removed = await store.clearCompleted();
    const todos = await store.list();

    assert.equal(removed, 1);
    assert.deepEqual(todos.map((todo) => todo.id), [keep.id]);
  });
});

test('persists todos across store instances', async () => {
  await withStore(async (store, file) => {
    const todo = await store.add('survives a restart');
    await store.update(todo.id, { completed: true });

    const reopened = await new TodoStore(file);
    const [restored] = await reopened.list();

    assert.equal(restored.id, todo.id);
    assert.equal(restored.title, 'survives a restart');
    assert.equal(restored.completed, true);

    const raw = JSON.parse(await readFile(file, 'utf8'));
    assert.equal(raw.length, 1);
  });
});
