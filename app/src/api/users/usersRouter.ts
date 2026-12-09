import express from 'express';
import { passwordResetLimiter } from '../common/rateLimiters';
import userController from './userController';

const router = express.Router();

router.post('/', passwordResetLimiter, userController.createUser);
router.get('/activate', userController.activateUser);

router.route('/me')
    .get(userController.getCurrentUser)
    .delete(userController.deleteCurrentUser);

router.post('/me/logout-all', userController.logoutAllDevices);
router.delete('/me/api-key', userController.revokeApiKey);

router.put('/password', passwordResetLimiter, userController.resetPassword);

export default router;
