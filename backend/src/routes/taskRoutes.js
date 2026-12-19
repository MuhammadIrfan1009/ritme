import { Router } from 'express';
import {
  handleCreateTask,
  handleDeleteTask,
  handleGetTask,
  handleListTasks,
  handlePatchTaskStatus,
  handleUpdateTask,
} from '../controllers/taskController.js';
import { handleCreateSubtasks } from '../controllers/subtaskController.js';

const router = Router();

router.get('/', handleListTasks);
router.get('/:id', handleGetTask);
router.post('/', handleCreateTask);
router.put('/:id', handleUpdateTask);
router.patch('/:id/status', handlePatchTaskStatus);
router.delete('/:id', handleDeleteTask);
router.post('/:id/subtasks', handleCreateSubtasks);

export default router;
