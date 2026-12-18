import { Router } from 'express';
import {
  handleGetProfile,
  handlePatchProfile,
} from '../controllers/profileController.js';

const router = Router();

router.get('/', handleGetProfile);
router.patch('/', handlePatchProfile);

export default router;
