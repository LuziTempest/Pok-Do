import { mainList, type StateMap } from './engine.ts';
import type { Occurrence, Todo } from './types.ts';

/** Pengingat yang berlaku pada satu tanggal, untuk to-do yang belum selesai. */
export function remindersOn(todos: Todo[], states: StateMap, day: string): { o: Occurrence; time: string }[] {
	return mainList(todos.filter((t) => t.reminders.length), states, { date: day, time: '00:00' }, 1)
		.filter((o) => o.group === 'today' && (o.status === 'todo' || o.status === 'progress'))
		.flatMap((o) => o.todo.reminders.filter((time) => !o.deadlineAt || `${day}T${time}` <= o.deadlineAt).map((time) => ({ o, time })));
}
