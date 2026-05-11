import { Notice } from "@/components/notice";
import { prisma } from "@/lib/db";
import { formatDateTime, formatTransactionType } from "@/lib/utils/format";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminTransactionsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const transactions = await prisma.creditTransaction.findMany({
    include: { user: true },
    orderBy: { createdAt: "desc" },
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
              <th>类型</th>
              <th>变动</th>
              <th>余额</th>
              <th>说明</th>
              <th>时间</th>
            </tr>
          </thead>
          <tbody>
            {transactions.map((item) => (
              <tr key={item.id}>
                <td>{item.user.email}</td>
                <td>{formatTransactionType(item.type)}</td>
                <td>{item.amount > 0 ? `+${item.amount}` : item.amount}</td>
                <td>{item.balanceAfter}</td>
                <td>{item.note}</td>
                <td>{formatDateTime(item.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </>
  );
}
