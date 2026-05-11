import Link from "next/link";

import { ImageLightbox } from "@/components/image-lightbox";
import { UserShell } from "@/components/user-shell";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export default async function LibraryPage() {
  const user = await requireUser();
  const images = await prisma.generatedImage.findMany({
    where: { userId: user.id },
    include: { task: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <UserShell
      title="作品库"
      description="这里保存你生成过的图片，可以放大查看或下载原图。"
      email={user.email}
      role={user.role}
    >
      <section className="gallery-grid">
        {images.length === 0 ? (
          <div className="empty-state">还没有作品，先去生成页做第一张图。</div>
        ) : (
          images.map((image) => (
            <article key={image.id} className="gallery-card">
              <div className="gallery-image-frame">
                <ImageLightbox
                  src={image.filePath}
                  alt={image.task.prompt}
                  width={image.width}
                  height={image.height}
                />
                <div className="gallery-hover-actions">
                  <Link
                    className="gallery-icon-button"
                    href={`/studio?${new URLSearchParams({
                      prompt: image.task.prompt,
                      sourceImagePath: image.filePath,
                      size: image.task.size,
                    }).toString()}`}
                    aria-label="编辑图片"
                  >
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                  </Link>
                  <a className="gallery-icon-button" href={image.filePath} download aria-label="下载原图">
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 3v11m0 0 4-4m-4 4-4-4" />
                      <path d="M5 17v2a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-2" />
                    </svg>
                  </a>
                </div>
              </div>
            </article>
          ))
        )}
      </section>
    </UserShell>
  );
}
