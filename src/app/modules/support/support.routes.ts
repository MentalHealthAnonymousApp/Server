import express from 'express';
import rateLimit from 'express-rate-limit';
import auth from '../../middlewares/auth';
import validateRequest from '../../middlewares/validateRequest';
import { USER_ROLE } from '../user/user.constant';
import SupportController from './support.controller';
import SupportValidations from './support.validation';

const router = express.Router();
const adminOnly = auth(USER_ROLE.admin, USER_ROLE.superAdmin);

const contactLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 5,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: 'Too many messages from this network. Please try again in an hour.' },
});

// Public: website contact form (no account needed)
router.post(
    '/contact',
    contactLimiter,
    validateRequest(SupportValidations.contactValidationSchema),
    SupportController.createContactMessage
);

// Signed-in app user
router.post(
    '/create',
    auth(USER_ROLE.user),
    validateRequest(SupportValidations.createSupportValidationSchema),
    SupportController.createSupport
);

// Admin dashboard
router.get('/get-all', adminOnly, SupportController.getAllSupport);
router.get('/stats', adminOnly, SupportController.getSupportStats);
router.patch(
    '/update-status/:id',
    adminOnly,
    validateRequest(SupportValidations.updateStatusValidationSchema),
    SupportController.updateStatus
);
router.get('/get-single/:id', adminOnly, SupportController.getSingle);

export const supportRoutes = router;
