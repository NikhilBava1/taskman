import fs from 'fs';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

type Request = any;
type Response = any;

const TASKS_FILE = path.join(process.cwd(), "tasks.json");

type TaskPriority = "Low" | "Medium" | "High";
type TaskStatus = "Pending" | "In Progress" | "Completed" | "Launched";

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
  priority: TaskPriority;
  status: TaskStatus;
  dueDate: string;
  assigneeName: string;
  comments?: TaskComment[];
}

function readTasks(): Task[] {
  try {
    const data = fs.readFileSync(TASKS_FILE, "utf8");
    const parsed: any[] = JSON.parse(data);
    return parsed.map((t: any) => {
      const priority = (t.priority === "Low" || t.priority === "Medium" || t.priority === "High") ? t.priority : "Medium";
      const completed = typeof t.completed === "boolean" ? t.completed : false;

      let status = t.status;
      if (!status || !["Pending", "In Progress", "Completed", "Launched"].includes(status)) {
        status = completed ? "Completed" : "Pending";
      }

      const formattedDueDate = t.dueDate || new Date().toISOString().slice(0, 10);
      const assigneeName = t.assigneeName || "Alex Rivera";

      return {
        id: t.id,
        title: t.title || "Untitled Task",
        description: t.description || "",
        completed: status === "Completed" || status === "Launched",
        priority,
        status,
        dueDate: formattedDueDate,
        assigneeName,
        comments: Array.isArray(t.comments) ? t.comments : []
      };
    });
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
  // Enable CORS
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,OPTIONS,PATCH,DELETE,POST,PUT');
  res.setHeader('Access-Control-Allow-Headers', 'X-CSRF-Token, X-Requested-With, Accept, Accept-Version, Content-Length, Content-MD5, Content-Type, Date, X-Api-Version');

  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }

  const { method, query, body } = req;
  const { id } = query;

  if (method === 'GET') {
    const tasks = readTasks();
    res.status(200).json(tasks);
  } else if (method === 'POST') {
    const { title, description, priority, status, dueDate, assigneeName } = body;

    if (!title || typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ error: "Title is required and must be a string" });
    }

    let taskPriority: TaskPriority = "Medium";
    if (priority === "Low" || priority === "Medium" || priority === "High") {
      taskPriority = priority;
    }

    let taskStatus: TaskStatus = "Pending";
    if (status === "Pending" || status === "In Progress" || status === "Completed" || status === "Launched") {
      taskStatus = status;
    }

    const defaultDueDate = dueDate || new Date().toISOString().slice(0, 10);
    const defaultAssignee = assigneeName || "Alex Rivera";

    const tasks = readTasks();
    const newTask: Task = {
      id: uuidv4(),
      title: title.trim(),
      description: typeof description === "string" ? description.trim() : "",
      completed: taskStatus === "Completed" || taskStatus === "Launched",
      priority: taskPriority,
      status: taskStatus,
      dueDate: defaultDueDate,
      assigneeName: defaultAssignee,
    };

    tasks.push(newTask);
    writeTasks(tasks);

    res.status(201).json(newTask);
  } else if (method === 'PUT' && id) {
    const { title, description, completed, priority, status, dueDate, assigneeName } = body;

    const tasks = readTasks();
    const taskIndex = tasks.findIndex((t) => t.id === id);

    if (taskIndex === -1) {
      return res.status(404).json({ error: `Task with ID ${id} not found` });
    }

    const updatedTask = { ...tasks[taskIndex] };

    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({ error: "Title must be a non-empty string" });
      }
      updatedTask.title = title.trim();
    }

    if (description !== undefined) {
      updatedTask.description = typeof description === "string" ? description.trim() : "";
    }

    if (status !== undefined) {
      if (["Pending", "In Progress", "Completed", "Launched"].includes(status)) {
        updatedTask.status = status;
        updatedTask.completed = status === "Completed" || status === "Launched";
      } else {
        return res.status(400).json({ error: "Status must be 'Pending', 'In Progress', 'Completed', or 'Launched'" });
      }
    } else if (completed !== undefined) {
      updatedTask.completed = !!completed;
      if (updatedTask.completed) {
        if (updatedTask.status === "Pending" || updatedTask.status === "In Progress") {
          updatedTask.status = "Completed";
        }
      } else {
        if (updatedTask.status === "Completed" || updatedTask.status === "Launched") {
          updatedTask.status = "Pending";
        }
      }
    }

    if (priority !== undefined) {
      if (priority === "Low" || priority === "Medium" || priority === "High") {
        updatedTask.priority = priority;
      } else {
        return res.status(400).json({ error: "Priority must be 'Low', 'Medium', or 'High'" });
      }
    }

    if (dueDate !== undefined) {
      updatedTask.dueDate = String(dueDate);
    }

    if (assigneeName !== undefined) {
      updatedTask.assigneeName = String(assigneeName);
    }

    tasks[taskIndex] = updatedTask;
    writeTasks(tasks);

    res.status(200).json(updatedTask);
  } else if (method === 'DELETE' && id) {
    const tasks = readTasks();
    const taskIndex = tasks.findIndex((t) => t.id === id);

    if (taskIndex === -1) {
      return res.status(404).json({ error: `Task with ID ${id} not found` });
    }

    tasks.splice(taskIndex, 1);
    writeTasks(tasks);

    res.status(200).json({ success: true, message: "Task deleted successfully", id });
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}
