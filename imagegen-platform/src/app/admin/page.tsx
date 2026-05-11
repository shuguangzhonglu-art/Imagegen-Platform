import { prisma } from "@/lib/db";
import { formatNumber } from "@/lib/utils/format";

export default async function AdminOverviewPage() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [users, pendingTasks, redeemedToday, spentToday] = await Promise.all([
    prisma.user.count(),
    prisma.generationTask.count({ where: { status: { in: ["PENDING", "RUNNING"] } } }),
    prisma.creditTransaction.aggregate({
      where: { type: "REDEEM_CODE", createdAt: { gte: today } },
      _sum: { amount: true },
    }),
    prisma.creditTransaction.aggregate({
      where: { type: "GENERATION_DEBIT", createdAt: { gte: today } },
      _sum: { amount: true },
    }),
  ]);

  return (
    <section className="metric-grid-admin">
      <article className="metric-panel">
        <span>总用户数</span>
        <strong>{formatNumber(users)}</strong>
      </article>
      <article className="metric-panel">
        <span>今日兑换积分</span>
        <strong>{formatNumber(redeemedToday._sum.amount ?? 0)}</strong>
      </article>
      <article className="metric-panel">
        <span>今日消耗积分</span>
        <strong>{formatNumber(Math.abs(spentToday._sum.amount ?? 0))}</strong>
      </article>
      <article className="metric-panel">
        <span>待处理任务</span>
        <strong>{formatNumber(pendingTasks)}</strong>
      </article>
    </section>
  );
}
