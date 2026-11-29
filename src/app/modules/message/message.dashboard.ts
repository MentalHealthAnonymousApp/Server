import Message from './message.model';
import Topic from '../topic/topic.model';
import PackagePurchase from '../package_purchase/package_purchase.model';
import { NormalUser } from '../normal_user/normal_user.model';

export const DASHBOARD_RANGES = ['7d', '30d', '90d', '1y'] as const;
export type TDashboardRange = (typeof DASHBOARD_RANGES)[number];

const DAY_MS = 24 * 60 * 60 * 1000;
const RANGE_DAYS: Record<TDashboardRange, number> = { '7d': 7, '30d': 30, '90d': 91, '1y': 365 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const startOfUtcDay = (date: Date) =>
    new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
const dayKey = (date: Date) => date.toISOString().slice(0, 10);

type TBucket = { label: string; start: Date; end: Date };

/** Chart buckets: daily for 7d/30d, weekly for 90d, monthly for 1y (all UTC). */
const buildBuckets = (range: TDashboardRange, now: Date): TBucket[] => {
    const today = startOfUtcDay(now);

    if (range === '1y') {
        return Array.from({ length: 12 }, (_, i) => {
            const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 11 + i, 1));
            const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
            return { label: `${MONTHS[start.getUTCMonth()]} '${String(start.getUTCFullYear()).slice(2)}`, start, end };
        });
    }

    const step = range === '90d' ? 7 : 1;
    const count = range === '90d' ? 13 : RANGE_DAYS[range];
    const firstStart = new Date(today.getTime() - (count * step - 1) * DAY_MS);
    return Array.from({ length: count }, (_, i) => {
        const start = new Date(firstStart.getTime() + i * step * DAY_MS);
        const end = new Date(start.getTime() + step * DAY_MS);
        const label =
            range === '7d'
                ? WEEKDAYS[start.getUTCDay()]
                : `${MONTHS[start.getUTCMonth()]} ${start.getUTCDate()}`;
        return { label, start, end };
    });
};

/** Everything the admin dashboard home needs, computed from live data. */
const getDashboardOverviewFromDB = async (range: TDashboardRange = '7d') => {
    const now = new Date();
    const buckets = buildBuckets(range, now);
    const rangeStart = buckets[0].start;
    const rangeEnd = buckets[buckets.length - 1].end;
    const prevStart = new Date(rangeStart.getTime() - (rangeEnd.getTime() - rangeStart.getTime()));

    const [
        sentDaily,
        sentPrevious,
        statusRows,
        topicCounts,
        topics,
        totalUsers,
        newUsers,
        revenueRows,
    ] = await Promise.all([
        // Delivered messages per UTC day and channel inside the range.
        Message.aggregate<{ _id: { day: string; channel: string }; count: number }>([
            { $match: { isDeleted: false, status: 'delivered', sentAt: { $gte: rangeStart, $lt: rangeEnd } } },
            {
                $group: {
                    _id: {
                        day: { $dateToString: { format: '%Y-%m-%d', date: '$sentAt' } },
                        channel: '$channel',
                    },
                    count: { $sum: 1 },
                },
            },
        ]),
        Message.countDocuments({
            isDeleted: false,
            status: 'delivered',
            sentAt: { $gte: prevStart, $lt: rangeStart },
        }),
        Message.aggregate<{ _id: { status: string; deliveryStatus: string }; count: number }>([
            { $match: { isDeleted: false } },
            { $group: { _id: { status: '$status', deliveryStatus: '$deliveryStatus' }, count: { $sum: 1 } } },
        ]),
        // All submitted (non-rejected) messages per topic: what people actually reach for.
        Message.aggregate<{ _id: unknown; count: number }>([
            { $match: { isDeleted: false, status: { $ne: 'rejected' } } },
            { $group: { _id: '$topic', count: { $sum: 1 } } },
        ]),
        Topic.find({ isDeleted: { $ne: true } })
            .select('name slug tone icon shortDescription')
            .lean(),
        NormalUser.countDocuments({ isDeleted: { $ne: true } }),
        NormalUser.countDocuments({ isDeleted: { $ne: true }, createdAt: { $gte: rangeStart, $lt: rangeEnd } }),
        PackagePurchase.aggregate<{ _id: string; amountMinor: number; refundedMinor: number; count: number }>([
            {
                $match: {
                    isDeleted: { $ne: true },
                    status: { $in: ['completed', 'partially_refunded'] },
                    paidAt: { $gte: rangeStart, $lt: rangeEnd },
                },
            },
            {
                $group: {
                    _id: { $toLower: '$currency' },
                    amountMinor: { $sum: '$amountMinor' },
                    refundedMinor: { $sum: { $ifNull: ['$refundedAmountMinor', 0] } },
                    count: { $sum: 1 },
                },
            },
            { $sort: { amountMinor: -1 } },
        ]),
    ]);

    // Trend series
    const byDay = new Map<string, { sms: number; email: number }>();
    for (const { _id, count } of sentDaily) {
        const entry = byDay.get(_id.day) ?? { sms: 0, email: 0 };
        if (_id.channel === 'sms') entry.sms += count;
        else entry.email += count;
        byDay.set(_id.day, entry);
    }
    const trend = buckets.map(({ label, start, end }) => {
        let sms = 0;
        let email = 0;
        for (let t = start.getTime(); t < end.getTime(); t += DAY_MS) {
            const entry = byDay.get(dayKey(new Date(t)));
            if (entry) {
                sms += entry.sms;
                email += entry.email;
            }
        }
        return { label, sms, email };
    });
    const sentInRange = trend.reduce((sum, p) => sum + p.sms + p.email, 0);

    // Status totals
    const status = { total: 0, pending: 0, approved: 0, delivered: 0, rejected: 0, failed: 0 };
    for (const { _id, count } of statusRows) {
        status.total += count;
        if (_id.status in status) status[_id.status as keyof typeof status] += count;
        if (_id.status === 'approved' && _id.deliveryStatus === 'failed') status.failed += count;
    }
    const attempted = status.delivered + status.failed;

    // Topic demand
    const countByTopic = new Map(topicCounts.map((row) => [String(row._id), row.count]));
    const topicDemand = topics
        .map((topic) => ({
            id: String(topic._id),
            name: topic.name,
            slug: topic.slug,
            tone: topic.tone,
            icon: topic.icon,
            shortDescription: topic.shortDescription,
            count: countByTopic.get(String(topic._id)) ?? 0,
        }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

    const revenue = revenueRows.map((row) => ({
        currency: row._id,
        amountMinor: row.amountMinor - row.refundedMinor,
        purchases: row.count,
    }));

    return {
        range,
        rangeStart,
        rangeEnd,
        kpis: {
            sentInRange,
            sentPreviousRange: sentPrevious,
            totalDelivered: status.delivered,
            pending: status.pending,
            failed: status.failed,
            deliverySuccessRate: attempted > 0 ? status.delivered / attempted : null,
            totalUsers,
            newUsersInRange: newUsers,
            revenue,
        },
        status,
        trend,
        topics: topicDemand,
    };
};

export default getDashboardOverviewFromDB;
