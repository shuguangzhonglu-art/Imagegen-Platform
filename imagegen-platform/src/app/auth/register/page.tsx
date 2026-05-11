import Link from "next/link";

import { Notice } from "@/components/notice";
import { registerAction } from "@/lib/actions/auth-actions";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function RegisterPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const redirectTo = getSearchParamValue(params.redirectTo) ?? "/studio";
  return (
    <main className="auth-page">
      <div className="auth-card">
        <p className="eyebrow">创建账户</p>
        <h1>注册 Flux Image</h1>
        <p className="auth-copy">注册后即可获得初始积分，进入图像生成工作台开始使用。</p>

        <Notice type="error" message={getSearchParamValue(params.error)} />
        <Notice type="success" message={getSearchParamValue(params.success)} />

        <form action={registerAction} className="auth-form">
          <input type="hidden" name="redirectTo" value={redirectTo} />
          <label>
            <span>邮箱地址</span>
            <input name="email" type="email" placeholder="you@example.com" required />
          </label>
          <label>
            <span>登录密码</span>
            <input name="password" type="password" placeholder="至少 8 位" required minLength={8} />
          </label>
          <button className="primary-button full-width" type="submit">
            注册并进入
          </button>
        </form>

        <p className="auth-foot">
          已有账户？<Link href={`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`}>立即登录</Link>
        </p>
      </div>
    </main>
  );
}
