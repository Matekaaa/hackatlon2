# Makes the two small fonts the insurance PDF embeds (idea #42), and their
# letter widths for src/lib/pdfFontWidths.ts. Run once; the output is committed.
#
#   pip install fonttools
#   python3 scripts/make-pdf-fonts.py /path/to/Inter-Regular.otf /path/to/Inter-Bold.otf
#
# Inter (https://rsms.me/inter, SIL Open Font License 1.1, no reserved font
# name) is cut down to the letters the PDF can encode (WinAnsi plus ő ű Ő Ű)
# and converted to TrueType outlines, which every PDF reader can draw.
import sys, json
from fontTools.ttLib import TTFont, newTable
from fontTools.subset import Subsetter, Options
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen

CHARS = (
    list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + [0x150, 0x151, 0x170, 0x171]
    + [ord(c) for c in "€‚„…‘’“”•–—™"]
)

def to_ttf(font):
    # CFF outlines -> quadratic TrueType outlines (as fontTools' otf2ttf).
    order = font.getGlyphOrder()
    gs = font.getGlyphSet()
    glyf = newTable("glyf"); glyf.glyphOrder = order; glyf.glyphs = {}
    for name in order:
        pen = TTGlyphPen(gs)
        gs[name].draw(Cu2QuPen(pen, 1.0, reverse_direction=True))
        glyf[name] = pen.glyph()
    font["glyf"] = glyf
    font["loca"] = newTable("loca")
    del font["CFF "]
    if "VORG" in font: del font["VORG"]
    font["maxp"] = newTable("maxp"); m = font["maxp"]
    m.tableVersion = 0x00010000
    for k in ("maxZones", "maxTwilightPoints", "maxStorage", "maxFunctionDefs", "maxInstructionDefs",
              "maxStackElements", "maxSizeOfInstructions", "maxComponentElements"):
        setattr(m, k, 0)
    m.maxZones = 1
    font["head"].glyphDataFormat = 0
    post = font["post"]; post.formatType = 2.0; post.extraNames = []; post.mapping = {}
    post.glyphOrder = order
    font.sfntVersion = "\x00\x01\x00\x00"
    font.recalcBBoxes = True

widths = {}
for path, out, key in [(sys.argv[1], "public/fonts/pdf-regular.ttf", "regular"),
                       (sys.argv[2], "public/fonts/pdf-bold.ttf", "bold")]:
    font = TTFont(path)
    opts = Options(); opts.name_IDs = ["*"]; opts.notdef_outline = True; opts.layout_features = []
    opts.hinting = False; opts.drop_tables += ["GPOS", "GSUB", "GDEF", "STAT", "DSIG"]
    s = Subsetter(opts); s.populate(unicodes=CHARS); s.subset(font)
    to_ttf(font)
    font.save(out)
    font = TTFont(out)
    upm = font["head"].unitsPerEm
    cmap = font.getBestCmap(); hmtx = font["hmtx"]
    widths[key] = {chr(c): round(hmtx[cmap[c]][0] * 1000 / upm) for c in CHARS if c in cmap}

with open("src/lib/pdfFontWidths.ts", "w") as f:
    f.write("// Letter widths (1/1000 em) of the fonts in public/fonts, made by\n")
    f.write("// scripts/make-pdf-fonts.py. Do not edit by hand.\n")
    for key in ("regular", "bold"):
        f.write(f"export const {key.upper()}: Record<string, number> = {json.dumps(widths[key], ensure_ascii=False)};\n")
