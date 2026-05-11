import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentSession } from "@/lib/auth";
import { promptTemplates } from "@/lib/prompt-templates";

function getReuseHref(prompt: string, size: string) {
  return `/studio?prompt=${encodeURIComponent(prompt)}&size=${encodeURIComponent(size)}`;
}

export default async function TemplatesPage() {
  const session = await getCurrentSession();
  if (!session) redirect("/auth/login?redirectTo=/templates");

  return (
    <main className="template-page">
      <header className="template-public-head">
        <Link href="/" className="brand-link">
          Flux Image
        </Link>
        <nav className="inline-actions">
          <Link className="ghost-button small" href="/studio">
            工作台
          </Link>
          <Link className="primary-button small" href="/library">
            作品库
          </Link>
        </nav>
      </header>

      <section className="template-gallery" aria-label="模版中心">
        {promptTemplates.map((template) => (
          <article key={template.id} className="template-image-card">
            <Link
              className="template-image-link"
              href={getReuseHref(template.prompt, template.size)}
              aria-label={`复用${template.title}模版`}
            >
              <Image
                src={template.imagePath}
                alt={template.title}
                fill
                sizes="(max-width: 720px) 100vw, (max-width: 1200px) 50vw, 33vw"
                className="template-cover-image"
              />
              <span className="template-reuse-pill">复用</span>
            </Link>
          </article>
        ))}
      </section>
    </main>
  );
}
