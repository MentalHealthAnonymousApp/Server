import { appEventEmitter } from '../eventEmitter';
import NotificationService from '../../modules/notification/notification.services';
import {
    ENUM_NOTIFICATION_TYPE,
    NOTIFICATION_ACTION,
    NOTIFICATION_ENTITY,
} from '../../modules/notification/notification.enum';
import { errorLogger } from '../../shared/logger';

// support:created → admins see a new contact-form message or app support ticket
appEventEmitter.on(
    'support:created',
    (payload: { supportId: string; source: 'website' | 'app'; contactReason: string }) => {
        NotificationService.sendNotification({
            receiver: 'admin',
            title: payload.source === 'website' ? 'New Contact Form Message' : 'New Support Request',
            message: `A new '${payload.contactReason}' message is waiting in the support inbox.`,
            type: ENUM_NOTIFICATION_TYPE.SUPPORT,
            entity: NOTIFICATION_ENTITY.SUPPORT,
            action: NOTIFICATION_ACTION.VIEW,
            entityId: payload.supportId,
        }).catch((error: unknown) => errorLogger.error('Notification for support:created failed', error));
    }
);
