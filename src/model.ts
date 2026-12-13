export type Priority = 'high' | 'medium' | 'low';
export type View = 'today' | 'all' | 'upcoming' | 'completed' | 'list' | 'date';
export type Task = {
  id: string;
  title: string;
  description: string;
  list: string;
  date: string;
  time: string;
  priority: Priority;
  completed: boolean;
  reminder: boolean;
  notified?: boolean;
};
export type TaskList = { id: string; name: string; color: string };

export const STORAGE_KEY = 'remindly.tasks.v1';
export const LISTS_KEY = 'remindly.lists.v1';
export const PROFILE_KEY = 'remindly.profile.v1';

export const defaultLists: TaskList[] = [
  { id: 'work', name: 'Work', color: '#a88bfa' },
  { id: 'personal', name: 'Personal', color: '#54d2a4' },
  { id: 'learning', name: 'Learning', color: '#f4bc6b' },
  { id: 'shopping', name: 'Shopping', color: '#f48db0' },
];

export function dateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function fromKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function offsetDate(days: number, base = new Date()): string {
  const date = new Date(base);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function dateLabel(key: string, now = new Date()): string {
  if (!key) return 'No date';
  if (key === dateKey(now)) return 'Today';
  if (key === offsetDate(1, now)) return 'Tomorrow';
  if (key === offsetDate(-1, now)) return 'Yesterday';
  return fromKey(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatTime(time: string): string {
  if (!time) return '';
  const [hour, minute] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour >= 12 ? 'PM' : 'AM'}`;
}

export function isOverdue(task: Task, now = new Date()): boolean {
  if (task.completed || !task.date) return false;
  if (task.date < dateKey(now)) return true;
  if (task.date !== dateKey(now) || !task.time) return false;
  return new Date(`${task.date}T${task.time}:00`).getTime() < now.getTime();
}

export function dueTimestamp(task: Task): number | null {
  if (!task.date || !task.time) return null;
  return new Date(`${task.date}T${task.time}:00`).getTime();
}

export function inToday(task: Task, now = new Date()): boolean {
  return task.date === dateKey(now) || isOverdue(task, now);
}

export function sortTasks(tasks: Task[], sort: string): Task[] {
  const priorityRank = { high: 0, medium: 1, low: 2 };
  return [...tasks].sort((a, b) => {
    if (sort === 'priority') return priorityRank[a.priority] - priorityRank[b.priority] || a.title.localeCompare(b.title);
    if (sort === 'alphabetical') return a.title.localeCompare(b.title);
    const aDate = a.date || '9999';
    const bDate = b.date || '9999';
    return aDate.localeCompare(bDate) || (a.time || '99:99').localeCompare(b.time || '99:99');
  });
}

export function getTasks(view: View, tasks: Task[], listId: string, selectedDate: string, now = new Date()): Task[] {
  switch (view) {
    case 'today': return tasks.filter(task => inToday(task, now));
    case 'upcoming': return tasks.filter(task => !task.completed && task.date > dateKey(now));
    case 'completed': return tasks.filter(task => task.completed);
    case 'list': return tasks.filter(task => task.list === listId);
    case 'date': return tasks.filter(task => task.date === selectedDate);
    default: return tasks;
  }
}

export function createId(): string {
  return globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function seedTasks(now = new Date()): Task[] {
  const today = dateKey(now);
  const task = (id: string, title: string, list: string, date: string, time: string, priority: Priority, completed = false, reminder = true, description = ''): Task => ({ id, title, list, date, time, priority, completed, reminder, description });
  return [
    task('demo-1', 'Send the project proposal', 'work', offsetDate(-1, now), '17:00', 'high', false, true, 'Finalize the scope and share the proposal with the client.'),
    task('demo-2', 'Design the dashboard wireframes', 'work', today, '10:00', 'high', false, true, 'Explore a few directions for the new dashboard.'),
    task('demo-3', 'Read 20 pages of Atomic Habits', 'personal', today, '12:30', 'low', false, false, 'Make a little time for a good book.'),
    task('demo-4', 'Review pull requests', 'work', today, '14:00', 'medium', false, true, 'Check the open pull requests and leave feedback.'),
    task('demo-5', 'Go for a 30-minute walk', 'personal', offsetDate(3, now), '17:30', 'low', false, true, 'Step away from the screen and get some fresh air.'),
    task('demo-6', 'Plan the week ahead', 'personal', today, '08:00', 'medium', true, false),
    task('demo-7', 'Morning workout', 'personal', today, '07:00', 'low', true, false),
    task('demo-8', 'Check emails', 'work', today, '09:00', 'low', true, false),
    task('demo-9', 'Finish the React course', 'learning', offsetDate(1, now), '11:00', 'medium', false, true, 'Finish the last module and complete the practice project.'),
    task('demo-10', 'Buy groceries', 'shopping', offsetDate(1, now), '18:00', 'low', false, false),
    task('demo-11', 'Team catch-up', 'work', offsetDate(2, now), '09:30', 'medium', false, true),
    task('demo-12', 'Book a dentist appointment', 'personal', offsetDate(4, now), '10:00', 'low', false, false),
  ];
}

export function readStored<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

export function writeStored(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}
