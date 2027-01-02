#!/usr/bin/env python3
"""生成打印标题用的矢量字形表 frontend/src/data/serif-glyphs.js。

背景：打印预览 / 实体打印机在部分 Windows 环境下渲染系统安装的中文衬线字体
（思源宋体、Noto Serif SC 可变字体、华文宋体等）时会出现字形步进错误，
标题字符挤在一起、像缺字。为了让打印标题彻底不依赖任何字体，
这里用 fontTools 把 Noto Serif SC（wght=600）的字形轮廓预先导出为 SVG path，
打印时由 PrintTitle.vue 直接画路径（屏幕仍用字体文本）。

用法（需先安装 fonttools）：
    pip install fonttools
    python scripts/generate-serif-glyphs.py --font C:/Windows/Fonts/NotoSerifSC-VF.ttf

字符集取自所有可能出现打印标题的源码文件，改过标题文案后重新运行即可。
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent          # frontend/
REPO = ROOT.parent

# 所有可能出现打印标题 / 卷头 / 封面标题的源码（标题文案的出处）
SOURCE_FILES = [
    'frontend/src/data/arith.js',
    'frontend/src/data/chain.js',
    'frontend/src/data/clock.js',
    'frontend/src/data/muldiv.js',
    'frontend/src/data/math-practice.js',
    'frontend/src/data/time-convert.js',
    'frontend/src/data/word-grade.js',
    'frontend/src/data/papers.js',
    'frontend/src/data/labels.js',
    'frontend/src/data/site.js',
    'frontend/src/data/templates.js',
    'frontend/src/data/index.js',
    'frontend/src/views/MathArithView.vue',
    'frontend/src/views/ChineseHanziView.vue',
    'frontend/src/views/SubjectPaperView.vue',
    'frontend/src/views/TemplatesView.vue',
    'frontend/src/components/ExamSheet.vue',
    'frontend/src/components/HanziPage.vue',
    'frontend/src/components/BookletCover.vue',
    'frontend/src/components/HanziCover.vue',
    'frontend/src/components/PaperSheet.vue',
]

# 由数据层动态拼接、源码里不以完整字面量出现的标题：
# 看图写话练习纸标题 = '看图写话 · ' + xiehua.js 专题 label（见 buildXiehuaSheet）
EXTRA_TITLE_TEXTS = [
    '看图写话 · 四素句',
    '看图写话 · 看图找要素',
    '看图写话 · 观察顺序',
    '看图写话 · 把句子写具体',
    '看图写话 · 动作与细节',
    '看图写话 · 想象补白',
    '看图写话 · 多幅图接龙',
    '看图写话 · 格式与修改',
]

OUT = ROOT / 'src' / 'data' / 'serif-glyphs.js'
WEIGHT = 600


def collect_chars() -> list[str]:
    chars: set[str] = {' '}
    for rel in SOURCE_FILES:
        text = (REPO / rel).read_text(encoding='utf-8')
        for ch in text:
            if ord(ch) > 127 or 33 <= ord(ch) < 127:
                chars.add(ch)
    for text in EXTRA_TITLE_TEXTS:
        for ch in text:
            if ord(ch) > 127 or 33 <= ord(ch) < 127:
                chars.add(ch)
    return sorted(chars)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--font', default=r'C:\Windows\Fonts\NotoSerifSC-VF.ttf',
                        help='Noto Serif SC 可变字体路径')
    parser.add_argument('--out', default=str(OUT))
    args = parser.parse_args()

    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont
    from fontTools.pens.svgPathPen import SVGPathPen

    font = TTFont(args.font)
    if 'fvar' in font:
        instantiateVariableFont(font, {'wght': WEIGHT}, inplace=True)
    cmap = font.getBestCmap()
    glyph_set = font.getGlyphSet()
    hmtx = font['hmtx']
    upem = font['head'].unitsPerEm
    # 排版用 em 盒：上 880 / 下 120（Noto CJK 的 sTypo 度量），与 CSS 文本 em 盒一致
    ascent = font['OS/2'].sTypoAscender
    descent = -font['OS/2'].sTypoDescender

    def ntos(v: float) -> str:
        return str(int(round(v)))

    glyphs: dict[str, list] = {}
    missing: list[str] = []
    for ch in collect_chars():
        gname = cmap.get(ord(ch))
        if gname is None:
            missing.append(ch)
            continue
        pen = SVGPathPen(glyph_set, ntos=ntos)
        glyph_set[gname].draw(pen)
        glyphs[ch] = [hmtx[gname][0], pen.getCommands()]

    lines = [
        '// 自动生成，请勿手改：python scripts/generate-serif-glyphs.py（需 fonttools）',
        '// 打印标题用的矢量字形表（Noto Serif SC，wght=600，SIL Open Font License 1.1）。',
        '// 打印时 PrintTitle.vue 直接绘制字形路径，避免系统衬线字体在打印预览中字宽错乱、挤成缺字。',
        f'export const serifGlyphMetrics = {{ upem: {upem}, ascent: {ascent}, descent: {descent} }}',
        '',
        'export const serifGlyphs = {',
    ]
    for ch in sorted(glyphs):
        adv, d = glyphs[ch]
        lines.append(f'  {json.dumps(ch, ensure_ascii=False)}: [{adv}, {json.dumps(d, ensure_ascii=False)}],')
    lines.append('}')
    lines.append('')
    Path(args.out).write_text('\n'.join(lines), encoding='utf-8')
    print(f'chars={len(collect_chars())} glyphs={len(glyphs)} missing={len(missing)} -> {args.out}')
    if missing:
        print('missing:', ''.join(missing))
    return 0


if __name__ == '__main__':
    sys.exit(main())
