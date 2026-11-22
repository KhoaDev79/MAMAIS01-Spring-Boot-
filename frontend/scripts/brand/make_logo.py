"""Dựng logo MAMAÉ Atelier — chữ chuyển thành đường nét + 2 chi tiết vẽ tay:
   · dấu sắc của É: nét chéo mảnh, ngắn (thay dấu giọt nước của font)
   · "Atelier" đặt sát: nét cong gốc ở chân trái chữ A chạm chân chữ "É" (như logo mẫu: A chạm chân R)
Xuất: SVG in ấn / mạng xã hội (public/brand) + favicon (src/app/icon.svg) + dữ liệu hình cho logo trên web
(src/components/ui/logoPaths.js) — cùng 1 dữ liệu nên logo web và logo in giống hệt.
Chạy: xem README.md cùng thư mục."""
import sys, os, math, json
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen

FONTS, OUT, JS = sys.argv[1:4]
FAVICON = sys.argv[4] if len(sys.argv) > 4 else None  # tùy chọn: favicon chữ "É" (website hiện dùng favicon chữ "M" riêng)
os.makedirs(OUT, exist_ok=True)
SCRIPT = TTFont(f'{FONTS}/PinyonScript.ttf')
M = 200  # 1em = 200 đơn vị (khớp cỡ chữ CSS của Logo.jsx)
fmt = lambda v: f'{v:.1f}'.rstrip('0').rstrip('.')

def serif_font(opsz):
    return instancer.instantiateVariableFont(TTFont(f'{FONTS}/BodoniModa.ttf'), {'wght': 500, 'opsz': opsz})

def run(font, text, size, tracking_em, x0, y0):
    upm = font['head'].unitsPerEm; s = size / upm
    cmap = font.getBestCmap(); gs = font.getGlyphSet(); hmtx = font['hmtx']
    items, x = [], x0
    for i, ch in enumerate(text):
        g = cmap[ord(ch)]
        items.append(('glyph', gs, g, (s, 0, 0, -s, x, y0)))
        x += hmtx[g][0] * s + (tracking_em * size if i < len(text) - 1 else 0)
    return items

def tapered(p0, p1, c, w0, w1, steps=24):
    """Nét lượn thon: cong bậc 2 p0→p1 (điểm kiểm soát c), dày w0 → w1, thon 2 đầu. Trả polygon."""
    left, right = [], []
    for k in range(steps + 1):
        t = k / steps
        x = (1-t)**2*p0[0] + 2*(1-t)*t*c[0] + t*t*p1[0]
        y = (1-t)**2*p0[1] + 2*(1-t)*t*c[1] + t*t*p1[1]
        dx = 2*(1-t)*(c[0]-p0[0]) + 2*t*(p1[0]-c[0]); dy = 2*(1-t)*(c[1]-p0[1]) + 2*t*(p1[1]-c[1])
        n = math.hypot(dx, dy) or 1
        nx, ny = -dy/n, dx/n
        w = (w0 + (w1 - w0) * t) * math.sin(math.pi * min(1, t * 1.15 + 0.08)) ** 0.6 / 2
        left.append((x + nx*w, y + ny*w)); right.append((x - nx*w, y - ny*w))
    return ('poly', left + right[::-1])

def tapered3(p0, c1, c2, p1, w0, w1, steps=40):
    """Nét thon theo đường cong bậc 3 p0→p1 (2 điểm kiểm soát c1, c2), dày w0 ở đầu → w1 ở cuối, thon 2 đầu."""
    left, right = [], []
    for k in range(steps + 1):
        t = k / steps; u = 1 - t
        x = u**3*p0[0] + 3*u*u*t*c1[0] + 3*u*t*t*c2[0] + t**3*p1[0]
        y = u**3*p0[1] + 3*u*u*t*c1[1] + 3*u*t*t*c2[1] + t**3*p1[1]
        dx = 3*u*u*(c1[0]-p0[0]) + 6*u*t*(c2[0]-c1[0]) + 3*t*t*(p1[0]-c2[0])
        dy = 3*u*u*(c1[1]-p0[1]) + 6*u*t*(c2[1]-c1[1]) + 3*t*t*(p1[1]-c2[1])
        n = math.hypot(dx, dy) or 1
        nx, ny = -dy/n, dx/n
        w = (w0 + (w1 - w0) * t) * math.sin(math.pi * min(1, t * 1.1 + 0.06)) ** 0.5 / 2
        left.append((x + nx*w, y + ny*w)); right.append((x - nx*w, y - ny*w))
    return ('poly', left + right[::-1])

def bounds(items):
    xs, ys = [], []
    for it in items:
        if it[0] == 'glyph':
            _, gs, g, t = it; bp = BoundsPen(gs); gs[g].draw(TransformPen(bp, t))
            if bp.bounds: xs += [bp.bounds[0], bp.bounds[2]]; ys += [bp.bounds[1], bp.bounds[3]]
        else:
            xs += [p[0] for p in it[1]]; ys += [p[1] for p in it[1]]
    return min(xs), min(ys), max(xs), max(ys)

def moved(items, dx=0, dy=0, sc=1):
    return [(it[0], it[1], it[2], (it[3][0]*sc, 0, 0, it[3][3]*sc, it[3][4]*sc + dx, it[3][5]*sc + dy)) if it[0] == 'glyph'
            else ('poly', [(x*sc + dx, y*sc + dy) for x, y in it[1]]) for it in items]

def path(items):
    out = []
    for it in items:
        if it[0] == 'glyph':  # glyph ghép (vd "É") cần đúng bộ glyph của font
            _, gs, g, t = it; sp = SVGPathPen(gs, ntos=fmt); gs[g].draw(TransformPen(sp, t)); out.append(sp.getCommands())
        else:
            out.append('M' + 'L'.join(f'{fmt(x)} {fmt(y)}' for x, y in it[1]) + 'Z')
    return ''.join(out)

def wordmark(serif, size, tracking):
    """MAMAE (E không dấu) + dấu sắc mảnh vẽ tay trên E."""
    items = run(serif, 'MAMAE', size, tracking, 0, 0)
    s = size / serif['head'].unitsPerEm
    ex = items[-1][3][4]; cap = 1500 * s  # cap height Bodoni Moda = 1500/2000
    p0 = (ex + 640 * s, -(cap + 330 * s)); p1 = (ex + 470 * s, -(cap + 95 * s))
    return items + [tapered(p0, p1, ((p0[0]+p1[0])/2 + 6*s, (p0[1]+p1[1])/2), size * 0.03, size * 0.012, steps=10)]  # dấu mảnh, gần bằng nét thanh

def atelier(size, x0, y0, tail=0):
    """Atelier (Pinyon Script) + râu chữ A: từ đáy đoạn cong ở chân trái chữ A, nét chạy DÀI XUỐNG dưới đường chân chữ
    rồi CONG LÊN về phía chữ đứng trước, đầu nét dừng sát chân chữ đó (không dính vào) — như logo mẫu.
    `tail`: khoảng nét râu vươn sang trái (đơn vị SVG); 0 = không có râu."""
    items = run(SCRIPT, 'Atelier', size, 0, x0, y0)
    if not tail:
        return items
    s = size / SCRIPT['head'].unitsPerEm
    P = lambda fx, fy: (x0 + fx * s, y0 - fy * s)     # tọa độ font (gốc = chân chữ A) → SVG
    p0 = P(55, 175)                                   # mọc ra từ đầu tròn ở chân trái chữ A (liền nét)
    c1 = P(20, -380)                                  # chảy dài xuống dưới đường chân chữ
    c2 = (x0 - tail * 0.8, y0 + 430 * s)              # vòng sang trái, điểm thấp nhất
    p1 = (x0 - tail, y0 - 110 * s)                    # cong lên, dừng sát chân chữ phía trước
    tail_poly = tapered3(p0, c1, c2, p1, size * 0.026, size * 0.004)
    # cùng chiều vẽ với nét của font (ngược chiều → chỗ chồng lên đầu tròn bị triệt tiêu thành lỗ trắng)
    return items + [('poly', tail_poly[1][::-1])]

def layouts(opsz):
    serif = serif_font(opsz)
    main = wordmark(serif, M * 0.74, 0.03)
    # Atelier đặt SÁT: nét cong chân trái chữ A (điểm trái nhất của chữ) đè nhẹ lên chân phải chữ "É"
    at = atelier(M * 0.92, 0, M * 0.06)
    hz = main + moved(at, dx=bounds(main)[2] - bounds(at)[0] - M * 0.05)
    main_s = wordmark(serif, M * 0.74, 0.06)
    at_s = atelier(M * 0.62, 0, M * 0.36)
    at_s = moved(at_s, dx=bounds(main_s)[2] - bounds(at_s)[2] + M * 0.02)  # canh phải theo mép "É"
    return {'horizontal': hz, 'stacked': main_s + at_s}

def svg_file(name, items, pad, fg, bg=None):
    x0, y0, x1, y1 = bounds(items); w, h = x1-x0+2*pad, y1-y0+2*pad
    rect = f'<rect x="{x0-pad:.1f}" y="{y0-pad:.1f}" width="{w:.1f}" height="{h:.1f}" fill="{bg}"/>' if bg else ''
    open(f'{OUT}/{name}.svg', 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0-pad:.1f} {y0-pad:.1f} {w:.1f} {h:.1f}" width="{w:.0f}" height="{h:.0f}" '
        f'role="img" aria-label="MAMAÉ Atelier"><title>MAMAÉ Atelier</title>{rect}<path fill="{fg}" d="{path(items)}"/></svg>\n')

web = {}
for opsz, suffix in [(96, ''), (11, '-small')]:  # -small: nét thanh dày hơn cho cỡ nhỏ
    for name, items in layouts(opsz).items():
        pad = 40 if name == 'horizontal' else 50
        base = f'mamae-atelier-{name}{suffix}'
        svg_file(f'{base}-black', items, pad, '#111111')
        svg_file(f'{base}-white', items, pad, '#FFFFFF')
        svg_file(f'{base}-white-on-black', items, pad, '#FFFFFF', '#111111')
        x0, y0, x1, y1 = bounds(items)
        web[f'{name}{suffix}'] = {'w': round(x1 - x0, 1), 'h': round(y1 - y0, 1), 'd': path(moved(items, -x0, -y0))}

if FAVICON:
  fav = wordmark(serif_font(24), 100, 0)[4:]  # chữ E + dấu mảnh
  x0, y0, x1, y1 = bounds(fav); sc = 23 / (y1 - y0)
  fav = moved(fav, dx=16 - (x0 + x1) / 2 * sc, dy=16.5 - (y0 + y1) / 2 * sc, sc=sc)
  open(FAVICON, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="4" fill="#111111"/><path fill="#FFFFFF" d="{path(fav)}"/></svg>\n')

open(JS, 'w').write('// TỰ SINH bởi script dựng logo (Bodoni Moda + Pinyon Script → đường nét, kèm dấu sắc mảnh vẽ tay; Atelier đặt sát chạm chân É).\n'
                    '// Đừng sửa tay. Đơn vị: 1em = 200. Khóa: horizontal / stacked (+ "-small": nét thanh dày hơn cho cỡ nhỏ).\n'
                    f'const LOGO_PATHS = {json.dumps(web, ensure_ascii=False)};\nexport default LOGO_PATHS;\n')
print('ok', {k: (v['w'], v['h']) for k, v in web.items()})
