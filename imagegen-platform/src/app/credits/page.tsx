import { Notice } from "@/components/notice";
import { UserShell } from "@/components/user-shell";
import { redeemCodeAction } from "@/lib/actions/user-actions";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { formatDateTime } from "@/lib/utils/format";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function CreditsPage({ searchParams }: PageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const transactions = await prisma.creditTransaction.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return (
    <UserShell
      title="积分中心"
      description="查看余额、兑换卡密，确认每一次充值和图片消耗。"
      email={user.email}
      role={user.role}
    >
      <Notice type="error" message={getSearchParamValue(params.error)} />
      <Notice type="success" message={getSearchParamValue(params.success)} />

      <div className="two-column">
        <section className="panel-card">
          <div className="panel-head">
            <div>
              <p className="eyebrow">积分余额</p>
              <h3>当前积分</h3>
            </div>
            <span className="balance-number">{user.wallet?.balance ?? 0}</span>
          </div>

          <form action={redeemCodeAction} className="panel-form compact-form">
            <label>
              <span>兑换卡密</span>
              <input name="code" type="text" placeholder="请输入卡密，例如 FC-880-START" required />
            </label>
            <button className="primary-button" type="submit">
              立即兑换
            </button>
          </form>

          <div className="support-note">
            演示卡密：<code>FC-880-START</code> / <code>FC-3000-PRO</code>
          </div>
        </section>

        <section className="panel-card">
          <div className="panel-head">
            <div>
              <p className="eyebrow">变动记录</p>
              <h3>最近流水</h3>
            </div>
          </div>
          <div className="stack-list">
            {transactions.map((item) => (
              <article key={item.id} className="list-card">
                <div className="list-row">
                  <strong>{item.note}</strong>
                  <span className={item.amount >= 0 ? "pill-positive" : "pill-negative"}>
                    {item.amount >= 0 ? "+" : ""}
                    {item.amount}
                  </span>
                </div>
                <p className="muted-copy">
                  余额 {item.balanceAfter} · {formatDateTime(item.createdAt)}
                </p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </UserShell>
  );
}
