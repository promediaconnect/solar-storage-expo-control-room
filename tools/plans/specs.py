from gen import *

def H1(s):
    room(s, 587, 234, 718, 353, 'AHU ROOM', 'br', 21)
    s.text(790, 283, 'Towards', 16, 'Inter', 400, '#333', 'middle'); s.text(790, 302, 'Convention Center', 16, 'Inter', 400, '#333', 'middle')
    s.line(861, 230, 861, 341, 1.4)
    stair(s, 906, 285, 38); s.text(887, 318, 'UP', 6, 'Inter', 700, '#555', 'middle')
    room(s, 997, 234, 1136, 353, 'AHU ROOM', 'br', 21)
    s.line(58, 413, 170, 413, 2)
    stair(s, 112, 495, 27, rot=90)
    s.add('<path d="M80,533 H57.5 V704" fill="none" stroke="#111" stroke-width="4"/>')
    s.line(57, 707, 169, 707, 1.6)
    red_arrow(s, 69, 645)
    s.text(127, 641, 'ENTRANCE', 21, 'Barlow', 500, LABEL, 'middle', rot=-90, ls=0.6)
    s.text(150, 641, 'HALL # 02', 21, 'Barlow', 500, LABEL, 'middle', rot=-90, ls=0.6)
    room(s, 58, 890, 200, 1010, 'WASHROOM', None, 23); room(s, 200, 890, 318, 1010, 'AHU ROOM', 'tl', 23)
    s.line(466, 888, 466, 1009, 1.6)
    for x in (600, 708, 799): s.rect(x, 915, 11, 11, '#111', 'none', 0)
    s.text(765, 1024, 'CARGO GATE', 17, 'Barlow', 500, INK, 'middle', ls=0.6)
    s.line(999.5, 905, 999.5, 1010, 1.6)
    stair(s, 1094, 963, 41); s.text(1110, 930, 'UP', 6, 'Inter', 700, '#555', 'middle')
    room(s, 1140, 890, 1275, 1010, 'EXIT GATE', None, 23); room(s, 1275, 890, 1408, 1010, 'AHU ROOM', 'tl', 23); room(s, 1408, 890, 1549, 1010, 'WASHROOM', None, 23)

def H2(s):
    L = LABEL
    s.line(37.5, 393, 167, 393, 1.6); s.line(37.5, 529, 167, 529, 1.6)
    stair(s, 114, 487, 33, rot=90); s.text(142, 478, 'UP', 6, 'Inter', 700, '#555', 'middle')
    room(s, 620, 230, 731, 331, 'AHU ROOM', 'br', 19, L)
    s.add('<g fill="none" stroke="#2b2b2b" stroke-width="1"><rect x="632" y="317.5" width="51" height="13.5"/><line x1="645" y1="317.5" x2="645" y2="331"/><line x1="658" y1="317.5" x2="658" y2="331"/></g>')
    s.text(787, 229, '23x26 SQFT', 6.5, 'Inter', 700, '#333', 'middle')
    stair(s, 877, 266, 26); s.text(868, 292, 'UP', 5, 'Inter', 700, '#555', 'middle')
    room(s, 904.5, 231, 1028.5, 332, 'AHU ROOM', 'br', 19, L)
    red_arrow(s, 46, 637)
    s.text(108, 635, 'ENTRANCE', 21, 'Barlow', 500, L, 'middle', rot=-90, ls=0.6)
    s.text(132, 635, 'HALL#3', 21, 'Barlow', 500, L, 'middle', rot=-90, ls=0.6)
    room(s, 46, 885, 188.6, 1005, 'WASHROOM', None, 22, L); room(s, 188.6, 885, 326, 1005, 'AHU ROOM', 'tli', 22, L)
    room(s, 326, 885, 461.4, 1005); s.text(393.7, 964, 'CARGO GATES', 17, 'Barlow', 400, L, 'middle', ls=1)
    room(s, 461.4, 885, 598.6, 929, 'LOCKERS', None, 17, L); room(s, 461.4, 929, 598.6, 1005)
    s.text(476, 967, 'A.T.M', 13, 'Barlow', 500, L, 'middle', rot=-90, ls=1)
    room(s, 598.6, 884.6, 1012, 1004); s.text(805, 901, 'ENTRANCE', 13, 'Barlow', 500, L, 'middle', ls=1)
    s.text(805, 970, 'MAIN RECEPTION', 50, 'Barlow', 400, L, 'middle', tl=372)
    for x in (670, 806, 927): s.text(x, 1019, 'IN', 12, 'Barlow', 600, L, 'middle')
    stair(s, 1104.6, 941, 36); s.text(1117, 912, 'UP', 5.5, 'Inter', 700, '#555', 'middle')
    s.line(1142, 889, 1142, 1004, 1.6)
    room(s, 1270.8, 884.6, 1405, 1004, 'AHU ROOM', 'tl', 22, L); room(s, 1405, 884.6, 1547.7, 1004, 'WASHROOM', None, 22, L)
    s.text(1500, 588, 'ENTRANCE', 21, 'Barlow', 500, L, 'middle', rot=90, ls=0.6)
    s.text(1477, 588, 'HALL#1', 21, 'Barlow', 500, L, 'middle', rot=90, ls=0.6)
    red_arrow(s, 1561, 582, left=False)

def H3(s):
    L = LABEL; G = '#c8c8c8'
    s.add(f'<circle cx="103" cy="471" r="36.5" fill="#fff" stroke="{G}" stroke-width="1.4"/>')
    s.text(103, 478, 'STAIRS', 18, 'Barlow SC', 700, INK, 'middle')
    red_arrow(s, 46.7, 562)
    s.text(106.7, 560, 'ENTRANCE', 21, 'Barlow', 500, L, 'middle', rot=-90, ls=0.6)
    s.text(132, 560, 'HALL # 4', 21, 'Barlow', 500, L, 'middle', rot=-90, ls=0.6)
    s.rect(521.7, 199, 560, 119, '#fff', G, 1.4)
    s.text(808, 289, 'RECEPTION', 116, 'Barlow SC', 700, '#000', 'middle', tl=524)
    s.text(526, 310, 'ENTRANCE', 12, 'Barlow', 500, L, 'start', ls=0.6)
    arrow_v(s, 831, 319, 364)
    # bottom band of rooms (light grey lines, like the plan)
    for x0, x1, lab in ((41,180,'WASH ROOM'),(180,319,'AHU ROOM'),(319,458.6,'CARGO GATE')):
        s.rect(x0, 868.6, x1-x0, 124.4, '#fff', G, 1.4); s.text((x0+x1)/2, 937, lab, 16.5, 'Barlow SC', 700, INK, 'middle')
    s.line(1003, 869, 1003, 992, 1.4, G)
    s.add(f'<circle cx="1079" cy="939" r="48.5" fill="#fff" stroke="{G}" stroke-width="1.4"/>')
    s.text(1079, 947, 'STAIRS', 22, 'Barlow SC', 700, INK, 'middle')
    s.line(1158, 869, 1158, 992, 1.4, G); s.line(1144.6, 992, 1558, 992, 1.4, G); s.line(1284.6, 869, 1558, 869, 1.4, G)
    s.line(1284.6, 869, 1284.6, 992, 1.4, G); s.line(1423, 869, 1423, 992, 1.4, G)
    s.text(1354, 939, 'AHU ROOM', 16.5, 'Barlow SC', 700, INK, 'middle'); s.text(1490, 939, 'WASH ROOM', 16.5, 'Barlow SC', 700, INK, 'middle')
    s.text(1446, 578, 'ENTRANCE', 21, 'Barlow', 500, L, 'middle', rot=90, ls=0.6)
    s.text(1411, 578, 'HALL# 2', 21, 'Barlow', 500, L, 'middle', rot=90, ls=0.6)
    red_arrow(s, 1528.6, 571, left=False)

SPEC = {
 '1': dict(size=(1600,1290), panel=panel_path(38,225,1561,1104,tab=(504,1101,193)), draw=[H1],
           arrows=dict(big_after_col=2, big_label='4M'), legend_y=1072, legend_x=[115,326,503,624,752,890,1055,1220,1430], footer_y=1187),
 '2': dict(size=(1600,1275), panel=panel_path(23,223,1548,1100,tab=(618,1024,212), tr=10), draw=[H2], hys=(69,110,183), hxs=(58,55), logo=(1192,28), footer_dx=-10,
           arrows=dict(big_after_col=2, big_label='7M'), legend_y=1040, legend_x=[46,274,464,595,731,879,1056,1234,1458], footer_y=1173,
           mezz_yellow=True),
 '3': dict(size=(1600,1263), panel=panel_path(38,209,1558,1083,tab=(501,1096,181)), draw=[H3], hys=(73,113,188), hxs=(53,61), logo=(1187,23), footer_dx=-5,
           arrows=dict(special={1:'3.5M'}), legend_y=1043, legend_x=[181,400,583,708,839,981,1153,1324], footer_y=1170),
}
