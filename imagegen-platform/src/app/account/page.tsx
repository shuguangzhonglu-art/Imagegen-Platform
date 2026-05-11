import Link from "next/link";

import { UserShell } from "@/components/user-shell";
import { requireUser } from "@/lib/auth";
import { formatDateTime, formatRole, formatUserStatus } from "@/lib/utils/format";

export default async function AccountPage() {
  const user = await requireUser();

  return (
    <UserShell
      title="我的账户"
      description="查看账户状态、登录信息和后台入口。"
      email={user.email}
      role={user.role}
    >
      <div className="single-column">
        <section className="panel-card">
          <div className="detail-grid">
            <div>
              <span className="detail-label">邮箱地址</span>
              <strong>{user.email}</strong>
            </div>
            <div>
              <span className="detail-label">账户状态</span>
              <strong>{formatUserStatus(user.status)}</strong>
            </div>
            <div>
              <span className="detail-label">账户角色</span>
              <strong>{formatRole(user.role)}</strong>
            </div>
            <div>
              <span className="detail-label">最近登录</span>
              <strong>{formatDateTime(user.lastLoginAt)}</strong>
            </div>
          </div>
          {user.role === "ADMIN" ? (
            <div className="support-note">
              管理员入口：<Link href="/admin">进入后台</Link>
            </div>
          ) : null}
        </section>
      </div>
    </UserShell>
  );
}
