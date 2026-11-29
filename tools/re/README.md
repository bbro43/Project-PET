# Reverse-engineering tools (BN4 / BN5 have no public disassembly)

Working tools used to read the BN4 and BN5 ROMs' code. They print to the terminal; nothing they produce is committed
except offsets and numbers written by hand into data/ and documentation/. Paths inside point at the session's working
folders (ROMs in /home/claude/roms, the bn6f disassembly in /home/claude/untrusted/ref/bn6f); adjust as needed.

- `thumb.py ROM ADDR [count]` — a small Thumb-1 disassembler.
- `bn6syms.py` — BN6 symbol addresses from the bn6f disassembly labels (writes bn6f.syms).
- `sigmatch.py ROM out.syms [REFROM refsyms]` — names functions in another game by matching BN6 (or BN5) function shapes
  (bl targets and literal offsets masked), then follows calls of matched pairs. BN5: ~2,550 functions; BN4: ~670.
- `fam.py GAME family N | t1|t3|t4 N | fn ADDR` — an attack family, object or function with its phase tables followed,
  one line per function, calls named.
- `d.py GAME ADDR|NAME` — one function, one instruction per line.
- `soulsprites.py` — registry entries for the BN5 / BN4 Soul sprites.

Key addresses: documentation/audit/2026-11-28-bn5-bn4-navigation.md.
