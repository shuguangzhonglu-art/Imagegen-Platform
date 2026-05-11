# PDF 证书转图片工具

这个工具会把 `PDF` 证书页批量转换成社交卡片图片。

它会做 4 件事：

1. 读取 `PDF` 每一页并渲染成高清图片。
2. 从 `PDF` 中提取文本和链接。
3. 主动访问链接，抓取网页标题或证书页信息，辅助识别学校名和课程名。
4. 把证书页、学校名、课程名、链接，合成到模板底图上。

## 安装

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## 基本用法

```bash
python render_pdf_cards.py "/path/to/input.pdf" \
  --template "/Users/hemasir/Downloads/耶鲁大学心理学 飞飞.png" \
  --output-dir output \
  --student-name HEMA
```

## 批量处理多个 PDF

```bash
python render_pdf_cards.py "/path/to/a.pdf" "/path/to/b.pdf" \
  --template "/Users/hemasir/Downloads/耶鲁大学心理学 飞飞.png"
```

## 常用参数

- `--template`: 你的底图模板。
- `--output-dir`: 输出目录。
- `--student-name`: 固定写入每张图的小名字。
- `--brand-text`: 强制覆盖中间那块小字，不用自动名字。
- `--overrides`: 手动修正识别结果的 JSON 文件。
- `--disable-web`: 不访问链接，只用 PDF 本身识别。

## overrides 示例

当某一页识别不准时，可以手工覆盖：

```json
{
  "sample.pdf#page-1": {
    "school_name": "耶鲁大学",
    "course_name": "心理学证书",
    "student_name": "HEMA"
  }
}
```

## 输出内容

每一页会生成两份文件：

- 一张 `.png` 成品图。
- 一份 `.json` 元数据，保存识别出的学校名、课程名、链接和抓到的网页信息。

## 说明

- 这一版优先适配“证书页在 PDF 中已经是完整页面”的场景。
- 学校名和课程名目前是启发式识别，链接网页信息会优先参与判断。
- 如果你的 PDF 结构很固定，下一步可以继续把坐标、字体、标题样式做成完全定制版。
