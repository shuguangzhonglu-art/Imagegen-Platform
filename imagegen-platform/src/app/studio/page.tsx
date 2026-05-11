import Image from "next/image";

import { Notice } from "@/components/notice";
import { AutoRefresh } from "@/components/auto-refresh";
import { StatusBadge } from "@/components/status-badge";
import { UserShell } from "@/components/user-shell";
import { createTaskAction } from "@/lib/actions/user-actions";
import { requireUser } from "@/lib/auth";
import { formatSizeLabel, getPlatformConfig } from "@/lib/config";
import { prisma } from "@/lib/db";
import { formatDateTime, formatTaskStatus } from "@/lib/utils/format";
import { getSearchParamValue } from "@/lib/utils/search";

type PageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function StudioPage({ searchParams }: PageProps) {
  const user = await requireUser();
  const params = await searchParams;
  const config = await getPlatformConfig();
  const draftPrompt = getSearchParamValue(params.prompt) ?? "";
  const sourceImagePath = getSearchParamValue(params.sourceImagePath);
  const draftSize = getSearchParamValue(params.size) ?? config.availableSizes[0]?.label;
  const tasks = await prisma.generationTask.findMany({
    where: { userId: user.id },
    include: { images: true },
    orderBy: { requestedAt: "desc" },
    take: 10,
  });
  const hasLiveTask = tasks.some((task) => task.status === "PENDING" || task.status === "RUNNING");

  return (
    <UserShell
      title="创作工作台"
      description="把想法写下来，选择画幅，然后让图片自然长出来。"
      email={user.email}
      role={user.role}
    >
      <AutoRefresh active={hasLiveTask} />
      <Notice type="error" message={getSearchParamValue(params.error)} />
      <Notice type="success" message={getSearchParamValue(params.success)} />

      <div className="studio-flow">
        <form action={createTaskAction} className="panel-form studio-composer">
          <div className="panel-head">
            <div>
              <p className="eyebrow">进入心流</p>
              <h3>{sourceImagePath ? "基于这张图继续创作" : "从一个想法开始"}</h3>
            </div>
            <span className="inline-note">余额 {user.wallet?.balance ?? 0} 积分</span>
          </div>

          {sourceImagePath ? (
            <div className="source-image-preview">
              <Image src={sourceImagePath} alt="输入图片" width={512} height={512} />
              <input type="hidden" name="sourceImagePath" value={sourceImagePath} />
            </div>
          ) : null}

          <label>
            <span>提示词</span>
            <textarea
              name="prompt"
              rows={8}
              placeholder="写下你想看到的画面、情绪、主体和细节。比如：安静的清晨，玻璃窗前的白色花瓶，柔和自然光，杂志封面质感。"
              defaultValue={draftPrompt}
              required
            />
          </label>

          <div className="field-grid size-grid">
            <label>
              <span>宽高比</span>
              <select name="size" defaultValue={draftSize}>
                {config.availableSizes.map((size) => (
                  <option key={size.label} value={size.label}>
                    {size.displayName} · {size.cost} 积分
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>数量</span>
              <select name="quantity" defaultValue="1">
                <option value="1">1 张</option>
                <option value="2">2 张</option>
                <option value="4">4 张</option>
              </select>
            </label>
          </div>

          <input type="hidden" name="style" value="自由创作" />
          <input type="hidden" name="quality" value="高细节质量" />

          <button className="primary-button" type="submit">
            立即生成
          </button>
        </form>

        <section className="panel-card studio-recent">
          <div className="panel-head">
            <div>
              <p className="eyebrow">最近记录</p>
              <h3>最近生成</h3>
            </div>
          </div>
          <div className="stack-list">
            {tasks.length === 0 ? (
              <div className="empty-state">你还没有生成过图片，先提交第一条提示词。</div>
            ) : (
              tasks.map((task) => (
                <article key={task.id} className="list-card">
                  <div className="list-row">
                    <strong className="prompt-clamp">{task.prompt}</strong>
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
                  </div>
                  <p className="muted-copy">
                    {formatSizeLabel(task.size)} · {task.quantity} 张 · {task.totalCost} 积分 · {formatDateTime(task.requestedAt)}
                  </p>
                  {task.errorMessage ? <p className="error-copy">{task.errorMessage}</p> : null}
                  {task.images[0] ? (
                    <div className="task-image-frame">
                      <Image
                        src={task.images[0].filePath}
                        alt={task.prompt}
                        className="task-image"
                        width={task.images[0].width}
                        height={task.images[0].height}
                      />
                    </div>
                  ) : null}
                </article>
              ))
            )}
          </div>
        </section>
      </div>
    </UserShell>
  );
}
