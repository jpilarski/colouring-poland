import express from 'express';
import { apiLimiter } from '../common/rateLimiters';
import mapStatsController from './mapStatsController';

const router = express.Router();

router.get('/', apiLimiter, mapStatsController.getMapStats);

export default router;
