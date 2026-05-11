#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path

import fitz

from render_pdf_cards import build_page_metadata, render_page_image


COURSE_TRANSLATIONS = {
    "Business Law A Community of Practice with Paralegals": "商业法：与律师助理共建实践共同体",
    "Corporate & Commercial Law I Contracts & Employment Law": "公司与商法 I：合同与雇佣法",
    "Create a Performance Summary using SnapEval": "使用 SnapEval 创建绩效总结",
    "Criminal Law": "刑法学总论",
    "Effective Hiring Interview Training for Managers": "管理者高效招聘面试培训",
    "Environmental Science": "环境科学",
    "FinTech Law and Policy": "金融科技法律与政策",
    "GenAI and LLMs on AWS": "AWS 上的生成式 AI 与大语言模型",
    "GenAI for Compensation Smarter Pay Equity Analysis": "用于薪酬管理的生成式 AI：更智能的薪酬公平分析",
    "GenAI for Talent Acquisition and Onboarding": "用于人才招聘与入职的生成式 AI",
    "Generative AI and Large Language Models": "生成式 AI 与大语言模型",
    "Health Impacts of Chemicals in Consumer Products": "消费品中化学物质对健康的影响",
    "Hiring and Onboarding Employees with ClickUp": "使用 ClickUp 完成员工招聘与入职",
    "How to Develop and Maintain a Healthy Talent Pipeline": "如何建立并维护健康的人才储备池",
    "Human Resource Management Done Right": "做好人力资源管理",
    "Introduction to Generative AI": "生成式 AI 导论",
    "Introduction to Psychology": "心理学导论",
    "Large Language Model Operations (LLMOps)": "大语言模型运维（LLMOps）",
    "Natural Language Processing": "自然语言处理",
    "Neurodiversity in Workplaces Inclusive Leadership": "职场神经多样性与包容型领导力",
    "Online Courses & Credentials From Top Educators. Join for Free Coursera": "Coursera 在线课程与证书",
    "Operationalizing LLMs on Azure": "在 Azure 上落地大语言模型",
    "Practical AI and prompting for HR professionals": "面向 HR 专业人士的实用 AI 与提示词",
    "Python for Everybody": "人人都能学 Python",
    "Quality Control and Regulatory in Cosmetic Science": "化妆品科学中的质量控制与法规",
    "The Art of Music Production": "音乐制作的艺术",
}


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Export unique PDFs from a folder as high-resolution PNG images."
    )
    parser.add_argument(
        "--input-dir",
        default="/Users/hemasir/Downloads",
        help="Folder containing PDF files.",
    )
    parser.add_argument(
        "--output-dir",
        default="/Users/hemasir/Downloads/pdf_hd_exports",
        help="Folder to write exported PNGs and manifest.",
    )
    parser.add_argument(
        "--scale",
        type=float,
        default=4.0,
        help="PDF render scale for high-resolution export.",
    )
    parser.add_argument(
        "--disable-web",
        action="store_true",
        help="Do not open links for metadata enrichment.",
    )
    return parser.parse_args()


def normalize_title(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def title_from_filename(pdf_path: Path) -> str:
    stem = re.sub(r" \(\d+\)$", "", pdf_path.stem)
    if "_" in stem:
        stem = stem.rsplit("_", 1)[0]
    return normalize_title(stem)


def split_bilingual_title(raw_title: str) -> tuple[str, str]:
    raw_title = normalize_title(raw_title)

    if re.search(r"[\u4e00-\u9fff]", raw_title) and re.search(r"[A-Za-z]", raw_title):
        english_match = re.search(r"([A-Za-z][A-Za-z0-9 &().,'/-]+)$", raw_title)
        if english_match:
            english = normalize_title(english_match.group(1))
            chinese = normalize_title(raw_title[: english_match.start()])
            chinese = re.sub(r"^[\u4e00-\u9fff]+\s+", "", chinese)
            if chinese and english:
                return chinese, english

    chinese = COURSE_TRANSLATIONS.get(raw_title, "")
    if chinese:
        return chinese, raw_title
    return "", raw_title


def safe_filename(text: str) -> str:
    text = normalize_title(text)
    return re.sub(r'[\\/:*?"<>|]+', "-", text)


def unique_output_path(base_path: Path) -> Path:
    if not base_path.exists():
        return base_path
    stem = base_path.stem
    suffix = base_path.suffix
    counter = 2
    while True:
        candidate = base_path.with_name(f"{stem} ({counter}){suffix}")
        if not candidate.exists():
            return candidate
        counter += 1


def english_dedupe_key(title: str) -> str:
    return re.sub(r"[^a-z0-9]+", "", title.casefold())


def export_pdf(pdf_path: Path, output_dir: Path, scale: float, disable_web: bool) -> dict:
    with fitz.open(pdf_path) as doc:
        page = doc[0]
        metadata = build_page_metadata(page, 1, "", disable_web)
        image = render_page_image(page, scale)

    filename_title = title_from_filename(pdf_path)
    chinese_title, english_title = split_bilingual_title(filename_title)

    if not english_title:
        english_title = metadata.course_name or filename_title or pdf_path.stem

    if not chinese_title:
        chinese_title = COURSE_TRANSLATIONS.get(english_title, "")

    if not chinese_title and metadata.course_name:
        chinese_title = COURSE_TRANSLATIONS.get(metadata.course_name, "")

    if not english_title:
        english_title = "Untitled Course"
    if not chinese_title:
        chinese_title = english_title

    output_name = f"{safe_filename(chinese_title)} - {safe_filename(english_title)}.png"
    output_path = unique_output_path(output_dir / output_name)
    image.save(output_path, quality=95)

    return {
        "source_pdf": str(pdf_path),
        "output_image": str(output_path),
        "english_title": english_title,
        "chinese_title": chinese_title,
        "dedupe_key": english_dedupe_key(english_title),
        "metadata_course_name": metadata.course_name,
        "metadata_school_name": metadata.school_name,
    }


def main() -> None:
    args = parse_args()
    input_dir = Path(args.input_dir).expanduser().resolve()
    output_dir = Path(args.output_dir).expanduser().resolve()
    output_dir.mkdir(parents=True, exist_ok=True)

    pdf_paths = sorted(input_dir.glob("*.pdf"))
    manifest: list[dict] = []
    skipped: list[dict] = []
    seen: set[str] = set()

    for pdf_path in pdf_paths:
        raw_title = title_from_filename(pdf_path)
        _, english_title = split_bilingual_title(raw_title)
        key = english_dedupe_key(english_title or raw_title)
        if key in seen:
            skipped.append(
                {
                    "source_pdf": str(pdf_path),
                    "reason": "duplicate_course_name",
                    "dedupe_key": key,
                }
            )
            print(f"[SKIP] {pdf_path.name} -> duplicate course")
            continue

        record = export_pdf(pdf_path, output_dir, args.scale, args.disable_web)
        seen.add(record["dedupe_key"])
        manifest.append(record)
        print(f"[OK] {pdf_path.name} -> {Path(record['output_image']).name}")

    (output_dir / "manifest.json").write_text(
        json.dumps({"exported": manifest, "skipped": skipped}, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )

    print(f"[DONE] exported={len(manifest)} skipped={len(skipped)} output={output_dir}")


if __name__ == "__main__":
    main()
