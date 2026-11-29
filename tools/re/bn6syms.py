# Builds BN6 (Falzar) symbol addresses from the bn6f disassembly: address-named labels (sub_8XXXXXX, loc_, off_, byte_...)
# anchor the count; named labels in between get the counted address. A segment whose count does not land on the next
# anchor is dropped. Output: bn6f.syms (name addr func?) next to this script.
import re, glob, os, struct
REF = '/home/claude/untrusted/ref/bn6f'
ROM = open('/home/claude/roms/Megaman Battle Network 6 - Cybeast Falzar (U).gba', 'rb').read()
ANCH = re.compile(r'_(8[0-9A-Fa-f]{6})$')
LABEL = re.compile(r'^([A-Za-z_][\w]*):{1,2}')
out = {}; funcs = set(); bad = 0; good = 0

def items(s):
    s = s.split('//')[0]
    return [x for x in s.split(',') if x.strip()]

for f in sorted(glob.glob(REF + '/asm/*.s')):
    addr = None; pend = []; align_next = 0
    for raw in open(f, errors='ignore'):
        line = raw.split('//')[0].split('/*')[0].rstrip()
        if not line.strip(): continue
        st = line.strip()
        m = re.match(r'thumb_func_start\s+(\w+)', st)
        if m: funcs.add(m.group(1))
        if st.startswith('thumb_func_end'): continue
        if st.startswith('movflag'):
            if addr is not None: addr += 4
            continue
        if re.match(r'^\.\w+:', st): st = st[st.index(':') + 1:].strip()
        if not st: continue
        if st.startswith('thumb_func_start') or st.startswith('thumb_local_start'):
            if addr is not None: addr = (addr + 1) & ~1
            continue
        if st.startswith('arm_func_start'):
            if addr is not None: addr = (addr + 3) & ~3
            continue
        lm = LABEL.match(st)
        if lm:
            name = lm.group(1); am = ANCH.search(name)
            if am:
                a = int(am.group(1), 16)
                if addr is not None and pend:
                    if addr == a:
                        for n, x in pend: out[n] = x
                        good += len(pend)
                    else: bad += len(pend)
                pend = []; addr = a
            elif addr is not None:
                pend.append((name, addr))
            st = st[lm.end():].strip()
            if not st: continue
        if addr is None: continue
        if st.startswith('.'):
            d = st.split()[0]; rest = st[len(d):]
            if d in ('.word', '.4byte', '.int', '.long'): addr += 4 * len(items(rest))
            elif d in ('.hword', '.2byte', '.short'): addr += 2 * len(items(rest))
            elif d == '.byte': addr += len(items(rest))
            elif d == '.balign': n = int(items(rest)[0], 0); addr = (addr + n - 1) // n * n
            elif d == '.align': n = 1 << int(items(rest)[0], 0); addr = (addr + n - 1) // n * n
            elif d in ('.skip', '.space'): addr += int(items(rest)[0], 0)
            elif d in ('.thumb', '.arm', '.syntax', '.global', '.thumb_func', '.type', '.size', '.equ', '.set', '.include', '.text', '.section', '.pool', '.ltorg', '.endm', '.macro', '.equiv', '.ifdef', '.endif', '.else', '.if', '.ifndef'):
                pass
            else:
                addr = None; pend = []  # unknown directive (incbin etc.): stop until the next anchor
            continue
        mn = st.split()[0]
        if mn.endswith(':'): continue
        if mn in ('bl', 'blh'): addr += 4
        elif mn.isidentifier() and len(mn) <= 6: addr += 2
        else: addr = None; pend = []  # a macro we don't size
with open(os.path.join(os.path.dirname(__file__), 'bn6f.syms'), 'w') as o:
    for n, a in sorted(out.items(), key=lambda x: x[1]): o.write('%s %x %d\n' % (n, a, n in funcs))
print('named', len(out), 'dropped', bad)
