import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, FormEvent, ReactNode } from 'react';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Clock3, Flag, Folder, Plus, Sparkles, X } from 'lucide-react';
import { dateKey, fromKey, offsetDate } from './model';
import type { Priority, Task, TaskList } from './model';

export function Dialog({ title, description, children, onClose, wide = false }: { title: string; description?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      const element = ref.current?.querySelector<HTMLElement>('[data-autofocus], input, select, textarea, button');
      element?.focus();
    }, 30);
    const handle = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
      if (event.key !== 'Tab' || !ref.current) return;
      const elements = [...ref.current.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex="0"]')];
      if (!elements.length) return;
      if (event.shiftKey && document.activeElement === elements[0]) { event.preventDefault(); elements[elements.length - 1].focus(); }
      if (!event.shiftKey && document.activeElement === elements[elements.length - 1]) { event.preventDefault(); elements[0].focus(); }
    };
    document.addEventListener('keydown', handle);
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handle);
      document.body.style.overflow = oldOverflow;
      previous?.focus();
    };
  }, [onClose]);
  return <div className="dialog-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <div ref={ref} className={`dialog${wide ? ' dialog-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title" aria-describedby={description ? 'dialog-description' : undefined}>
      <div className="dialog-header"><div><h2 id="dialog-title">{title}</h2>{description && <p id="dialog-description">{description}</p>}</div><button type="button" className="icon-button close-button" aria-label="Close dialog" onClick={onClose}><X size={21}/></button></div>
      {children}
    </div>
  </div>;
}

export function TaskForm({ task, lists, defaultList, defaultDate, onSave, onClose }: { task?: Task; lists: TaskList[]; defaultList: string; defaultDate: string; onSave: (task: Omit<Task, 'id'>) => void; onClose: () => void }) {
  const [title, setTitle] = useState(task?.title || '');
  const [description, setDescription] = useState(task?.description || '');
  const [list, setList] = useState(task?.list || defaultList || lists[0]?.id || '');
  const [date, setDate] = useState(task?.date ?? defaultDate);
  const [time, setTime] = useState(task?.time || '');
  const [priority, setPriority] = useState<Priority>(task?.priority || 'medium');
  const [reminder, setReminder] = useState(task?.reminder ?? true);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    onSave({ title: title.trim(), description: description.trim(), list, date, time, priority, reminder, completed: task?.completed || false, notified: task && task.date === date && task.time === time ? task.notified : false });
  };
  return <Dialog title={task ? 'Edit task' : 'Create a task'} description={task ? 'A little change can make a big difference.' : 'Make a little more room for what matters.'} onClose={onClose} wide>
    <form onSubmit={submit} className="task-form">
      <label className="field-label" htmlFor="task-title">Task name <span>*</span></label>
      <input id="task-title" data-autofocus className="form-input task-title-input" placeholder="What would you like to get done?" value={title} onChange={event => setTitle(event.target.value)} maxLength={160} required />
      <label className="field-label" htmlFor="task-description">Description <span className="optional">optional</span></label>
      <textarea id="task-description" className="form-input" placeholder="Add a little more detail..." value={description} onChange={event => setDescription(event.target.value)} rows={3} maxLength={1000} />
      <div className="form-grid">
        <div><label className="field-label" htmlFor="task-date"><CalendarDays size={15}/> Due date</label><input id="task-date" className="form-input" type="date" value={date} onChange={event => setDate(event.target.value)} /></div>
        <div><label className="field-label" htmlFor="task-time"><Clock3 size={15}/> Time <span className="optional">optional</span></label><input id="task-time" className="form-input" type="time" value={time} onChange={event => setTime(event.target.value)} /></div>
        <div><label className="field-label" htmlFor="task-list"><Folder size={15}/> List</label><select id="task-list" className="form-input" value={list} onChange={event => setList(event.target.value)}>{lists.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></div>
        <div><label className="field-label" htmlFor="task-priority"><Flag size={15}/> Priority</label><select id="task-priority" className="form-input" value={priority} onChange={event => setPriority(event.target.value as Priority)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select></div>
      </div>
      <label className="reminder-option"><span className="reminder-option-icon"><Bell size={20}/></span><span><strong>Remind me</strong><small>{date && time ? 'Get a notification when it’s time.' : 'Add a date and time to get notified.'}</small></span><input type="checkbox" checked={reminder} onChange={event => setReminder(event.target.checked)} aria-label="Remind me"/><span className={`switch ${reminder ? 'switch-on' : ''}`} aria-hidden="true"><span/></span></label>
      <div className="dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Plus size={18}/>{task ? 'Save changes' : 'Create task'}</button></div>
    </form>
  </Dialog>;
}

const colors = ['#a88bfa', '#54d2a4', '#f4bc6b', '#f48db0', '#68a9ff', '#f28080'];

export function ListForm({ onSave, onClose }: { onSave: (name: string, color: string) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(colors[0]);
  return <Dialog title="Create a list" description="A little organization goes a long way." onClose={onClose}>
    <form className="task-form" onSubmit={event => { event.preventDefault(); if (name.trim()) onSave(name.trim(), color); }}>
      <label className="field-label" htmlFor="list-name">List name <span>*</span></label><input id="list-name" data-autofocus className="form-input" value={name} onChange={event => setName(event.target.value)} placeholder="e.g. Side projects" maxLength={30} required />
      <span className="field-label color-label">Color</span><div className="color-options">{colors.map(item => <button type="button" key={item} aria-label={`Choose ${item}`} aria-pressed={item === color} className={`color-option${item === color ? ' color-selected' : ''}`} style={{ '--swatch': item } as CSSProperties} onClick={() => setColor(item)}>{item === color && <Sparkles size={17}/>}</button>)}</div>
      <div className="dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Plus size={18}/>Create list</button></div>
    </form>
  </Dialog>;
}

const weekdays = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function Calendar({ now, tasks, selectedDate, onSelect, onToday }: { now: Date; tasks: Task[]; selectedDate: string; onSelect: (date: string) => void; onToday: () => void }) {
  const [month, setMonth] = useState(new Date(now.getFullYear(), now.getMonth(), 1));
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const offset = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const days = new Date(year, monthIndex + 1, 0).getDate();
  const cells = Math.ceil((offset + days) / 7) * 7;
  const today = dateKey(now);
  const datesWithTasks = new Set(tasks.filter(task => !task.completed && task.date).map(task => task.date));
  const changeMonth = (amount: number) => setMonth(new Date(year, monthIndex + amount, 1));
  return <section className="card calendar-card" aria-label="Calendar">
    <div className="card-heading"><h2>{month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}</h2><div className="calendar-controls"><button className="icon-button" type="button" aria-label="Previous month" onClick={() => changeMonth(-1)}><ChevronLeft size={18}/></button><button className="icon-button" type="button" aria-label="Next month" onClick={() => changeMonth(1)}><ChevronRight size={18}/></button></div></div>
    <div className="calendar-grid"><div className="calendar-weekdays">{weekdays.map((day, index) => <span key={index}>{day}</span>)}</div><div className="calendar-days">{Array.from({ length: cells }, (_, index) => {
      const day = index - offset + 1;
      if (day < 1 || day > days) return <span className="calendar-empty" key={index}/>;
      const key = dateKey(new Date(year, monthIndex, day));
      return <button type="button" key={index} aria-label={fromKey(key).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })} aria-pressed={selectedDate === key} className={`calendar-day${key === today ? ' calendar-today' : ''}${key === selectedDate ? ' calendar-selected' : ''}`} onClick={() => onSelect(key)}><span>{day}</span>{datesWithTasks.has(key) && <i/>}</button>;
    })}</div></div>
    <button type="button" className="calendar-footer" onClick={() => { setMonth(new Date(now.getFullYear(), now.getMonth(), 1)); onToday(); }}><span><i/> Today</span><span>Go to today <ChevronRight size={14}/></span></button>
  </section>;
}

export function SettingsForm({ name, notifications, onSave, onNotifications, onClose }: { name: string; notifications: string; onSave: (name: string) => void; onNotifications: () => void; onClose: () => void }) {
  const [value, setValue] = useState(name);
  return <Dialog title="Make it yours" description="A few little things to make Remindly feel like you." onClose={onClose}>
    <form className="task-form" onSubmit={event => { event.preventDefault(); if (value.trim()) onSave(value.trim()); }}>
      <label className="field-label" htmlFor="profile-name">Your name</label><input id="profile-name" data-autofocus className="form-input" value={value} onChange={event => setValue(event.target.value)} maxLength={45} required />
      <div className="settings-notification"><div><strong>Browser notifications</strong><p>{notifications === 'granted' ? 'Notifications are enabled on this device.' : 'Get a gentle nudge when a task is due.'}</p></div><button type="button" className="secondary-button" onClick={onNotifications}>{notifications === 'granted' ? 'Enabled' : 'Enable'}</button></div>
      <p className="settings-note">Your tasks are stored in this browser. Browser reminders work while Remindly is open.</p>
      <div className="dialog-actions"><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button">Save changes</button></div>
    </form>
  </Dialog>;
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  return <Dialog title="A little help goes a long way." description="Get around Remindly without lifting a finger from your keyboard." onClose={onClose}>
    <div className="shortcuts"><div><span>Create a new task</span><kbd>N</kbd></div><div><span>Search your tasks</span><kbd>/</kbd></div><div><span>Show keyboard shortcuts</span><kbd>?</kbd></div><div><span>Close a menu or dialog</span><kbd>Esc</kbd></div></div>
    <div className="dialog-actions"><button type="button" className="primary-button" onClick={onClose}>Got it!</button></div>
  </Dialog>;
}

export function getUpcomingLabel(key: string): string {
  if (key === offsetDate(1)) return 'Tomorrow';
  if (key === dateKey()) return 'Today';
  return fromKey(key).toLocaleDateString('en-US', { weekday: 'long' });
}
