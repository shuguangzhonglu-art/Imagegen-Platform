import Link from "next/link";

import { Notice } from "@/components/notice";
import { loginAction } from "@/lib/actions/auth-actions";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LoginPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const redirectTo = getSearchParamValue(params.redirectTo) ?? "/studio";
  return (
    <main className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">账户登录</p>
        <h1>登录 Flux Image</h1>
        <p className="auth-copy">使用邮箱和密码进入工作台，提交图像生成任务并管理个人积分。</p>

        <Notice type="error" message={getSearchParamValue(params.error)} />
        <Notice type="success" message={getSearchParamValue(params.success)} />

        <form action={loginAction} className="auth-form">
          <input type="hidden" name="redirectTo" value={redirectTo} />
          <label>
            <span>邮箱地址</span>
            <input name="email" type="email" placeholder="you@example.com" required />
          </label>
          <label>
            <span>登录密码</span>
            <input name="password" type="password" placeholder="请输入密码" required />
          </label>
          <button className="primary-button full-width" type="submit">
            登录
          </button>
        </form>

        <p className="auth-foot">
          还没有账户？<Link href={`/auth/register?redirectTo=${encodeURIComponent(redirectTo)}`}>立即注册</Link>
        </p>
      </div>
    </main>
  );
}
