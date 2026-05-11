import { Notice } from "@/components/notice";
import { adjustUserCreditsAction, toggleUserStatusAction } from "@/lib/actions/admin-actions";
import { prisma } from "@/lib/db";
import { formatDateTime, formatRole, formatUserStatus } from "@/lib/utils/format";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminUsersPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const users = await prisma.user.findMany({
    include: { wallet: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <>
      <Notice type="error" message={getSearchParamValue(params.error)} />
      <Notice type="success" message={getSearchParamValue(params.success)} />

      <section className="table-panel">
        <table className="data-table">
          <thead>
            <tr>
              <th>邮箱</th>
              <th>角色</th>
              <th>状态</th>
              <th>余额</th>
              <th>最近登录</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id}>
                <td>{user.email}</td>
                <td>{formatRole(user.role)}</td>
                <td>{formatUserStatus(user.status)}</td>
                <td>{user.wallet?.balance ?? 0}</td>
                <td>{formatDateTime(user.lastLoginAt)}</td>
                <td>
                  <div className="inline-actions">
                    <form action={toggleUserStatusAction}>
                      <input type="hidden" name="userId" value={user.id} />
                      <input
                        type="hidden"
                        name="nextStatus"
                        value={user.status === "ACTIVE" ? "DISABLED" : "ACTIVE"}
                      />
                      <button className="ghost-button" type="submit">
                        {user.status === "ACTIVE" ? "禁用" : "启用"}
                      </button>
                    </form>

                    <form action={adjustUserCreditsAction} className="inline-form">
                      <input type="hidden" name="userId" value={user.id} />
                      <input name="amount" type="number" placeholder="积分调整" required />
                      <input name="note" type="text" placeholder="备注" defaultValue="管理员调整积分" />
                      <button className="primary-button small" type="submit">
                        保存
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
