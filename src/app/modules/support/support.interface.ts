import { Types } from 'mongoose';
import { ENUM_SUPPORT_STATUS, SUPPORT_SOURCES } from './support.enum';

export type TSupportStatus = (typeof ENUM_SUPPORT_STATUS)[keyof typeof ENUM_SUPPORT_STATUS];
export type TSupportSource = (typeof SUPPORT_SOURCES)[number];

export interface ISupport {
  /** Set for tickets from signed-in app users; absent for website contact-form messages. */
  user?: Types.ObjectId;
  source: TSupportSource;
  /** Who to reply to. Snapshot at submission time so replies work even if the account changes. */
  name?: string;
  email?: string;
  contactReason: string;
  message: string;
  status: TSupportStatus;
  adminNote?: string;
  resolvedAt?: Date;
  resolvedBy?: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}
