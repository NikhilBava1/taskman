import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

const TASKS_FILE = path.join(process.cwd(), "tasks.json");

interface TaskComment {
  id: string;
  text: string;
  createdAt: string;
}

interface Task {
  id: string;
  title: string;
  description: string;
  completed: boolean;
  priority: string;
  status: string;
  dueDate: string;
  assigneeName: string;
  comments?: TaskComment[];
}

function readTasks(): Task[] {
  try {
    const data = fs.readFileSync(TASKS_FILE, "utf8");
    return JSON.parse(data);
  } catch (err) {
    console.error("Error reading tasks file:", err);
    return [];
  }
}

function writeTasks(tasks: Task[]): void {
  try {
    fs.writeFileSync(TASKS_FILE, JSON.stringify(tasks, null, 2), "utf8");
  } catch (err) {
    console.error("Error writing to tasks file:", err);
  }
}

export default function handler(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const { method, query, body } = req;
  const { id, commentId } = query;

  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: "Task ID is required" });
  }

  if (method === 'POST') {
    const { text } = body;

    if (!text || typeof text !== "string" || !text.trim()) {
      return res.status(400).json({ error: "Comment text is required and must be a string" });
    }

    const tasks = readTasks();
    const taskIndex = tasks.findIndex((t) => t.id === id);

    if (taskIndex === -1) {
      return res.status(404).json({ error: `Task with ID ${id} not found` });
    }

    const newComment: TaskComment = {
      id: uuidv4(),
      text: text.trim(),
      createdAt: new Date().toISOString()
    };

    if (!tasks[taskIndex].comments) {
      tasks[taskIndex].comments = [];
    }

    tasks[taskIndex].comments!.push(newComment);
    writeTasks(tasks);

    res.status(201).json({ comment: newComment, task: tasks[taskIndex] });
  } else if (method === 'DELETE' && commentId) {
    const tasks = readTasks();
    const taskIndex = tasks.findIndex((t) => t.id === id);

    if (taskIndex === -1) {
      return res.status(404).json({ error: `Task with ID ${id} not found` });
    }

    const task = tasks[taskIndex];
    if (task.comments) {
      const commentIndex = task.comments.findIndex((c) => c.id === commentId);
      if (commentIndex !== -1) {
        task.comments.splice(commentIndex, 1);
        writeTasks(tasks);
        return res.status(200).json({ success: true, task });
      }
    }

    res.status(404).json({ error: "Comment not found" });
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
