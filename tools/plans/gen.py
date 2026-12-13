# Vector hall plans for Solar & Storage Pakistan 2027.
# Writes, for each hall: plan_N.svg (static artwork, used by the website under the live booths)
import base64, json, math, re, sys
from xml.sax.saxutils import escape as X

V = '/home/claude/vend/node_modules/@fontsource'
def font(fam, path, w):
    b = base64.b64encode(open(f'{V}/{path}','rb').read()).decode()
    return f"@font-face{{font-family:'{fam}';font-weight:{w};src:url(data:font/woff2;base64,{b}) format('woff2')}}"
FONTS = ''.join([
    font('Poppins','poppins/files/poppins-latin-500-normal.woff2',500),
    font('Poppins','poppins/files/poppins-latin-600-normal.woff2',600),
    font('Poppins','poppins/files/poppins-latin-700-normal.woff2',700),
    font('Barlow','barlow/files/barlow-latin-400-normal.woff2',400),
    font('Barlow','barlow/files/barlow-latin-500-normal.woff2',500),
    font('Barlow','barlow/files/barlow-latin-600-normal.woff2',600),
    font('Barlow','barlow/files/barlow-latin-700-normal.woff2',700),
    font('Barlow SC','barlow-semi-condensed/files/barlow-semi-condensed-latin-700-normal.woff2',700),
    font('Inter','inter/files/inter-latin-400-normal.woff2',400),
    font('Inter','inter/files/inter-latin-700-normal.woff2',700),
])
LOGO = 'data:image/png;base64,' + base64.b64encode(open('/home/claude/vec/logo_white.png','rb').read()).decode()

GREEN='#2e7438'; YELLOW='#f9e311'; INK='#1f1f1f'; LINE='#2b2b2b'; BLUE='#3d5a99'; LABEL='#47629a'

class S:
    def __init__(s, w, h): s.w, s.h, s.p = w, h, []
    def add(s, x): s.p.append(x)
    def text(s, x, y, t, size, fam='Barlow', weight=500, fill=INK, anchor='start', rot=0, ls=None, style='', tl=None):
        tr = f' transform="rotate({rot} {x} {y})"' if rot else ''
        l = f' letter-spacing="{ls}"' if ls is not None else ''
        if tl: l += f' textLength="{tl}" lengthAdjust="spacingAndGlyphs"'
        s.add(f'<text x="{x}" y="{y}" font-family="{fam}" font-size="{size}" font-weight="{weight}" fill="{fill}" text-anchor="{anchor}"{l}{tr}{style}>{X(t)}</text>')
    def rect(s, x, y, w, h, fill='none', stroke=LINE, sw=1.3, rx=0, extra=''):
        s.add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{extra}/>')
    def line(s, x1, y1, x2, y2, sw=1.3, stroke=LINE):
        s.add(f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{stroke}" stroke-width="{sw}"/>')
    def svg(s):
        return (f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 {s.w} {s.h}" width="{s.w}" height="{s.h}">'
                f'<defs><style>{FONTS}</style>'
                '<filter id="psh" x="-5%" y="-5%" width="110%" height="115%"><feDropShadow dx="7" dy="8" stdDeviation="3" flood-color="#0b2a10" flood-opacity=".55"/></filter>'
                '<filter id="tsh" x="-5%" y="-5%" width="115%" height="125%"><feDropShadow dx="3.5" dy="4.5" stdDeviation="0.8" flood-color="#0d2a14" flood-opacity=".95"/></filter>'
                '<filter id="lsh" x="-5%" y="-5%" width="115%" height="120%"><feDropShadow dx="2" dy="3" stdDeviation="1.5" flood-color="#000" flood-opacity=".35"/></filter>'
                '<filter id="bsh" x="-10%" y="-10%" width="125%" height="130%"><feDropShadow dx="3" dy="3" stdDeviation="2" flood-color="#000" flood-opacity=".28"/></filter>'
                '</defs>' + ''.join(s.p) + '</svg>')

def panel_path(x0, y0, x1, y1, tab=None, r=22, tr=13, notch=None):
    # rounded rectangle with an optional raised tab on the top edge (tab = (tx0, tx1, ty))
    d = f'M{x0+r},{y0} '
    if tab:
        tx0, tx1, ty = tab
        d += f'L{tx0},{y0} L{tx0},{ty+tr} Q{tx0},{ty} {tx0+tr},{ty} L{tx1-tr},{ty} Q{tx1},{ty} {tx1},{ty+tr} L{tx1},{y0} '
    d += f'L{x1-r},{y0} Q{x1},{y0} {x1},{y0+r} '
    if notch:   # right-edge notch (hall 2): (ny0, ny1, nx)
        ny0, ny1, nx = notch
        d += f'L{x1},{ny0} L{nx},{ny0} L{nx},{ny1} L{x1},{ny1} '
    d += f'L{x1},{y1-r} Q{x1},{y1} {x1-r},{y1} L{x0+r},{y1} Q{x0},{y1} {x0},{y1-r} L{x0},{y0+r} Q{x0},{y0} {x0+r},{y0} Z'
    return d

def stair(s, cx, cy, r=38, rot=0, up=(-1,1), label=True):
    # spiral stair icon: ring of steps with a gap, centre disc, STAIR text
    g = [f'<g transform="rotate({rot} {cx} {cy})" stroke="#9a9a9a" fill="none" stroke-width=".8">']
    ri = r*0.42
    g.append(f'<path d="M{cx+ r*math.cos(math.radians(130))},{cy+ r*math.sin(math.radians(130))} A{r},{r} 0 1 1 {cx+ r*math.cos(math.radians(100))},{cy+ r*math.sin(math.radians(100))}"/>')
    g.append(f'<path d="M{cx+ r*.82*math.cos(math.radians(130))},{cy+ r*.82*math.sin(math.radians(130))} A{r*.82},{r*.82} 0 1 1 {cx+ r*.82*math.cos(math.radians(100))},{cy+ r*.82*math.sin(math.radians(100))}"/>')
    g.append(f'<circle cx="{cx}" cy="{cy}" r="{ri}"/>')
    for a in range(135, 450, 9):
        t = math.radians(a)
        g.append(f'<line x1="{cx+ri*math.cos(t):.1f}" y1="{cy+ri*math.sin(t):.1f}" x2="{cx+r*math.cos(t):.1f}" y2="{cy+r*math.sin(t):.1f}"/>')
    g.append('</g>')
    s.add(''.join(g))
    if label:
        s.text(cx, cy+2.5, 'STAIR', max(6, r*0.2), 'Inter', 700, '#555', 'middle')

def arrow_h(s, x0, x1, y, label, big=False):
    cx = (x0+x1)/2
    if big:   # main aisle: dotted arrows + big label
        s.text(cx, y+6, label, 15, 'Barlow', 600, BLUE, 'middle')
        for a, b, hd in ((x0+3, cx-17, x0+3), (cx+17, x1-3, x1-3)):
            s.add(f'<line x1="{a}" y1="{y}" x2="{b}" y2="{y}" stroke="{BLUE}" stroke-width="1.2" stroke-dasharray="2 1.6"/>')
            s.add(f'<line x1="{hd}" y1="{y-4}" x2="{hd}" y2="{y+4}" stroke="{BLUE}" stroke-width="1.2"/>')
        s.add(f'<path d="M{x0+3},{y} l5,-3 v6 z M{x1-3},{y} l-5,-3 v6 z" fill="{BLUE}"/>')
    else:
        s.text(cx, y+3.6, label, 10.5, 'Barlow', 600, BLUE, 'middle')
        w = 4 + 3.3*len(label)
        s.add(f'<path d="M{cx-w-1},{y} h-9 M{cx+w+1},{y} h9" stroke="#444" stroke-width="1"/>'
              f'<path d="M{cx-w-11},{y} l4,-2.6 v5.2 z M{cx+w+11},{y} l-4,-2.6 v5.2 z" fill="#444"/>')

def arrow_v(s, x, y0, y1, label='3M'):
    cy = (y0+y1)/2
    s.text(x+3.6, cy, label, 10.5, 'Barlow', 600, BLUE, 'middle', rot=90)
    s.add(f'<path d="M{x},{y0+2} V{cy-10} M{x},{y1-2} V{cy+10}" stroke="#444" stroke-width="1"/>'
          f'<path d="M{x},{y0+1} l-2.6,4 h5.2 z M{x},{y1-1} l-2.6,-4 h5.2 z" fill="#444"/>')

def room(s, x0, y0, x1, y1, label='', gate=None, size=19, ink=INK):
    s.rect(x0, y0, x1-x0, y1-y0, '#fff')
    if label:
        lines = label.split('\n'); lh = size*1.05
        for i, l in enumerate(lines):
            s.text((x0+x1)/2, (y0+y1)/2 + size*0.36 + (i-(len(lines)-1)/2)*lh, l, size*0.98, 'Barlow', 400, ink, 'middle', ls=1.3)
    if gate:   # 'br' bottom-right or 'tl' top-left (outside, above)
        if gate == 'br': s.text(x1-6, y1-5, 'GATE', 9.5, 'Barlow', 600, ink, 'end', ls=0.3)
        if gate == 'tl': s.text(x0+5, y0-2, 'GATE', 9.5, 'Barlow', 600, ink, 'start', ls=0.3)
        if gate == 'tli': s.text(x0+5, y0+11, 'GATE', 9.5, 'Barlow', 600, ink, 'start', ls=0.3)

def red_arrow(s, x, y, left=True, sc=1.0):
    w, h = 36*sc, 24*sc
    if left: d = f'M{x},{y} l{h/2+2},{-h/2} v{h*0.28} h{w-h/2-2} v{h*0.44} h{-(w-h/2-2)} v{h*0.28} z'
    else:    d = f'M{x},{y} l{-(h/2+2)},{-h/2} v{h*0.28} h{-(w-h/2-2)} v{h*0.44} h{w-h/2-2} v{h*0.28} z'
    s.add(f'<path d="{d}" fill="#e5262a"/>')

def header(s, hall, dy=0, ys=(77,122,200), logo=(1193,33), xs=(57,50)):
    # faint decorative swooshes
    s.add('<g fill="none" stroke="#6fae4e" stroke-opacity=".28" stroke-width="1.2">'
          '<path d="M748,215 C770,140 790,80 820,0"/><path d="M760,215 C785,140 806,80 838,0"/><path d="M772,215 C798,140 822,80 856,0"/></g>')
 
    s.text(xs[0], ys[0], '9 -10 -11 APRIL 2027', 36, 'Poppins', 500, '#fff', tl=340)
    s.text(xs[0], ys[1], 'EXPO CENTER LAHORE', 34, 'Poppins', 500, '#fff', tl=378)
    s.add(f'<text x="{xs[1]}" y="{ys[2]}" font-family="Poppins" font-size="80" font-weight="700" fill="{YELLOW}" filter="url(#tsh)" letter-spacing="-0.5">HALL # 0{hall}</text>')
    s.add(f'<image href="{LOGO}" x="{logo[0]}" y="{logo[1]}" width="364" height="160.5" filter="url(#lsh)"/>')

def footer(s, hall, y=1187, dx=0):
    s.add(f'<g transform="translate({dx} 0)">')
    s.text(813, y, 'For Information Contact: Hamzah Hameed', 28, 'Poppins', 600, '#fff', 'middle')
    yy = y+53
    # phone
    s.add(f'<path transform="translate(263 {yy-24}) scale(1.15)" fill="#fff" d="M6.6 10.8a15 15 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.3 11.4 11.4 0 0 0 3.6.6 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.3.2 2.5.6 3.6a1 1 0 0 1-.3 1z"/>')
    s.text(298, yy, '+92 321-1290345', 24, 'Inter', 400, '#fff')
    s.add(f'<path transform="translate(526 {yy-22}) scale(1.25)" fill="#fff" d="M2 4h20v2l-10 6L2 6zM2 8l10 6 10-6v10H2z"/>')
    s.text(589, yy, 'info@solarstoragepakistan.com', 24, 'Inter', 400, '#fff')
    s.add(f'<g transform="translate(985 {yy-22}) scale(1.05)" fill="none" stroke="#fff" stroke-width="2.4"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2c3 3 4 6 4 10s-1 7-4 10c-3-3-4-6-4-10s1-7 4-10z"/></g>')
    s.text(1017, yy, 'www.solarstoragepakistan.com', 24, 'Inter', 400, '#fff')
    # PSA logo (vector)
    px, py = 52-dx, y-4
    s.add(f'<rect x="{px}" y="{py}" width="157" height="64" rx="8" fill="#fff"/>')
    sq = []
    for i in range(3):
        for j in range(3):
            sq.append(f'<rect x="{px+9+j*10.5}" y="{py+9+i*9.5}" width="9" height="8" rx="1.6" fill="{"#2a4f96" if (i+j)%2==0 else "#3e6fc0"}"/>')
    s.add(''.join(sq))
    s.text(px+44, py+43, 'PSA', 44, 'Inter', 700, '#2a4f96', ls=-1)
    s.text(px+145, py+17, '®', 9, 'Inter', 400, '#2a4f96', 'middle')
    s.text(px+78, py+56, 'PAKISTAN SOLAR ASSOCIATION', 7.4, 'Inter', 700, '#2a4f96', 'middle', ls=0.2)
    # hall indicator
    hx, hy = 1395, y+20
    def tag(cx, cy, ang, label, on):
        fill = YELLOW if on else 'none'; ink = '#1d1d1d' if on else '#fff'
        return (f'<g transform="translate({cx} {cy}) rotate({ang})"><rect x="-34" y="-14" width="68" height="28" fill="{fill}" stroke="#fff" stroke-width="1.2"/>'
                f'<text x="0" y="4.5" font-family="Inter" font-size="12" fill="{ink}" text-anchor="middle">{label}</text></g>')
    s.add(tag(1393, y+12, 45, 'HALL 3', hall==3))
    s.add(tag(1470, y+42, 0, 'HALL 2', hall==2))
    s.add(tag(1543, y+12, -45, 'HALL 1', hall==1))
    s.add(f'<path d="M1417,{y+36} L1436,{y+42} M1504,{y+42} L1520,{y+36}" stroke="#fff" stroke-width="1.2"/>')
    s.add('</g>')

def legend(s, y, items):
    # items: (x, kind, label) ; kinds: grey, wc, ahu, yellow, cargo, entrance, exit, green, pillar
    col = {'grey':'#777','ahu':'#777','yellow':'#f6df1e','cargo':'#9a9a9a','entrance':'#fff','exit':'#2b2b2b','green':'#9ccc6a','pillar':'#bdbdbd','wc':'#555','ygreen':'#f2e67d'}
    for x, kind, label in items:
        stroke = '#333' if kind in ('entrance',) else ('#888' if kind=='cargo' else 'none')
        s.rect(x, y-13, 26, 26, col[kind], stroke, 1.2)
        if kind == 'wc':
            s.add(f'<g fill="#fff"><circle cx="{x+8}" cy="{y-6}" r="2.2"/><rect x="{x+5.5}" y="{y-3}" width="5" height="10" rx="1.5"/><circle cx="{x+18}" cy="{y-6}" r="2.2"/><path d="M{x+15},{y+7} l3,-10 l3,10z"/></g>')
        lines = label.split('\n')
        if len(lines) == 1: s.text(x+30, y+6, label, 15.5, 'Barlow', 600, INK, ls=0.9)
        else:
            s.text(x+30, y-2, lines[0], 12, 'Barlow', 600, INK, ls=0.4); s.text(x+30, y+12, lines[1], 12, 'Barlow', 600, INK, ls=0.4)

STD_LEGEND = lambda xs: list(zip(xs, ['grey','wc','ahu','yellow','cargo','entrance','exit','green','pillar'][:len(xs)],
    ['INTER LINK GATE','LADIES&GENTS\nWASHROOM','AHU\nROOM','3X3\nMETER','CARGO\nGATE','ENTRANCE','EXIT GATE','UNDER\nMEZZANINE STALL','PILLAR']))

def aisle_arrows(s, blocks, big_after_col=None, big_label='4M', small='3M', special=None):
    # main grid: blocks between x 220..1380 and y 340..880 arranged in rows/cols
    grid = [b for b in blocks if 215 < b[0] < 1400 and 340 < b[1] < 880 and b[5]=='g']
    rows = {}
    for b in grid:
        key = min(rows, key=lambda k: abs(k-b[1]), default=None)
        if key is None or abs(key-b[1]) > 40: key = b[1]; rows[key] = []
        rows[key].append(b)
    rk = sorted(rows)
    cols_x = sorted({round(b[0]/40)*40 for b in grid})
    for ri, k in enumerate(rk):
        row = sorted(rows[k], key=lambda b: b[0])
        for ci in range(len(row)-1):
            a, b = row[ci], row[ci+1]
            y = (a[1]+a[3]/2 + b[1]+b[3]/2)/2
            lab = (special or {}).get(ci, small)
            arrow_h(s, a[0]+a[2]+2, b[0]-2, round(y,1), big_label if ci == big_after_col else lab, big=(ci == big_after_col))
    # vertical arrows between consecutive rows (same column)
    for ri in range(len(rk)-1):
        for a in rows[rk[ri]]:
            bb = [b for b in rows[rk[ri+1]] if abs((b[0]+b[2]/2)-(a[0]+a[2]/2)) < 40]
            if bb:
                b = bb[0]; x = round((a[0]+a[2]/2 + b[0]+b[2]/2)/2, 1)
                arrow_v(s, x, a[1]+a[3]+3, b[1]-3)

def build(hall, spec, blocks):
    W, H = spec['size']
    s = S(W, H)
    s.add(f'<rect width="{W}" height="{H}" fill="{GREEN}"/>')
    header(s, hall, 0, spec.get('hys',(77,122,200)), spec.get('logo',(1193,33)), spec.get('hxs',(57,50)))
    s.add(f'<path d="{spec["panel"]}" fill="#fff" filter="url(#psh)"/>')
    for f in spec['draw']: f(s)
    aisle_arrows(s, blocks, **spec.get('arrows', {}))
    items = STD_LEGEND(spec['legend_x'])
    if spec.get('mezz_yellow'): items = [(x, 'ygreen' if k=='green' else k, l) for x,k,l in items]
    legend(s, spec['legend_y'], items)
    footer(s, hall, spec['footer_y'], spec.get('footer_dx',0))
    return s.svg()

if __name__ == '__main__':
    import specs
    blocks = json.loads(re.search(r'HALL_BLOCKS=(\{.*?\});', open('/home/claude/app/js/maps-data.js').read()).group(1))
    for h in sys.argv[1:] or ['1','2','3']:
        svg = build(int(h), specs.SPEC[h], blocks[h])
        open(f'/home/claude/vec/plan_{h}.svg','w').write(svg)
        print('plan', h, len(svg)//1024, 'KB')
