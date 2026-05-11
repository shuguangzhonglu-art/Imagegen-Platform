import { Notice } from "@/components/notice";
import { updateSettingsAction } from "@/lib/actions/admin-actions";
import { getPlatformConfig } from "@/lib/config";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminSettingsPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const config = await getPlatformConfig();

  return (
    <>
      <Notice type="error" message={getSearchParamValue(params.error)} />
      <Notice type="success" message={getSearchParamValue(params.success)} />

      <form action={updateSettingsAction} className="panel-form">
        <div className="panel-head">
          <div>
            <p className="eyebrow">系统配置</p>
            <h3>设置中心</h3>
          </div>
        </div>
        <div className="field-grid">
          <label>
            <span>默认单价</span>
            <input name="defaultUnitCost" type="number" defaultValue={config.defaultUnitCost} required />
          </label>
          <label>
            <span>注册赠送积分</span>
            <input name="signupBonus" type="number" defaultValue={config.signupBonus} required />
          </label>
        </div>
        <div className="field-grid">
          <label>
            <span>任务并发上限</span>
            <input name="taskConcurrency" type="number" defaultValue={config.taskConcurrency} required />
          </label>
          <label>
            <span>文件保留天数</span>
            <input name="fileRetentionDays" type="number" defaultValue={config.fileRetentionDays} required />
          </label>
        </div>
        <label>
          <span>可选尺寸与单价</span>
          <input
            name="availableSizes"
            type="text"
            defaultValue={config.availableSizes.map((item) => `${item.label}:${item.cost}`).join(",")}
            required
          />
        </label>
        <button className="primary-button" type="submit">
          保存设置
        </button>
      </form>
    </>
  );
}
