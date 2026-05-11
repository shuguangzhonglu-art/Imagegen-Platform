import Link from "next/link";
import Image from "next/image";

import { getCurrentSession } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { promptTemplates } from "@/lib/prompt-templates";

function getTemplateReuseHref(prompt: string, size: string, isSignedIn: boolean) {
  const studioHref = `/studio?prompt=${encodeURIComponent(prompt)}&size=${encodeURIComponent(size)}`;
  if (isSignedIn) return studioHref;
  return `/auth/register?redirectTo=${encodeURIComponent(studioHref)}`;
}

export default async function HomePage() {
  const session = await getCurrentSession();
  const isSignedIn = Boolean(session);
  const images = await prisma.generatedImage.findMany({
    orderBy: { createdAt: "desc" },
    take: 3,
  });
  const heroImage = images[0];
  const backImages = images.slice(1, 3);

  return (
    <main className="frame-home">
      <div className="particle-field" aria-hidden="true">
        <span className="particle particle-1" />
        <span className="particle particle-2" />
        <span className="particle particle-3" />
        <span className="particle particle-4" />
        <span className="particle particle-5" />
        <span className="particle particle-6" />
        <span className="particle particle-7" />
        <span className="particle particle-8" />
      </div>

      <section className="frame-hero">
        <div className="frame-copy">
          <p className="frame-kicker">hema flow</p>
          <h1>
            把想法
            <br />
            放进画框
          </h1>
          <p>一个极简的 AI 图片工作台。写下画面，生成，保存，再继续。</p>
          <div className="cta-row">
            <Link className="primary-button" href={session ? "/studio" : "/auth/login"}>
              {session ? "开始创作" : "进入创作"}
            </Link>
            <Link className="ghost-button" href={session ? "/library" : "/auth/register"}>
              {session ? "我的图片" : "创建账户"}
            </Link>
          </div>
        </div>

        <div className="art-frame-stack" aria-label="最近生成作品">
          {backImages.map((image, index) => (
            <div className={`art-frame art-frame-back frame-back-${index + 1}`} key={image.id}>
              <Image
                src={image.filePath}
                alt="生成作品预览"
                fill
                sizes="220px"
                className="frame-art"
              />
            </div>
          ))}

          <div className="art-frame art-frame-main">
            {heroImage ? (
              <Image
                src={heroImage.filePath}
                alt="生成作品预览"
                fill
                priority
                sizes="(max-width: 900px) 78vw, 430px"
                className="frame-art"
              />
            ) : (
              <div className="frame-placeholder">
                <span>hema</span>
                <strong>等待第一张图片</strong>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="home-gallery" aria-label="灵感画廊">
        <div className="home-gallery-head">
          <div>
            <p className="frame-kicker">atelier wall</p>
            <h2>灵感画廊</h2>
          </div>
          <Link className="ghost-button small" href={isSignedIn ? "/templates" : "/auth/register?redirectTo=/templates"}>
            查看全部
          </Link>
        </div>

        <div className="home-template-grid">
          {promptTemplates.map((template) => (
            <article key={template.id} className="home-template-card">
              <Link
                className="home-template-link"
                href={getTemplateReuseHref(template.prompt, template.size, isSignedIn)}
                aria-label={`复用${template.title}模版`}
              >
                <Image
                  src={template.imagePath}
                  alt={template.title}
                  fill
                  sizes="(max-width: 720px) 88vw, (max-width: 1100px) 42vw, 28vw"
                  className="home-template-image"
                />
                <span className="template-reuse-pill">复用</span>
              </Link>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
