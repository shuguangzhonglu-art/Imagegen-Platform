import { requireAdmin } from "@/lib/auth";
import { AdminShell } from "@/components/admin-shell";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();

  return (
    <AdminShell
      title="管理后台"
      description="查看平台运营数据、用户账户、卡券库存与任务处理记录。"
      email={admin.email}
    >
      {children}
    </AdminShell>
  );
}
