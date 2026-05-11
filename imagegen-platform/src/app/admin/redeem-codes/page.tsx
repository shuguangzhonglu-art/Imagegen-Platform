import { Notice } from "@/components/notice";
import { disableRedeemCodeAction, generateRedeemCodesAction } from "@/lib/actions/admin-actions";
import { prisma } from "@/lib/db";
import { formatCodeStatus, formatDateTime } from "@/lib/utils/format";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminRedeemCodesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const codes = await prisma.redeemCode.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <>
      <Notice type="error" message={getSearchParamValue(params.error)} />
      <Notice type="success" message={getSearchParamValue(params.success)} />

      <div className="two-column">
        <form action={generateRedeemCodesAction} className="panel-form">
          <div className="panel-head">
            <div>
              <p className="eyebrow">批量生成</p>
              <h3>批量制作卡券</h3>
            </div>
          </div>
          <label>
            <span>批次名称</span>
            <input name="batchName" type="text" placeholder="例如：五月首发批次" required />
          </label>
          <div className="field-grid">
            <label>
              <span>单张积分</span>
              <input name="creditAmount" type="number" defaultValue="200" required />
            </label>
            <label>
              <span>生成数量</span>
              <input name="quantity" type="number" defaultValue="10" required />
            </label>
          </div>
          <label>
            <span>过期时间（可选）</span>
            <input name="expiresAt" type="date" />
          </label>
          <button className="primary-button" type="submit">
            生成卡券
          </button>
        </form>

        <section className="table-panel">
          <table className="data-table">
            <thead>
              <tr>
                <th>卡密</th>
                <th>批次</th>
                <th>面额</th>
                <th>状态</th>
                <th>创建时间</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {codes.map((code) => (
                <tr key={code.id}>
                  <td><code>{code.code}</code></td>
                  <td>{code.batchName}</td>
                  <td>{code.creditAmount}</td>
                  <td>{formatCodeStatus(code.status)}</td>
                  <td>{formatDateTime(code.createdAt)}</td>
                  <td>
                    {code.status === "UNUSED" ? (
                      <form action={disableRedeemCodeAction}>
                        <input type="hidden" name="codeId" value={code.id} />
                        <button className="ghost-button" type="submit">
                          作废
                        </button>
                      </form>
                    ) : (
                      <span className="muted-copy">不可操作</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
