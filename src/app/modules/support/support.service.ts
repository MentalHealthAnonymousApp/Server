import { StatusCodes } from 'http-status-codes';
import { JwtPayload } from 'jsonwebtoken';
import { PipelineStage, Types } from 'mongoose';
import AppError from '../../error/appError';
import { appEventEmitter } from '../../events/eventEmitter';
import { User } from '../user/user.model';
import { ENUM_SUPPORT_STATUS, SUPPORT_SOURCES, SUPPORT_STATUSES } from './support.enum';
import { TSupportSource, TSupportStatus } from './support.interface';
import { Support } from './support.model';

const pickEnum = <T extends string>(value: unknown, allowed: readonly T[]): T | undefined =>
    typeof value === 'string' && (allowed as readonly string[]).includes(value) ? (value as T) : undefined;

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const assertObjectId = (id: string) => {
    if (!Types.ObjectId.isValid(id)) throw new AppError(StatusCodes.BAD_REQUEST, 'Invalid support ticket id');
};

const announce = (ticket: { _id: Types.ObjectId; source: TSupportSource; contactReason: string }) => {
    appEventEmitter.emit('support:created', {
        supportId: ticket._id.toString(),
        source: ticket.source,
        contactReason: ticket.contactReason,
    });
};

/** Public website contact form. */
const createContactMessage = async (payload: {
    name: string;
    email: string;
    inquiryType: string;
    message: string;
}) => {
    const ticket = await Support.create({
        source: 'website',
        name: payload.name,
        email: payload.email,
        contactReason: payload.inquiryType,
        message: payload.message,
    });
    announce(ticket);
    return { id: ticket._id };
};

/** Signed-in app user. Name and email are copied so admins can reply. */
const createSupport = async (userData: JwtPayload, payload: { contactReason: string; message: string }) => {
    const account = await User.findById(userData.id).select('name email').lean<{ name?: string; email?: string }>();
    const ticket = await Support.create({
        user: userData.id,
        source: 'app',
        name: account?.name,
        email: account?.email ?? userData.email,
        contactReason: payload.contactReason,
        message: payload.message,
    });
    announce(ticket);
    return ticket;
};

const getAllSupport = async (query: Record<string, unknown>) => {
    const page = Math.max(1, Math.floor(Number(query.page)) || 1);
    const limit = Math.min(100, Math.max(1, Math.floor(Number(query.limit)) || 10));
    const searchTerm = typeof query.searchTerm === 'string' ? query.searchTerm.trim().slice(0, 100) : '';

    const match: Record<string, unknown> = {};
    const status = pickEnum(query.status, SUPPORT_STATUSES);
    const source = pickEnum(query.source, SUPPORT_SOURCES);
    if (status) match.status = status;
    if (source) match.source = source;
    if (searchTerm) {
        const regex = new RegExp(escapeRegex(searchTerm), 'i');
        match.$or = [{ name: regex }, { email: regex }, { contactReason: regex }, { message: regex }];
    }

    const pipeline: PipelineStage[] = [
        { $match: match },
        { $sort: { createdAt: -1, _id: -1 } },
        {
            $facet: {
                result: [
                    { $skip: (page - 1) * limit },
                    { $limit: limit },
                    {
                        $lookup: {
                            from: 'users',
                            localField: 'resolvedBy',
                            foreignField: '_id',
                            pipeline: [{ $project: { name: 1 } }],
                            as: 'resolvedBy',
                        },
                    },
                    { $addFields: { resolvedBy: { $arrayElemAt: ['$resolvedBy', 0] } } },
                ],
                totalCount: [{ $count: 'total' }],
            },
        },
    ];

    const [aggregate] = await Support.aggregate(pipeline);
    const total: number = aggregate?.totalCount?.[0]?.total ?? 0;

    return {
        meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
        result: aggregate?.result ?? [],
    };
};

const getSupportStats = async () => {
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [stats] = await Support.aggregate([
        {
            $group: {
                _id: null,
                total: { $sum: 1 },
                open: { $sum: { $cond: [{ $eq: ['$status', ENUM_SUPPORT_STATUS.TODO] }, 1, 0] } },
                resolved: { $sum: { $cond: [{ $eq: ['$status', ENUM_SUPPORT_STATUS.RESOLVED] }, 1, 0] } },
                lastSevenDays: { $sum: { $cond: [{ $gte: ['$createdAt', weekAgo] }, 1, 0] } },
            },
        },
    ]);
    return {
        total: stats?.total ?? 0,
        open: stats?.open ?? 0,
        resolved: stats?.resolved ?? 0,
        lastSevenDays: stats?.lastSevenDays ?? 0,
    };
};

const updateStatus = async (id: string, payload: { status: TSupportStatus; adminNote?: string }, adminId: string) => {
    assertObjectId(id);
    const resolving = payload.status === ENUM_SUPPORT_STATUS.RESOLVED;

    const update: Record<string, unknown> = resolving
        ? { $set: { status: payload.status, resolvedAt: new Date(), resolvedBy: adminId } }
        : { $set: { status: payload.status }, $unset: { resolvedAt: 1, resolvedBy: 1 } };
    if (payload.adminNote !== undefined) {
        (update.$set as Record<string, unknown>).adminNote = payload.adminNote;
    }

    const ticket = await Support.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    if (!ticket) throw new AppError(StatusCodes.NOT_FOUND, 'Support ticket not found');
    return ticket;
};

const getSingle = async (id: string) => {
    assertObjectId(id);
    const ticket = await Support.findById(id).populate('resolvedBy', 'name').lean();
    if (!ticket) throw new AppError(StatusCodes.NOT_FOUND, 'Support ticket not found');
    return ticket;
};

const SupportService = {
    createContactMessage,
    createSupport,
    getAllSupport,
    getSupportStats,
    updateStatus,
    getSingle,
};

export default SupportService;
