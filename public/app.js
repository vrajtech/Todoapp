const listEl = document.getElementById('list');
const emptyEl = document.getElementById('empty');
const summaryEl = document.getElementById('summary');
const formEl = document.getElementById('add-form');
const inputEl = document.getElementById('new-todo');
const filtersEl = document.getElementById('filters');
const clearEl = document.getElementById('clear-done');

let todos = [];
let filter = 'all';

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: options.body ? { 'content-type': 'application/json' } : undefined,
  });

  if (response.status === 204) return null;

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    throw new Error(data?.error ?? `Request failed (${response.status})`);
  }

  return data;
}

function visibleTodos() {
  if (filter === 'active') return todos.filter((todo) => !todo.completed);
  if (filter === 'done') return todos.filter((todo) => todo.completed);
  return todos;
}

function render() {
  const visible = visibleTodos();
  const done = todos.filter((todo) => todo.completed).length;

  listEl.replaceChildren(...visible.map(renderItem));

  emptyEl.hidden = visible.length > 0;
  emptyEl.textContent = todos.length === 0
    ? 'Nothing here yet. Add something above.'
    : 'Nothing matches this filter.';

  summaryEl.textContent = `${done} of ${todos.length} done`;
  clearEl.disabled = done === 0;
}

function renderItem(todo) {
  const item = document.createElement('li');
  item.className = todo.completed ? 'item is-done' : 'item';

  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  checkbox.checked = todo.completed;
  checkbox.setAttribute('aria-label', todo.title);
  checkbox.addEventListener('change', () => toggle(todo, checkbox));

  const title = document.createElement('p');
  title.className = 'item__title';
  title.textContent = todo.title;

  const remove = document.createElement('button');
  remove.type = 'button';
  remove.className = 'item__delete';
  remove.textContent = '\u00d7';
  remove.setAttribute('aria-label', `Delete "${todo.title}"`);
  remove.addEventListener('click', () => deleteTodo(todo));

  item.append(checkbox, title, remove);
  return item;
}

function replaceTodo(updated) {
  todos = todos.map((todo) => (todo.id === updated.id ? updated : todo));
  render();
}

async function toggle(todo, checkbox) {
  checkbox.disabled = true;
  try {
    const updated = await api(`/api/todos/${todo.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ completed: checkbox.checked }),
    });
    replaceTodo(updated);
  } catch (error) {
    checkbox.checked = !checkbox.checked;
    console.error(error);
  } finally {
    checkbox.disabled = false;
  }
}

async function deleteTodo(todo) {
  try {
    await api(`/api/todos/${todo.id}`, { method: 'DELETE' });
    todos = todos.filter((item) => item.id !== todo.id);
    render();
  } catch (error) {
    console.error(error);
  }
}

async function load() {
  try {
    todos = await api('/api/todos');
    render();
  } catch (error) {
    summaryEl.textContent = 'Could not load todos';
    console.error(error);
  }
}

formEl.addEventListener('submit', async (event) => {
  event.preventDefault();
  const title = inputEl.value.trim();
  if (!title) {
    inputEl.focus();
    return;
  }

  try {
    const todo = await api('/api/todos', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
    todos = [todo, ...todos];
    inputEl.value = '';
    render();
    inputEl.focus();
  } catch (error) {
    console.error(error);
  }
});

filtersEl.addEventListener('click', (event) => {
  const button = event.target.closest('button[data-filter]');
  if (!button) return;

  filter = button.dataset.filter;
  for (const candidate of filtersEl.querySelectorAll('button')) {
    candidate.classList.toggle('is-active', candidate === button);
  }
  render();
});

clearEl.addEventListener('click', async () => {
  try {
    await api('/api/todos/completed', { method: 'DELETE' });
    todos = todos.filter((todo) => !todo.completed);
    render();
  } catch (error) {
    console.error(error);
  }
});

load();
