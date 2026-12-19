import { Router } from 'express';
import {
  handleDeleteSubtask,
  handlePatchSubtask,
} from '../controllers/subtaskController.js';

const router = Router();

router.patch('/:id', handlePatchSubtask);
router.delete('/:id', handleDeleteSubtask);

export default router;
