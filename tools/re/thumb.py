# Minimal Thumb-1 (ARMv4T) disassembler for reading BN4/BN5 code, which have no public disassembly.
# Usage: python3 thumb.py ROM.gba 0xADDR [count]   (ADDR is a 0x08xxxxxx or file offset)
import struct, sys

R = lambda n: 'r%d' % n if n < 13 else ['sp', 'lr', 'pc'][n - 13]
COND = ['eq', 'ne', 'cs', 'cc', 'mi', 'pl', 'vs', 'vc', 'hi', 'ls', 'ge', 'lt', 'gt', 'le', 'al', 'nv']

def rlist(m, extra=None):
    regs = [R(i) for i in range(8) if m >> i & 1]
    if extra: regs.append(extra)
    return '{' + ','.join(regs) + '}'

def dis(rom, off, base=0x08000000):
    """Returns (text, size, literal_value_or_None, branch_target_or_None)."""
    h = struct.unpack_from('<H', rom, off)[0]
    pc = base + off
    top = h >> 13
    if h >> 11 == 3:  # add/sub
        op = 'sub' if h >> 9 & 1 else 'add'; rn = h >> 3 & 7; rd = h & 7; v = h >> 6 & 7
        return ('%s %s, %s, #%d' % (op, R(rd), R(rn), v) if h >> 10 & 1 else '%s %s, %s, %s' % (op, R(rd), R(rn), R(v))), 2, None, None
    if top == 0:
        op = ['lsl', 'lsr', 'asr'][h >> 11 & 3]; return '%s %s, %s, #%d' % (op, R(h & 7), R(h >> 3 & 7), h >> 6 & 31), 2, None, None
    if top == 1:
        op = ['mov', 'cmp', 'add', 'sub'][h >> 11 & 3]; return '%s %s, #0x%x' % (op, R(h >> 8 & 7), h & 0xFF), 2, None, None
    if h >> 10 == 0x10:
        ops = ['and', 'eor', 'lsl', 'lsr', 'asr', 'adc', 'sbc', 'ror', 'tst', 'neg', 'cmp', 'cmn', 'orr', 'mul', 'bic', 'mvn']
        return '%s %s, %s' % (ops[h >> 6 & 15], R(h & 7), R(h >> 3 & 7)), 2, None, None
    if h >> 10 == 0x11:
        op = h >> 8 & 3; rd = (h & 7) | (h >> 4 & 8); rs = h >> 3 & 15
        if op == 3: return ('blx ' if h >> 7 & 1 else 'bx ') + R(rs), 2, None, None
        return '%s %s, %s' % (['add', 'cmp', 'mov'][op], R(rd), R(rs)), 2, None, None
    if h >> 11 == 9:
        a = ((pc + 4) & ~3) + (h & 0xFF) * 4; v = struct.unpack_from('<I', rom, a - base)[0] if a - base + 4 <= len(rom) else None
        return 'ldr %s, =0x%x  @0x%x' % (R(h >> 8 & 7), v or 0, a), 2, v, None
    if h >> 12 == 5:
        ops = ['str', 'strh', 'strb', 'ldrsb', 'ldr', 'ldrh', 'ldrb', 'ldrsh']
        return '%s %s, [%s, %s]' % (ops[h >> 9 & 7], R(h & 7), R(h >> 3 & 7), R(h >> 6 & 7)), 2, None, None
    if top == 3:
        b = h >> 12 & 1; l = h >> 11 & 1; o = h >> 6 & 31
        return '%s %s, [%s, #0x%x]' % (('ldr' if l else 'str') + ('b' if b else ''), R(h & 7), R(h >> 3 & 7), o if b else o * 4), 2, None, None
    if h >> 12 == 8:
        return '%s %s, [%s, #0x%x]' % ('ldrh' if h >> 11 & 1 else 'strh', R(h & 7), R(h >> 3 & 7), (h >> 6 & 31) * 2), 2, None, None
    if h >> 12 == 9:
        return '%s %s, [sp, #0x%x]' % ('ldr' if h >> 11 & 1 else 'str', R(h >> 8 & 7), (h & 0xFF) * 4), 2, None, None
    if h >> 12 == 10:
        return 'add %s, %s, #0x%x' % (R(h >> 8 & 7), 'sp' if h >> 11 & 1 else 'pc', (h & 0xFF) * 4), 2, None, None
    if h >> 8 == 0xB0:
        return '%s sp, #0x%x' % ('sub' if h >> 7 & 1 else 'add', (h & 0x7F) * 4), 2, None, None
    if h >> 9 & 0x7B == 0x5A and h >> 12 == 0xB:
        if h >> 11 & 1: return 'pop ' + rlist(h & 0xFF, 'pc' if h >> 8 & 1 else None), 2, None, None
        return 'push ' + rlist(h & 0xFF, 'lr' if h >> 8 & 1 else None), 2, None, None
    if h >> 12 == 12:
        return '%s %s!, %s' % ('ldmia' if h >> 11 & 1 else 'stmia', R(h >> 8 & 7), rlist(h & 0xFF)), 2, None, None
    if h >> 12 == 13:
        c = h >> 8 & 15
        if c == 15: return 'swi 0x%x' % (h & 0xFF), 2, None, None
        o = (h & 0xFF) - (0x100 if h & 0x80 else 0); t = pc + 4 + o * 2
        return 'b%s 0x%x' % (COND[c], t), 2, None, t
    if h >> 11 == 0x1C:
        o = (h & 0x7FF) - (0x800 if h & 0x400 else 0); t = pc + 4 + o * 2
        return 'b 0x%x' % t, 2, None, t
    if h >> 11 == 0x1E:
        h2 = struct.unpack_from('<H', rom, off + 2)[0]
        if h2 >> 11 == 0x1F:
            o = ((h & 0x7FF) << 12) | ((h2 & 0x7FF) << 1)
            if o & 0x400000: o -= 0x800000
            t = pc + 4 + o
            return 'bl 0x%x' % t, 4, None, t
    return '.hword 0x%04x' % h, 2, None, None

def listing(rom, addr, count=40):
    off = addr - 0x08000000 if addr >= 0x08000000 else addr
    out = []
    for _ in range(count):
        t, n, lit, tgt = dis(rom, off)
        out.append('%08x: %s' % (off + 0x08000000, t))
        off += n
    return out

if __name__ == '__main__':
    rom = open(sys.argv[1], 'rb').read()
    print('\n'.join(listing(rom, int(sys.argv[2], 0), int(sys.argv[3]) if len(sys.argv) > 3 else 40)))
