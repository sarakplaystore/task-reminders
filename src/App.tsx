import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { ArrowDownWideNarrow, ArrowRight, Bell, BellRing, CalendarDays, Check, CheckCheck, ChevronDown, ChevronRight, CircleCheck, Clock3, Ellipsis, Flag, Folder, HelpCircle, Inbox, LayoutGrid, ListTodo, Menu, Pencil, Plus, Search, Settings, SlidersHorizontal, Sparkles, Sun, Trash2, TrendingUp, X } from 'lucide-react';
import { Calendar, HelpDialog, ListForm, SettingsForm, TaskForm, getUpcomingLabel } from './components';
import { LISTS_KEY, PROFILE_KEY, STORAGE_KEY, createId, dateKey, dateLabel, defaultLists, dueTimestamp, formatTime, fromKey, getTasks, inToday, isOverdue, offsetDate, readStored, seedTasks, sortTasks, writeStored } from './model';
import type { Priority, Task, TaskList, View } from './model';

type Tab = 'all' | 'pending' | 'completed';
type DialogState = { type: 'task'; task?: Task } | { type: 'list' } | { type: 'settings' } | { type: 'help' } | null;
type Toast = { message: string; undo?: () => void } | null;

const priorityLabels: Record<Priority, string> = { high: 'High', medium: 'Medium', low: 'Low' };
const sortLabels: Record<string, string> = { due: 'Due date', priority: 'Priority', alphabetical: 'Alphabetical' };

function readTasks(): Task[] {
  const stored = readStored<Task[] | null>(STORAGE_KEY, null);
  return Array.isArray(stored) ? stored : seedTasks();
}

function readLists(): TaskList[] {
  const stored = readStored<TaskList[] | null>(LISTS_KEY, null);
  return Array.isArray(stored) && stored.length ? stored : defaultLists;
}

function App() {
  const [tasks, setTasks] = useState<Task[]>(readTasks);
  const [lists, setLists] = useState<TaskList[]>(readLists);
  const [profile, setProfile] = useState(() => readStored(PROFILE_KEY, 'Alex Morgan'));
  const [view, setView] = useState<View>('today');
  const [activeList, setActiveList] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('due');
  const [priorityFilter, setPriorityFilter] = useState<Priority | 'all'>('all');
  const [onlyOverdue, setOnlyOverdue] = useState(false);
  const [showCompleted, setShowCompleted] = useState(true);
  const [menu, setMenu] = useState<string | null>(null);
  const [dialog, setDialog] = useState<DialogState>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [now, setNow] = useState(new Date());
  const [permission, setPermission] = useState(() => typeof Notification === 'undefined' ? 'unsupported' : Notification.permission);
  const searchRef = useRef<HTMLInputElement>(null);
  const notifiedRef = useRef(new Set<string>());
  const closeDialog = useCallback(() => setDialog(null), []);

  useEffect(() => { if (!writeStored(STORAGE_KEY, tasks)) setToast({ message: 'Browser storage is unavailable; changes will not survive a refresh.' }); }, [tasks]);
  useEffect(() => { writeStored(LISTS_KEY, lists); }, [lists]);
  useEffect(() => { writeStored(PROFILE_KEY, profile); }, [profile]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 5000);
    return () => window.clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    const close = (event: MouseEvent) => { if (!(event.target as HTMLElement).closest('[data-menu-root]')) setMenu(null); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, []);
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement).tagName;
      if (event.key === 'Escape') { setMenu(null); setMobileOpen(false); }
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag) || (event.target as HTMLElement).isContentEditable || dialog) return;
      if (event.key === '/') { event.preventDefault(); searchRef.current?.focus(); }
      if (event.key.toLowerCase() === 'n' && !event.ctrlKey && !event.metaKey && !event.altKey) { event.preventDefault(); setDialog({ type: 'task' }); }
      if (event.key === '?') { event.preventDefault(); setDialog({ type: 'help' }); }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [dialog]);
  useEffect(() => {
    const currentTime = now.getTime();
    const due = tasks.filter(task => {
      const timestamp = dueTimestamp(task);
      return task.reminder && !task.completed && !task.notified && !notifiedRef.current.has(task.id) && timestamp !== null && timestamp <= currentTime && timestamp > currentTime - 60000;
    });
    if (!due.length) return;
    due.forEach(task => {
      notifiedRef.current.add(task.id);
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try { new Notification('A little reminder from Remindly', { body: task.title, icon: '/favicon.svg', tag: task.id }); } catch { /* In-app reminders remain available. */ }
      }
    });
    setToast({ message: `It’s time for: ${due[0].title}` });
    setTasks(current => current.map(task => due.some(item => item.id === task.id) ? { ...task, notified: true } : task));
  }, [now, tasks]);

  const todayTasks = tasks.filter(task => inToday(task, now));
  const completedToday = todayTasks.filter(task => task.completed).length;
  const pendingToday = todayTasks.length - completedToday;
  const overdueTasks = tasks.filter(task => isOverdue(task, now));
  const upcomingTasks = sortTasks(tasks.filter(task => !task.completed && task.date > dateKey(now)), 'due');
  const allPending = tasks.filter(task => !task.completed).length;
  const progress = todayTasks.length ? Math.round(completedToday / todayTasks.length * 100) : 0;
  const list = lists.find(item => item.id === activeList);
  const viewTitle = view === 'today' ? 'Today' : view === 'all' ? 'All tasks' : view === 'upcoming' ? 'Upcoming' : view === 'completed' ? 'Completed' : view === 'list' ? list?.name || 'List' : selectedDate ? fromKey(selectedDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }) : 'Calendar';
  const viewSubtitle = view === 'today' ? 'Let’s make room for what matters.' : view === 'all' ? 'Everything on your mind, all in one place.' : view === 'upcoming' ? 'A little planning goes a long way.' : view === 'completed' ? 'Look at everything you’ve made happen!' : view === 'list' ? 'Good things happen one little task at a time.' : 'Make a little time for what matters.';

  const baseTasks = useMemo(() => query.trim() ? tasks : getTasks(view, tasks, activeList, selectedDate, now), [view, tasks, activeList, selectedDate, now, query]);
  const filteredTasks = useMemo(() => baseTasks.filter(task => {
    if (tab === 'pending' && task.completed) return false;
    if (tab === 'completed' && !task.completed) return false;
    if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false;
    if (onlyOverdue && !isOverdue(task, now)) return false;
    if (query.trim()) {
      const term = query.trim().toLowerCase();
      const listName = lists.find(item => item.id === task.list)?.name || '';
      if (!`${task.title} ${task.description} ${listName}`.toLowerCase().includes(term)) return false;
    }
    return true;
  }), [baseTasks, tab, priorityFilter, onlyOverdue, query, lists, now]);
  const sortedTasks = sortTasks(filteredTasks, sort);
  const completedVisible = sortedTasks.filter(task => task.completed);
  const pendingVisible = sortedTasks.filter(task => !task.completed);
  const groups: { key: string; title: string; tasks: Task[]; tone?: string; collapsible?: boolean }[] = [];
  if (view === 'today' && !query.trim()) {
    const overdue = pendingVisible.filter(task => isOverdue(task, now));
    const today = pendingVisible.filter(task => !isOverdue(task, now));
    if (overdue.length) groups.push({ key: 'overdue', title: 'Overdue', tasks: overdue, tone: 'overdue' });
    if (today.length) groups.push({ key: 'today', title: 'Today', tasks: today });
  } else if (view === 'upcoming' && sort === 'due' && !query.trim()) {
    [...new Set(pendingVisible.map(task => task.date))].forEach(date => groups.push({ key: date || 'no-date', title: date ? dateLabel(date, now) : 'No date', tasks: pendingVisible.filter(task => task.date === date) }));
  } else if (pendingVisible.length) groups.push({ key: 'pending', title: query.trim() ? 'Matching tasks' : view === 'all' ? 'To do' : view === 'list' ? 'To do' : 'Tasks', tasks: pendingVisible });
  if (completedVisible.length) groups.push({ key: 'completed', title: 'Completed', tasks: completedVisible, tone: 'completed', collapsible: tab !== 'completed' });

  const navigate = (next: View, listId = '', date = '') => {
    setView(next); setActiveList(listId); setSelectedDate(date); setTab('all'); setQuery(''); setPriorityFilter('all'); setOnlyOverdue(false); setShowCompleted(true); setMobileOpen(false); setMenu(null);
  };
  const newTask = () => { setMenu(null); setDialog({ type: 'task' }); };
  const toggleTask = (task: Task) => {
    setTasks(current => current.map(item => item.id === task.id ? { ...item, completed: !item.completed } : item));
    setToast({ message: task.completed ? 'Task moved back to pending.' : 'One less thing to do. Nice work! ✨' });
  };
  const deleteTask = (task: Task) => {
    setTasks(current => current.filter(item => item.id !== task.id));
    setMenu(null);
    setToast({ message: 'Task deleted.', undo: () => setTasks(current => current.some(item => item.id === task.id) ? current : [...current, task]) });
  };
  const saveTask = (data: Omit<Task, 'id'>) => {
    if (dialog?.type !== 'task') return;
    if (dialog.task) setTasks(current => current.map(item => item.id === dialog.task!.id ? { ...item, ...data } : item));
    else setTasks(current => [...current, { ...data, id: createId() }]);
    setToast({ message: dialog.task ? 'Task updated.' : 'Task added. You’ve got this! ✨' });
    setDialog(null);
  };
  const requestNotifications = async () => {
    if (typeof Notification === 'undefined') { setToast({ message: 'This browser doesn’t support desktop notifications.' }); return; }
    if (Notification.permission === 'granted') { setPermission('granted'); setToast({ message: 'Browser notifications are already enabled.' }); return; }
    try {
      const result = await Notification.requestPermission();
      setPermission(result);
      setToast({ message: result === 'granted' ? 'Notifications enabled. We’ll give you a gentle nudge!' : result === 'denied' ? 'Notifications are blocked. You can enable them in your browser settings.' : 'You can enable notifications whenever you’re ready.' });
    } catch { setToast({ message: 'Notifications could not be enabled in this browser.' }); }
  };
  const initials = profile.trim().split(/\s+/).map((part: string) => part[0]).slice(0, 2).join('').toUpperCase() || 'A';
  const toggleMenu = (value: string) => setMenu(current => current === value ? null : value);
  const defaultDate = view === 'date' && selectedDate ? selectedDate : view === 'upcoming' ? offsetDate(1, now) : dateKey(now);
  const defaultList = view === 'list' ? activeList : lists[0]?.id || '';

  function renderTask(task: Task) {
    const taskList = lists.find(item => item.id === task.list);
    const overdue = isOverdue(task, now);
    const dateText = view === 'today' && !overdue ? formatTime(task.time) : task.date ? `${dateLabel(task.date, now)}${task.time ? `, ${formatTime(task.time)}` : ''}` : 'No date';
    return <div className={`task-row${task.completed ? ' task-completed' : ''}${overdue ? ' task-overdue' : ''}`} key={task.id}>
      <button type="button" className={`task-checkbox${task.completed ? ' checked' : ''}`} aria-label={`${task.completed ? 'Mark incomplete' : 'Complete'}: ${task.title}`} aria-pressed={task.completed} onClick={() => toggleTask(task)}>{task.completed && <Check size={15} strokeWidth={2.8}/>}</button>
      <div className="task-content"><button type="button" className="task-title" onClick={() => { setMenu(null); setDialog({ type: 'task', task }); }}>{task.title}</button><div className="task-meta">{taskList && <span className="list-tag" style={{ '--list-color': taskList.color } as CSSProperties}><i/>{taskList.name}</span>}<span className={`task-date${overdue ? ' overdue-date' : ''}`}><Clock3 size={13}/>{dateText || 'No time'}</span>{task.reminder && !task.completed && <Bell size={13} className="task-bell" aria-label="Reminder enabled"/>}</div></div>
      <span className={`priority priority-${task.priority}`}><i/>{priorityLabels[task.priority]}</span>
      <div className="task-menu-root" data-menu-root><button type="button" className="icon-button task-more" aria-label={`More options for ${task.title}`} aria-expanded={menu === `task:${task.id}`} onClick={() => toggleMenu(`task:${task.id}`)}><Ellipsis size={21}/></button>{menu === `task:${task.id}` && <div className="dropdown task-dropdown"><button type="button" onClick={() => { setMenu(null); setDialog({ type: 'task', task }); }}><Pencil size={16}/>Edit task</button><button type="button" onClick={() => { toggleTask(task); setMenu(null); }}><CircleCheck size={16}/>{task.completed ? 'Mark incomplete' : 'Mark complete'}</button><button type="button" className="danger" onClick={() => deleteTask(task)}><Trash2 size={16}/>Delete task</button></div>}</div>
    </div>;
  }

  return <div className="app-shell">
    {mobileOpen && <button type="button" className="sidebar-scrim" aria-label="Close navigation" onClick={() => setMobileOpen(false)}/>}
    <aside className={`sidebar${mobileOpen ? ' sidebar-open' : ''}`}>
      <button type="button" className="brand" onClick={() => navigate('today')} aria-label="Remindly home"><img src="/favicon.svg" alt=""/><span>remindly<span>.</span></span></button>
      <div className="sidebar-content"><div className="sidebar-section-title">WORKSPACE</div><nav className="main-nav" aria-label="Workspace">
        <button type="button" className={`nav-item${view === 'today' ? ' nav-active' : ''}`} onClick={() => navigate('today')}><Sun size={20}/><span>Today</span><span className="nav-count">{pendingToday}</span></button>
        <button type="button" className={`nav-item${view === 'all' ? ' nav-active' : ''}`} onClick={() => navigate('all')}><LayoutGrid size={19}/><span>All tasks</span><span className="nav-count">{allPending}</span></button>
        <button type="button" className={`nav-item${view === 'upcoming' ? ' nav-active' : ''}`} onClick={() => navigate('upcoming')}><CalendarDays size={19}/><span>Upcoming</span><span className="nav-count">{upcomingTasks.length}</span></button>
        <button type="button" className={`nav-item${view === 'completed' ? ' nav-active' : ''}`} onClick={() => navigate('completed')}><CircleCheck size={19}/><span>Completed</span><span className="nav-count">{tasks.filter(task => task.completed).length}</span></button>
      </nav>
      <div className="sidebar-section-title lists-title"><span>MY LISTS</span><button type="button" className="icon-button" aria-label="Create list" title="Create list" onClick={() => setDialog({ type: 'list' })}><Plus size={18}/></button></div>
      <nav className="lists-nav" aria-label="Task lists">{lists.map(item => <button type="button" key={item.id} className={`nav-item list-nav-item${view === 'list' && activeList === item.id ? ' nav-active' : ''}`} onClick={() => navigate('list', item.id)}><i style={{ '--list-color': item.color } as CSSProperties}/><span>{item.name}</span><span className="nav-count">{tasks.filter(task => task.list === item.id && !task.completed).length}</span></button>)}</nav>
      <button type="button" className="add-list" onClick={() => setDialog({ type: 'list' })}><Plus size={17}/>Create new list</button></div>
      <div className="sidebar-bottom"><div className="tip-card"><div className="tip-icon"><Sparkles size={20}/></div><div><strong>Little things add up.</strong><p>One task at a time, you’re getting there.</p></div><button type="button" onClick={() => setDialog({ type: 'help' })}>Find your flow <ArrowRight size={15}/></button></div><button type="button" className="sidebar-help" onClick={() => setDialog({ type: 'help' })}><HelpCircle size={19}/><span>Help & shortcuts</span><kbd>?</kbd></button><button type="button" className="profile" onClick={() => setDialog({ type: 'settings' })}><span className="avatar">{initials}</span><span><strong>{profile}</strong><small>Personal workspace</small></span><Settings size={18}/></button></div>
    </aside>
    <div className="workspace"><header className="topbar"><div className="breadcrumb"><button type="button" className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu size={23}/></button><LayoutGrid size={18} className="breadcrumb-icon"/><span>Workspace</span><ChevronRight size={15}/><strong>{viewTitle}</strong></div><div className="topbar-actions"><label className="search-box"><Search size={19}/><input ref={searchRef} aria-label="Search tasks" placeholder="Search anything..." value={query} onChange={event => setQuery(event.target.value)}/>{query ? <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="Clear search"><X size={15}/></button> : <kbd>/</kbd>}</label><div className="notification-root" data-menu-root><button type="button" className="icon-button notification-button" aria-label="Notifications" aria-expanded={menu === 'notifications'} onClick={() => toggleMenu('notifications')}><Bell size={22}/>{overdueTasks.length > 0 && <i/>}</button>{menu === 'notifications' && <div className="dropdown notification-dropdown"><div className="dropdown-heading"><div><strong>Notifications</strong><small>A little nudge when you need it.</small></div><BellRing size={21}/></div>{overdueTasks.length ? overdueTasks.slice(0, 3).map(task => <button type="button" className="notification-item" key={task.id} onClick={() => { setMenu(null); setDialog({ type: 'task', task }); }}><span className="notification-item-icon"><Clock3 size={17}/></span><span><strong>{task.title}</strong><small>Overdue · {dateLabel(task.date, now)}</small></span></button>) : <p className="no-notifications">You’re all caught up! 🎉</p>}<button type="button" className="notification-enable" onClick={requestNotifications}><Bell size={16}/>{permission === 'granted' ? 'Browser notifications enabled' : 'Enable browser notifications'}<ChevronRight size={16}/></button></div>}</div><button type="button" className="top-avatar avatar" title="Profile settings" aria-label="Profile settings" onClick={() => setDialog({ type: 'settings' })}>{initials}</button></div></header>
      <main className="main-content"><div className="page-heading"><div><div className="page-eyebrow"><span/> MAKE TODAY COUNT</div><h1>{viewTitle}<span>.</span></h1><p>{viewSubtitle}</p></div><div className="page-actions"><div className="date-root" data-menu-root><button type="button" className="date-button" aria-label="Choose a date" onClick={() => toggleMenu('date')} aria-expanded={menu === 'date'}><CalendarDays size={18}/><span>{now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</span><ChevronDown size={15}/></button>{menu === 'date' && <div className="dropdown date-dropdown"><label htmlFor="jump-date">Jump to a date</label><input id="jump-date" type="date" value={selectedDate || dateKey(now)} onChange={event => { if (event.target.value) navigate('date', '', event.target.value); }}/><button type="button" onClick={() => navigate('today')}>Back to today <ArrowRight size={15}/></button></div>}</div><button type="button" className="primary-button new-task" onClick={newTask}><Plus size={21}/><span>New task</span></button></div></div>
      <section className="stats-grid" aria-label="Task statistics"><button type="button" className={`stat-card${!onlyOverdue && tab === 'all' ? ' stat-current' : ''}`} onClick={() => { if (view !== 'today') navigate('today'); setTab('all'); setOnlyOverdue(false); }}><span className="stat-icon stat-purple"><ListTodo size={23}/></span><span className="stat-content"><span>Total tasks</span><strong>{todayTasks.length}<small>today</small></strong></span><span className="stat-decoration"><TrendingUp size={17}/></span></button><button type="button" className={`stat-card${tab === 'completed' ? ' stat-current' : ''}`} onClick={() => { if (view !== 'today') navigate('today'); setTab('completed'); setOnlyOverdue(false); }}><span className="stat-icon stat-green"><CircleCheck size={23}/></span><span className="stat-content"><span>Completed</span><strong>{completedToday}<small>nice work!</small></strong></span><span className="stat-decoration stat-decoration-green"><CheckCheck size={19}/></span></button><button type="button" className={`stat-card${tab === 'pending' && !onlyOverdue ? ' stat-current' : ''}`} onClick={() => { if (view !== 'today') navigate('today'); setTab('pending'); setOnlyOverdue(false); }}><span className="stat-icon stat-blue"><Clock3 size={23}/></span><span className="stat-content"><span>In progress</span><strong>{pendingToday}<small>you’ve got this</small></strong></span><span className="stat-decoration stat-decoration-blue"><Sparkles size={17}/></span></button><button type="button" className={`stat-card${onlyOverdue ? ' stat-current' : ''}`} onClick={() => { if (view !== 'today') navigate('today'); setTab('pending'); setOnlyOverdue(true); }}><span className="stat-icon stat-orange"><Flag size={23}/></span><span className="stat-content"><span>Overdue</span><strong>{overdueTasks.length}<small>let’s catch up</small></strong></span><span className="stat-decoration stat-decoration-orange"><Clock3 size={18}/></span></button></section>
      <div className="dashboard-grid"><section className="card tasks-card" aria-label="Tasks"><div className="tasks-heading"><div><h2>{query.trim() ? 'Search results' : view === 'today' ? 'Your tasks' : view === 'list' ? `${viewTitle} tasks` : view === 'completed' ? 'Completed tasks' : view === 'upcoming' ? 'What’s coming up' : view === 'date' ? 'Tasks for this day' : 'All your tasks'}</h2><span className="count-pill">{baseTasks.length}</span></div><div className="task-tools"><div className="tool-root" data-menu-root><button type="button" className={`sort-button${menu === 'sort' ? ' tool-active' : ''}`} onClick={() => toggleMenu('sort')} aria-expanded={menu === 'sort'}><ArrowDownWideNarrow size={18}/><span>Sort</span><ChevronDown size={14}/></button>{menu === 'sort' && <div className="dropdown tool-dropdown"><div className="dropdown-label">SORT BY</div>{Object.entries(sortLabels).map(([key, label]) => <button type="button" key={key} className={sort === key ? 'selected-option' : ''} onClick={() => { setSort(key); setMenu(null); }}>{label}{sort === key && <Check size={17}/>}</button>)}</div>}</div><div className="tool-root" data-menu-root><button type="button" className={`icon-button filter-button${priorityFilter !== 'all' || onlyOverdue ? ' tool-active' : ''}`} aria-label="Filter tasks" aria-expanded={menu === 'filter'} onClick={() => toggleMenu('filter')}><SlidersHorizontal size={19}/></button>{menu === 'filter' && <div className="dropdown tool-dropdown"><div className="dropdown-label">PRIORITY</div>{(['all', 'high', 'medium', 'low'] as const).map(value => <button type="button" key={value} className={priorityFilter === value ? 'selected-option' : ''} onClick={() => { setPriorityFilter(value); setOnlyOverdue(false); setMenu(null); }}>{value === 'all' ? 'All priorities' : priorityLabels[value]}{priorityFilter === value && <Check size={17}/>}</button>)}</div>}</div></div></div>
        <div className="task-tabs" role="tablist" aria-label="Task status"><button type="button" role="tab" aria-selected={tab === 'all'} className={tab === 'all' ? 'tab-active' : ''} onClick={() => { setTab('all'); setOnlyOverdue(false); }}>All <span>{baseTasks.length}</span></button><button type="button" role="tab" aria-selected={tab === 'pending'} className={tab === 'pending' ? 'tab-active' : ''} onClick={() => { setTab('pending'); setOnlyOverdue(false); }}>Pending <span>{baseTasks.filter(task => !task.completed).length}</span></button><button type="button" role="tab" aria-selected={tab === 'completed'} className={tab === 'completed' ? 'tab-active' : ''} onClick={() => { setTab('completed'); setOnlyOverdue(false); }}>Completed <span>{baseTasks.filter(task => task.completed).length}</span></button>{onlyOverdue && <button type="button" className="overdue-filter" onClick={() => setOnlyOverdue(false)}>Overdue <X size={13}/></button>}{priorityFilter !== 'all' && <button type="button" className="overdue-filter" onClick={() => setPriorityFilter('all')}>{priorityLabels[priorityFilter]} <X size={13}/></button>}</div>
        <div className="task-groups">{groups.length ? groups.map(group => <div className={`task-group group-${group.tone || 'normal'}`} key={group.key}><div className="group-heading"><button type="button" disabled={!group.collapsible} onClick={() => setShowCompleted(value => !value)}><span>{group.title}</span><span className="group-count">{group.tasks.length}</span>{group.collapsible && <ChevronDown size={15} className={showCompleted ? '' : 'collapsed-chevron'}/>}</button><span>{group.tone === 'overdue' ? 'A little overdue' : group.tone === 'completed' ? 'Look at you go!' : group.key === 'today' ? 'One thing at a time.' : ''}</span></div>{(!group.collapsible || showCompleted) && group.tasks.map(renderTask)}</div>) : <div className="empty-state"><span><Inbox size={30}/></span><h3>{query ? 'No tasks found' : tab === 'completed' ? 'Good things take a little time.' : 'A little breathing room!'}</h3><p>{query ? 'Try a different search or clear your filters.' : tab === 'completed' ? 'Your completed tasks will show up here.' : 'There’s nothing here yet. Add a task to get started.'}</p><button type="button" className="secondary-button" onClick={query ? () => { setQuery(''); setPriorityFilter('all'); setOnlyOverdue(false); } : newTask}>{query ? 'Clear search' : 'Add a task'}</button></div>}</div>
        <button type="button" className="quick-add" onClick={newTask}><span><Plus size={20}/></span><span>Add a new task<span>...</span></span><kbd>N</kbd></button><div className="tasks-footer"><span>{filteredTasks.length} {filteredTasks.length === 1 ? 'task' : 'tasks'} <i/> {completedVisible.length} completed</span><span><CheckCheck size={15}/>All changes saved</span></div>
      </section><aside className="right-rail" aria-label="Daily overview"><section className="card progress-card"><div className="card-heading"><h2>Daily progress</h2><span className="card-icon"><TrendingUp size={19}/></span></div><div className="progress-content"><div className="progress-ring"><svg viewBox="0 0 120 120" aria-hidden="true"><circle className="ring-track" cx="60" cy="60" r="49"/><circle className="ring-fill" cx="60" cy="60" r="49" strokeDasharray="307.88" strokeDashoffset={307.88 * (1 - progress / 100)}/></svg><div><strong>{progress}<span>%</span></strong><small>complete</small></div></div><div className="progress-info"><strong>{completedToday} <span>of {todayTasks.length}</span></strong><p>tasks completed</p><span className="progress-encouragement"><Sparkles size={15}/>{progress >= 100 ? 'You did it!' : progress > 0 ? 'Keep it up!' : 'You’ve got this!'}</span></div></div><div className="progress-footer"><span><i/>Completed</span><span><i/>Remaining</span></div></section>
      <Calendar now={now} tasks={tasks} selectedDate={selectedDate} onSelect={date => navigate('date', '', date)} onToday={() => navigate('today')}/>
      <section className="card upcoming-card"><div className="card-heading"><h2>Coming up</h2><button type="button" className="icon-button" aria-label="View all upcoming tasks" title="View all upcoming tasks" onClick={() => navigate('upcoming')}><ArrowRight size={20}/></button></div>{upcomingTasks.length ? upcomingTasks.slice(0, 2).map(task => { const taskList = lists.find(item => item.id === task.list); return <button type="button" className="upcoming-task" key={task.id} onClick={() => setDialog({ type: 'task', task })}><span className="upcoming-icon" style={{ '--list-color': taskList?.color || '#a88bfa' } as CSSProperties}>{task.list === 'learning' ? <Folder size={19}/> : task.list === 'shopping' ? <ListTodo size={19}/> : <CalendarDays size={19}/>}</span><span><strong>{task.title}</strong><small>{getUpcomingLabel(task.date)}{task.time ? ` · ${formatTime(task.time)}` : ''}</small></span><ChevronRight size={16}/></button>; }) : <p className="no-upcoming">Nothing coming up. Enjoy the quiet!</p>}</section>
      <div className="quote"><Sparkles size={17}/><p>Small steps every day lead to <strong>big things.</strong></p></div></aside></div>
      <footer className="main-footer"><span>Make a little progress. <strong>Make it yours.</strong></span><span>Made for a little more <span>♥</span> in your day.</span></footer></main>
    </div>
    {dialog?.type === 'task' && <TaskForm task={dialog.task} lists={lists} defaultList={defaultList} defaultDate={defaultDate} onSave={saveTask} onClose={closeDialog}/>}
    {dialog?.type === 'list' && <ListForm onClose={closeDialog} onSave={(name, color) => { const id = createId(); setLists(current => [...current, { id, name, color }]); setDialog(null); navigate('list', id); setToast({ message: `“${name}” list created.` }); }}/>} 
    {dialog?.type === 'settings' && <SettingsForm name={profile} notifications={permission} onClose={closeDialog} onNotifications={requestNotifications} onSave={name => { setProfile(name); setDialog(null); setToast({ message: 'Your profile has been updated.' }); }}/>} 
    {dialog?.type === 'help' && <HelpDialog onClose={closeDialog}/>}
    {toast && <div className="toast" role="status"><span className="toast-icon"><Check size={18}/></span><span>{toast.message}</span>{toast.undo && <button type="button" onClick={() => { toast.undo?.(); setToast(null); }}>Undo</button>}<button type="button" className="toast-close" aria-label="Dismiss message" onClick={() => setToast(null)}><X size={18}/></button></div>}
  </div>;
}

export default App;
