import { describe, expect, it } from 'vitest';
import { dateKey, dateLabel, formatTime, getTasks, inToday, isOverdue, offsetDate, seedTasks, sortTasks } from './model';

const now = new Date(2026, 11, 13, 12, 0);

describe('task dates and reminders', () => {
  it('formats local dates without shifting time zones', () => {
    expect(dateKey(now)).toBe('2026-12-13');
    expect(offsetDate(1, now)).toBe('2026-12-14');
    expect(dateLabel('2026-12-13', now)).toBe('Today');
    expect(dateLabel('2026-12-12', now)).toBe('Yesterday');
    expect(formatTime('17:30')).toBe('5:30 PM');
  });

  it('includes overdue tasks in today but not completed past tasks', () => {
    const tasks = seedTasks(now);
    expect(inToday(tasks[0], now)).toBe(true);
    expect(isOverdue(tasks[0], now)).toBe(true);
    expect(isOverdue({ ...tasks[0], completed: true }, now)).toBe(false);
    expect(isOverdue({ ...tasks[1], time: '13:00' }, now)).toBe(false);
    expect(getTasks('today', tasks, '', '', now)).toHaveLength(7);
  });

  it('filters upcoming and completed tasks', () => {
    const tasks = seedTasks(now);
    expect(getTasks('upcoming', tasks, '', '', now)).toHaveLength(5);
    expect(getTasks('completed', tasks, '', '', now)).toHaveLength(3);
    expect(getTasks('list', tasks, 'learning', '', now)).toHaveLength(1);
  });

  it('sorts by priority and title', () => {
    const tasks = seedTasks(now);
    expect(sortTasks(tasks, 'priority')[0].priority).toBe('high');
    expect(sortTasks(tasks, 'alphabetical')[0].title).toBe('Book a dentist appointment');
  });
});
