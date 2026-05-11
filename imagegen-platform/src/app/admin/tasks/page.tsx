import { Notice } from "@/components/notice";
import { StatusBadge } from "@/components/status-badge";
import { prisma } from "@/lib/db";
import { formatDateTime, formatTaskStatus } from "@/lib/utils/format";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminTasksPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const tasks = await prisma.generationTask.findMany({
    include: { user: true, images: true },
    orderBy: { requestedAt: "desc" },
    take: 100,
  });

  return (
    <>
      <Notice type="error" message={getSearchParamValue(params.error)} />
      <Notice type="success" message={getSearchParamValue(params.success)} />

      <section className="table-panel">
        <table className="data-table">
          <thead>
            <tr>
              <th>用户</th>
              <th>提示词</th>
              <th>参数</th>
              <th>状态</th>
              <th>时间</th>
              <th>失败原因</th>
            </tr>
          </thead>
          <tbody>
            {tasks.map((task) => (
              <tr key={task.id}>
                <td>{task.user.email}</td>
                <td>{task.prompt}</td>
                <td>{task.size} / {task.quantity} 张 / {task.totalCost} 积分</td>
                <td>
                  <StatusBadge
                    tone={
                      task.status === "SUCCESS"
                        ? "success"
                        : task.status === "FAILED"
                          ? "failed"
                          : task.status === "RUNNING"
                            ? "running"
                            : "pending"
                    }
                    label={formatTaskStatus(task.status)}
                  />
                </td>
                <td>{formatDateTime(task.requestedAt)}</td>
                <td>{task.errorMessage ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
