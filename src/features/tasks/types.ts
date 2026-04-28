export interface Task {
  id: number;
  parent_id: number | null;
  title: string;
  description: string;
  done: boolean;
  created_at: string;
}

export interface TaskView extends Task {
  children: TaskView[];
  children_count: number;
  done_children: number;
  done_class: string;
  done_js: string;
  parent_list_id: string;
  parent_id_str: string;
}

export function listId(parentId: number | null): string {
  return parentId === null ? "task-list-root" : `task-children-${parentId}`;
}
