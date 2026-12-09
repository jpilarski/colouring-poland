import express from 'express';
import { apiLimiter } from '../common/rateLimiters';
import searchController from './searchController';

const router = express.Router();

router.get('/', apiLimiter, searchController.searchLocations);

export default router;
