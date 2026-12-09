import express from 'express';
import { loginLimiter } from '../common/rateLimiters';
import authController from './authController';

const router = express.Router();

router.post('/login', loginLimiter, authController.login);
router.post('/logout', authController.logout);
router.post('/key', authController.generateApiKey);

export default router;
