# Dump words / halfwords / bytes: python3 w.py GAME ADDR COUNT [w|h|b]
import sys, struct
ROMS = {'bn5tp': 'Megaman Battle Network 5 - Team Protoman (U).gba', 'bn5tc': 'Megaman Battle Network 5 - Team Colonel (U).gba',
        'bn4rs': 'Megaman Battle Network 4 - Red Sun (U).gba', 'bn4bm': 'Megaman Battle Network 4 - Blue Moon (U).gba',
        'bn6f': 'Megaman Battle Network 6 - Cybeast Falzar (U).gba'}
R = open('/home/claude/roms/' + ROMS[sys.argv[1]], 'rb').read(); a = int(sys.argv[2], 16) - 0x8000000; n = int(sys.argv[3], 0)
k = sys.argv[4] if len(sys.argv) > 4 else 'w'
f, s = {'w': ('<I', 4), 'h': ('<H', 2), 'b': ('<B', 1)}[k]
print(' '.join(hex(struct.unpack_from(f, R, a + s * i)[0]) for i in range(n)))
