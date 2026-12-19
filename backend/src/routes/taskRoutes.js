import { Router } from 'express';
import {
  handleCreateTask,
  handleDeleteTask,
  handleGetTask,
  handleListTasks,
  handlePatchTaskStatus,
  handleUpdateTask,
} from '../controllers/taskController.js';

const router = Router();

router.get('/', handleListTasks);
router.get('/:id', handleGetTask);
router.post('/', handleCreateTask);
router.put('/:id', handleUpdateTask);
router.patch('/:id/status', handlePatchTaskStatus);
router.delete('/:id', handleDeleteTask);

export default router;
