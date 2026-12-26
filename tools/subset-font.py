"""ゲーム内で使う文字だけを取り出した書体 src/assets/kaisei.woff2 を作る。

使い方: pip install fonttools brotli
        python3 tools/subset-font.py KaiseiTokumin-Bold.ttf
書体は Google Fonts の Kaisei Tokumin(SIL Open Font License 1.1)。文章を増やしたら作り直す。
"""
import glob, os, sys
from fontTools import subset

root = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
chars = set(chr(c) for r in ((0x20, 0x7f), (0x3000, 0x3100), (0xff01, 0xff5f)) for c in range(*r)) | set('…—―・「」『』★☆●○◆◇▼▲◀▶←→↑↓×+')
for f in glob.glob(os.path.join(root, 'src', '*.ts')):
    chars |= {c for c in open(f, encoding='utf-8').read() if ord(c) > 0x7f}
opt = subset.Options(flavor='woff2', layout_features=['kern', 'palt'], hinting=False, name_IDs=[0, 1, 2, 13, 14], notdef_outline=True)
font = subset.load_font(sys.argv[1], opt)
have = set(font.getBestCmap())
print('書体にない文字:', ''.join(sorted(c for c in chars if ord(c) not in have)))
s = subset.Subsetter(opt)
s.populate(unicodes=[ord(c) for c in chars])
s.subset(font)
out = os.path.join(root, 'src', 'assets', 'kaisei.woff2')
subset.save_font(font, out, opt)
print(len(chars), '文字', os.path.getsize(out), 'bytes')
