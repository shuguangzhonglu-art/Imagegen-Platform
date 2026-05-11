#!/usr/bin/env python3
from __future__ import annotations

import argparse
import io
import json
import re
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Iterable, Sequence
from urllib.parse import urlparse

import fitz
import requests
from bs4 import BeautifulSoup
from PIL import Image, ImageDraw, ImageFont


DEFAULT_LAYOUT = {
    "canvas_size": [1080, 1080],
    "certificate_outer_box": [118, 278, 962, 808],
    "certificate_box": [118, 278, 962, 808],
    "school_box": [210, 72, 870, 162],
    "course_box": [165, 170, 915, 272],
    "student_anchor": [205, 517],
    "link_anchor": [790, 892],
    "title_color": "#2773A5",
    "body_color": "#3D4B57",
    "link_color": "#2D8CC8",
    "school_font_size": 71,
    "course_font_size": 64,
    "student_font_size": 26,
    "link_font_size": 14,
    "show_student_name": False,
    "show_link": False,
}

SCHOOL_TRANSLATIONS = {
    "Yale University": "耶鲁大学",
    "University of Michigan": "密歇根大学",
}

DEFAULT_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    )
}

GENERIC_COURSE_TOKENS = {
    "course certificate",
    "certificate",
    "verify at",
    "verify this certificate",
    "successfully completed",
    "has successfully completed",
    "online non-credit course",
    "coursera",
}

GENERIC_SCHOOL_TOKENS = {
    "course certificate",
    "certificate",
    "verify at",
    "coursera",
    "edx",
}


@dataclass
class WebMetadata:
    url: str
    title: str = ""
    headings: list[str] = field(default_factory=list)
    description: str = ""
    final_url: str = ""


@dataclass
class PageMetadata:
    page_number: int
    school_name: str = ""
    course_name: str = ""
    student_name: str = ""
    links: list[str] = field(default_factory=list)
    source_text: list[str] = field(default_factory=list)
    web_metadata: list[WebMetadata] = field(default_factory=list)


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Convert certificate PDFs into social card images."
    )
    parser.add_argument("inputs", nargs="+", help="PDF file(s) to process.")
    parser.add_argument(
        "--template",
        required=True,
        help="Background template image path.",
    )
    parser.add_argument(
        "--output-dir",
        default="output",
        help="Directory for generated images and metadata.",
    )
    parser.add_argument(
        "--scale",
        type=float,
        default=4.0,
        help="PDF render scale. Higher values create sharper certificate images.",
    )
    parser.add_argument(
        "--font-cn",
        default="/System/Library/Fonts/Supplemental/Songti.ttc",
        help="Chinese font path used for school and course titles.",
    )
    parser.add_argument(
        "--font-en",
        default="/System/Library/Fonts/Times.ttc",
        help="English font path used for links and fallback text.",
    )
    parser.add_argument(
        "--student-name",
        default="",
        help="Optional fixed student name to stamp onto every card.",
    )
    parser.add_argument(
        "--brand-text",
        default="",
        help="Optional replacement text for the small mid-left brand area.",
    )
    parser.add_argument(
        "--overrides",
        help="Optional JSON file with page-specific school/course overrides.",
    )
    parser.add_argument(
        "--disable-web",
        action="store_true",
        help="Disable link-based web enrichment and rely on the PDF only.",
    )
    return parser.parse_args()


def load_font(path: str, size: int) -> ImageFont.FreeTypeFont:
    try:
        return ImageFont.truetype(path, size=size)
    except OSError:
        return ImageFont.load_default()


def load_overrides(path: str | None) -> dict[str, dict]:
    if not path:
        return {}
    with open(path, "r", encoding="utf-8") as fh:
        return json.load(fh)


def normalize_space(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def unique_preserve_order(items: Iterable[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for item in items:
        normalized = normalize_space(item)
        if not normalized:
            continue
        key = normalized.casefold()
        if key in seen:
            continue
        seen.add(key)
        result.append(normalized)
    return result


def page_text_lines(page: fitz.Page) -> list[str]:
    text = page.get_text("text")
    lines = [
        normalize_space(line)
        for line in text.splitlines()
        if normalize_space(line)
    ]
    return unique_preserve_order(lines)


def extract_links(page: fitz.Page, text_lines: Sequence[str]) -> list[str]:
    urls: list[str] = []
    for link in page.get_links():
        uri = link.get("uri")
        if uri:
            urls.append(uri.strip())

    url_pattern = re.compile(r"https?://[^\s<>\])]+")
    for line in text_lines:
        urls.extend(url_pattern.findall(line))

    stitched_urls = list(urls)
    for idx, line in enumerate(text_lines[:-1]):
        if re.search(r"https?://", line) and not re.search(r"\s", line):
            candidate = normalize_space(line + text_lines[idx + 1])
            if candidate.startswith("http"):
                stitched_urls.append(candidate)

    return unique_preserve_order(stitched_urls)


def fetch_web_metadata(url: str, timeout: int = 15) -> WebMetadata | None:
    try:
        response = requests.get(
            url,
            headers=DEFAULT_HEADERS,
            timeout=timeout,
            allow_redirects=True,
        )
        response.raise_for_status()
    except requests.RequestException:
        return None

    content_type = response.headers.get("content-type", "")
    if "html" not in content_type:
        return WebMetadata(url=url, final_url=response.url)

    soup = BeautifulSoup(response.text, "html.parser")
    title = normalize_space(soup.title.get_text(" ")) if soup.title else ""
    description = ""
    meta_description = soup.find("meta", attrs={"name": "description"})
    if meta_description and meta_description.get("content"):
        description = normalize_space(meta_description["content"])

    headings = []
    for tag_name in ("h1", "h2", "h3"):
        for tag in soup.find_all(tag_name, limit=4):
            headings.append(tag.get_text(" ", strip=True))

    og_title = soup.find("meta", attrs={"property": "og:title"})
    if og_title and og_title.get("content"):
        title = normalize_space(og_title["content"]) or title

    return WebMetadata(
        url=url,
        title=title,
        headings=unique_preserve_order(headings),
        description=description,
        final_url=response.url,
    )


def enrich_from_links(links: Sequence[str], disable_web: bool) -> list[WebMetadata]:
    if disable_web:
        return []
    results: list[WebMetadata] = []
    for url in links[:3]:
        metadata = fetch_web_metadata(url)
        if metadata:
            results.append(metadata)
    return results


def infer_school_name(text_lines: Sequence[str], web_data: Sequence[WebMetadata]) -> str:
    pdf_candidates = extract_school_candidates(text_lines)
    if pdf_candidates:
        return pdf_candidates[0]

    candidates: list[str] = []

    for item in web_data:
        pool = [item.title, item.description, *item.headings]
        candidates.extend(extract_school_candidates(pool))

    if candidates:
        return candidates[0]
    return ""


def infer_course_name(text_lines: Sequence[str], web_data: Sequence[WebMetadata]) -> str:
    pdf_candidates = extract_course_candidates(text_lines)
    if pdf_candidates:
        return pdf_candidates[0]

    candidates: list[str] = []

    for item in web_data:
        pool = [item.title, item.description, *item.headings]
        candidates.extend(extract_course_candidates(pool))

    if candidates:
        return candidates[0]
    return ""


def extract_school_candidates(lines: Sequence[str]) -> list[str]:
    strong = []
    candidates = []
    separators = re.compile(r"\s+[|\-:]\s+| · ")
    for raw in lines:
        for part in separators.split(raw):
            text = normalize_space(part)
            lower = text.casefold()
            if len(text) < 2:
                continue
            if any(token in lower for token in GENERIC_SCHOOL_TOKENS):
                continue
            if re.search(r"(Professor|Associate|Clinical|Department)$", text, re.I):
                continue
            if re.search(r"School of$", text, re.I):
                continue
            if re.search(r"(University|College|Institute|大学)", text, re.I):
                strong.append(text)
                continue
            if re.search(r"(大学|学院|University|College|Institute|School)", text, re.I):
                candidates.append(text)
    if strong:
        return unique_preserve_order(strong)
    return unique_preserve_order(candidates)


def extract_course_candidates(lines: Sequence[str]) -> list[str]:
    strongest = []
    preferred = []
    candidates = []
    for index, raw in enumerate(lines):
        text = normalize_space(raw)
        lower = text.casefold()
        if len(text) < 6:
            continue
        if any(token in lower for token in GENERIC_COURSE_TOKENS):
            continue
        if re.search(r"https?://", text):
            continue
        if re.search(r"\b(?:19|20)\d{2}\b", text):
            continue
        if re.fullmatch(r"[A-Z ]{2,}", text):
            continue
        if re.search(r"(courses?\s*&\s*specializations?|professional certificates|skills)", lower):
            continue
        if re.search(r"has successfully completed the online specialization", lower):
            continue
        previous = lines[index - 1].casefold() if index > 0 else ""
        if "has successfully completed" in previous and len(text) <= 60:
            strongest.append(text)
            continue
        if re.search(r"(Python for Everybody|Programming for Everybody)", text, re.I):
            preferred.append(text)
            continue
        if re.search(r"(Introduction|Fundamentals|Psychology|Science|Data|Marketing|AI|课程|心理学)", text, re.I):
            candidates.append(text)

    if strongest:
        return unique_preserve_order(strongest)

    if preferred:
        return unique_preserve_order(preferred)

    if candidates:
        return unique_preserve_order(candidates)

    fallback = [
        line
        for line in lines
        if 8 <= len(line) <= 60
        and not re.search(r"https?://", line)
        and "certificate" not in line.casefold()
    ]
    return unique_preserve_order(fallback[:5])


def first_or_empty(items: Sequence[str]) -> str:
    return items[0] if items else ""


def translate_school_name(name: str) -> str:
    if not name:
        return ""
    return SCHOOL_TRANSLATIONS.get(name, name)


def render_page_image(page: fitz.Page, scale: float) -> Image.Image:
    pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
    return Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGB")


def autocrop_document(image: Image.Image, white_threshold: int = 248) -> Image.Image:
    rgb = image.convert("RGB")
    width, height = rgb.size
    pixels = rgb.load()

    left, top = width, height
    right, bottom = 0, 0

    for y in range(height):
        for x in range(width):
            r, g, b = pixels[x, y]
            if r < white_threshold or g < white_threshold or b < white_threshold:
                left = min(left, x)
                top = min(top, y)
                right = max(right, x)
                bottom = max(bottom, y)

    if right <= left or bottom <= top:
        return image

    padding_x = max(24, int((right - left) * 0.03))
    padding_y = max(24, int((bottom - top) * 0.03))

    crop_box = (
        max(0, left - padding_x),
        max(0, top - padding_y),
        min(width, right + padding_x),
        min(height, bottom + padding_y),
    )
    return image.crop(crop_box)


def fit_image(image: Image.Image, box: tuple[int, int, int, int]) -> Image.Image:
    box_width = box[2] - box[0]
    box_height = box[3] - box[1]
    fitted = autocrop_document(image)
    src_w, src_h = fitted.size
    scale = max(box_width / src_w, box_height / src_h)
    resized = fitted.resize(
        (max(1, round(src_w * scale)), max(1, round(src_h * scale))),
        Image.Resampling.LANCZOS,
    )

    left = max(0, (resized.width - box_width) // 2)
    top = max(0, (resized.height - box_height) // 2)
    return resized.crop((left, top, left + box_width, top + box_height))


def draw_certificate_frame(
    draw: ImageDraw.ImageDraw,
    outer_box: tuple[int, int, int, int],
) -> None:
    shadow = (
        outer_box[0] + 5,
        outer_box[1] + 6,
        outer_box[2] + 5,
        outer_box[3] + 6,
    )
    draw.rounded_rectangle(shadow, radius=2, fill="#D6D6D6")


def wrap_text_for_box(
    draw: ImageDraw.ImageDraw,
    text: str,
    font: ImageFont.ImageFont,
    max_width: int,
) -> str:
    if not text:
        return ""

    units = text.split() if " " in text else list(text)
    lines: list[str] = []
    current = ""

    for unit in units:
        candidate = f"{current} {unit}".strip() if " " in text else f"{current}{unit}"
        bbox = draw.textbbox((0, 0), candidate, font=font)
        if bbox[2] - bbox[0] <= max_width or not current:
            current = candidate
            continue
        lines.append(current)
        current = unit

    if current:
        lines.append(current)

    return "\n".join(lines)


def fit_text_to_box(
    draw: ImageDraw.ImageDraw,
    text: str,
    font_path: str,
    max_font_size: int,
    box: tuple[int, int, int, int],
    fill: str,
    min_font_size: int = 18,
    line_spacing: int = 6,
) -> None:
    if not text:
        return

    max_width = box[2] - box[0]
    max_height = box[3] - box[1]

    for size in range(max_font_size, min_font_size - 1, -2):
        font = load_font(font_path, size)
        wrapped = wrap_text_for_box(draw, text, font, max_width)
        bbox = draw.multiline_textbbox((0, 0), wrapped, font=font, spacing=line_spacing, align="center")
        width = bbox[2] - bbox[0]
        height = bbox[3] - bbox[1]
        if width <= max_width and height <= max_height:
            x = box[0] + (max_width - width) / 2
            y = box[1] + (max_height - height) / 2
            draw.multiline_text(
                (x, y),
                wrapped,
                font=font,
                fill=fill,
                spacing=line_spacing,
                align="center",
            )
            return

    fallback_font = load_font(font_path, min_font_size)
    wrapped = wrap_text_for_box(draw, text, fallback_font, max_width)
    draw.multiline_text(
        (box[0], box[1]),
        wrapped,
        font=fallback_font,
        fill=fill,
        spacing=line_spacing,
        align="center",
    )


def slugify(text: str) -> str:
    normalized = re.sub(r"[^\w\u4e00-\u9fff-]+", "-", text.strip(), flags=re.UNICODE)
    return normalized.strip("-") or "page"


def truncate_url(url: str, max_length: int = 54) -> str:
    if len(url) <= max_length:
        return url
    parsed = urlparse(url)
    shortened = f"{parsed.netloc}{parsed.path}"
    shortened = shortened[: max_length - 1].rstrip("/")
    return shortened + "…"


def apply_overrides(metadata: PageMetadata, override: dict | None) -> PageMetadata:
    if not override:
        return metadata
    for field_name in ("school_name", "course_name", "student_name"):
        value = override.get(field_name)
        if value:
            setattr(metadata, field_name, value)
    extra_links = override.get("links")
    if extra_links:
        metadata.links = unique_preserve_order([*extra_links, *metadata.links])
    return metadata


def compose_card(
    template_path: Path,
    page_image: Image.Image,
    metadata: PageMetadata,
    output_path: Path,
    layout: dict,
    font_cn_path: str,
    font_en_path: str,
    brand_text: str,
) -> None:
    base = Image.open(template_path).convert("RGB")
    draw = ImageDraw.Draw(base)
    draw_certificate_frame(draw, tuple(layout["certificate_outer_box"]))

    cert_box = tuple(layout["certificate_box"])
    cert_image = fit_image(page_image, cert_box)
    base.paste(cert_image, cert_box[:2])

    draw = ImageDraw.Draw(base)

    student_font = load_font(font_en_path, layout["student_font_size"])
    link_font = load_font(font_en_path, layout["link_font_size"])

    fit_text_to_box(
        draw,
        metadata.school_name,
        font_cn_path,
        layout["school_font_size"],
        tuple(layout["school_box"]),
        layout["title_color"],
        min_font_size=28,
        line_spacing=4,
    )
    fit_text_to_box(
        draw,
        metadata.course_name,
        font_cn_path,
        layout["course_font_size"],
        tuple(layout["course_box"]),
        layout["title_color"],
        min_font_size=24,
        line_spacing=6,
    )

    small_brand = brand_text or metadata.student_name
    if layout.get("show_student_name") and small_brand:
        draw.text(
            tuple(layout["student_anchor"]),
            small_brand,
            font=student_font,
            fill=layout["body_color"],
        )

    if layout.get("show_link") and metadata.links:
        link_text = truncate_url(metadata.links[0])
        draw.text(
            tuple(layout["link_anchor"]),
            link_text,
            font=link_font,
            fill=layout["link_color"],
            anchor="ra",
        )

    output_path.parent.mkdir(parents=True, exist_ok=True)
    base.save(output_path, quality=95)


def save_metadata(metadata: PageMetadata, path: Path) -> None:
    payload = asdict(metadata)
    path.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")


def build_page_metadata(
    page: fitz.Page,
    page_number: int,
    student_name: str,
    disable_web: bool,
) -> PageMetadata:
    text_lines = page_text_lines(page)
    links = extract_links(page, text_lines)
    web_metadata = enrich_from_links(links, disable_web)
    school_name = infer_school_name(text_lines, web_metadata)
    course_name = infer_course_name(text_lines, web_metadata)

    return PageMetadata(
        page_number=page_number,
        school_name=translate_school_name(school_name),
        course_name=course_name,
        student_name=student_name,
        links=links,
        source_text=text_lines[:40],
        web_metadata=web_metadata,
    )


def process_pdf(
    pdf_path: Path,
    template_path: Path,
    output_dir: Path,
    scale: float,
    font_cn: str,
    font_en: str,
    student_name: str,
    brand_text: str,
    overrides: dict[str, dict],
    disable_web: bool,
) -> None:
    with fitz.open(pdf_path) as doc:
        pdf_output_dir = output_dir / slugify(pdf_path.stem)
        for index, page in enumerate(doc, start=1):
            metadata = build_page_metadata(page, index, student_name, disable_web)
            override_key = f"{pdf_path.name}#page-{index}"
            metadata = apply_overrides(metadata, overrides.get(override_key))
            page_image = render_page_image(page, scale=scale)

            page_slug = slugify(
                metadata.course_name or metadata.school_name or f"page-{index}"
            )
            image_path = pdf_output_dir / f"{index:03d}-{page_slug}.png"
            metadata_path = pdf_output_dir / f"{index:03d}-{page_slug}.json"

            compose_card(
                template_path=template_path,
                page_image=page_image,
                metadata=metadata,
                output_path=image_path,
                layout=DEFAULT_LAYOUT,
                font_cn_path=font_cn,
                font_en_path=font_en,
                brand_text=brand_text,
            )
            save_metadata(metadata, metadata_path)
            print(f"[OK] {pdf_path.name} page {index} -> {image_path}")


def main() -> None:
    args = parse_args()
    output_dir = Path(args.output_dir).expanduser().resolve()
    template_path = Path(args.template).expanduser().resolve()
    overrides = load_overrides(args.overrides)

    for input_path in args.inputs:
        pdf_path = Path(input_path).expanduser().resolve()
        process_pdf(
            pdf_path=pdf_path,
            template_path=template_path,
            output_dir=output_dir,
            scale=args.scale,
            font_cn=args.font_cn,
            font_en=args.font_en,
            student_name=args.student_name,
            brand_text=args.brand_text,
            overrides=overrides,
            disable_web=args.disable_web,
        )


if __name__ == "__main__":
    main()
