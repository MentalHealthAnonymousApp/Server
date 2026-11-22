import { z } from 'zod';
import { CONTACT_INQUIRY_TYPES, SUPPORT_STATUSES } from './support.enum';

const message = z
    .string({ required_error: 'Please write a message' })
    .trim()
    .min(20, 'A little more detail helps us route this correctly (20+ characters).')
    .max(5000, 'Please keep your message under 5000 characters.');

/** Public website contact form (no account needed). */
const contactValidationSchema = z.object({
    body: z.object({
        name: z.string({ required_error: 'Please tell us your name' }).trim().min(1).max(100),
        email: z.string({ required_error: 'Please enter your email' }).trim().email('Enter a valid email address').max(254),
        inquiryType: z.enum(CONTACT_INQUIRY_TYPES, { required_error: 'Please choose a topic' }),
        message,
    }),
});

/** Signed-in app user. */
const createSupportValidationSchema = z.object({
    body: z.object({
        contactReason: z.string({ required_error: 'Please choose a reason' }).trim().min(1).max(100),
        message,
    }),
});

const updateStatusValidationSchema = z.object({
    body: z.object({
        status: z.enum(SUPPORT_STATUSES, { required_error: 'Status is required' }),
        adminNote: z.string().trim().max(1000).optional(),
    }),
});

const SupportValidations = {
    contactValidationSchema,
    createSupportValidationSchema,
    updateStatusValidationSchema,
};

export default SupportValidations;
