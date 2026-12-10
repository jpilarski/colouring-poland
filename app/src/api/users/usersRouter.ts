import express from 'express';
import { passwordResetLimiter } from '../common/rateLimiters';
import userController from './userController';

const router = express.Router();

router.post('/register-email', passwordResetLimiter, userController.requestRegistrationEmail);
router.post('/verify-registration-token', userController.verifyRegistrationToken);
router.post('/complete-registration', passwordResetLimiter, userController.completeRegistration);

router.route('/me')
    .get(userController.getCurrentUser)
    .delete(userController.deleteCurrentUser);

router.get('/me/export', userController.exportCurrentUserData);
router.post('/me/logout-all', userController.logoutAllDevices);
router.delete('/me/api-key', userController.revokeApiKey);
router.put('/me/password', passwordResetLimiter, userController.changeCurrentUserPassword);

router.put('/password', passwordResetLimiter, userController.resetPassword);

export default router;
