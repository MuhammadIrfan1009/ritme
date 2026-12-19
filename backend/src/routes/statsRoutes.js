import { Router } from 'express';
import { handleGetStats } from '../controllers/statsController.js';

const router = Router();

router.get('/', handleGetStats);

export default router;
