# Sprite loads in an object's code: python3 objspr.py GAME t3|t4 N [span]
import sys, struct, subprocess
g, t, n = sys.argv[1], sys.argv[2], int(sys.argv[3], 0); span = int(sys.argv[4], 0) if len(sys.argv) > 4 else 0x400
OBJ = {'bn5tp': {'t1': 0x8003958, 't3': 0x8003B80, 't4': 0x8003F60}, 'bn4rs': {'t1': 0x8003A24, 't3': 0x8003C40, 't4': 0x8003F78}}
ROMS = {'bn5tp': 'Megaman Battle Network 5 - Team Protoman (U).gba', 'bn4rs': 'Megaman Battle Network 4 - Red Sun (U).gba'}
R = open('/home/claude/roms/' + ROMS[g], 'rb').read()
a = struct.unpack_from('<I', R, OBJ[g][t] + 4 * n - 0x8000000)[0] - 1
out = subprocess.run(['python3', '/home/claude/repo/pet/tools/re/rng.py', g, '%x' % a, '%x' % (a + span)], capture_output=True, text=True).stdout.split('\n')
print('%s %#x -> %x' % (t, n, a))
for i, l in enumerate(out):
    if 'sprite_load' in l: print('  ' + ' | '.join(x.split(': ', 1)[1] for x in out[max(0, i - 4):i + 1] if ': ' in x))
