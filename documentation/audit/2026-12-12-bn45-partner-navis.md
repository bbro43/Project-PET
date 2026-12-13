# BN4.5 partner Navis — abilities and sprites (checkpoint 2)

ROM: Rockman EXE 4.5 Real Operation (Japan), ROBR4J, SHA-1 f89ef4ca8ec1823eb75fa184f2d0f9e66cc78a59. Addresses are GBA
addresses. Nothing from the ROM is in the repo; the app reads these places from the owner's copy.

## Navi index

NaviStats byte 0x24 is the partner Navi index (0 MegaMan … 22 Bass; names in the text archive 0x778A4C, entries 13 and 14
are "XX"). Read by GetBattleNaviStatsByte-like getters 0x800E3DC / 0x800E35C.

## Charge shot

- 0x800C6BC: if the index isn't 0, copies 4 bytes of table 0x8019C38 + 4 × index into AIData +0xC…+0xF.
- Those 16 entries (64 bytes) equal BN4 Red Sun's Soul table 0x80184F0 byte for byte. Byte 3 is the B power attack (the charge
  shot): Roll 0x22, GutsMan 0x24, WindMan 0x09, SearchMan 0x0A, FireMan 0x0C, ThunderMan 0x58, ProtoMan 0x3E, NumberMan 0x11,
  MetalMan 0x13, JunkMan 0x61, AquaMan 0x23, WoodMan 0x57, StarMan (15) 0x01 = MegaMan's Charge Shot.
- Attack jumptable 0x80B4550 (thumb pointers): entry 0x1B → 0x80B593C, whose state handler 0x80B595C is BN4's RollSoul handler
  (0x80EC594) instruction for instruction (animation 0xA, shot at counter 2). The other Souls' handlers were not compared one
  by one; taken as the same code since the whole table and Roll's handler match.
- Charge times: table 0x8019800 (5 halfwords by power attack, read at 0x800C6A6 with the Charge level), BN4's 0x80180B8 byte
  for byte.
- Bytes 0–2 (WindMan 0x6B, FireMan 0x66, ProtoMan 0x0F, MetalMan 0x0B / 0x0D, AquaMan 0x15) are other power attacks; not
  simulated yet.
- Index 16–22 (ShadowMan … Bass) read past the 16 entries into table 0x8019C78 (a 6-byte-row table used at 0x800C084). Their
  real abilities must come from elsewhere: not traced yet. IceMan, PlantMan and Bass wait on this.

## Sprites

- Battle: sprite category 8 (category table 0x802B374, byte offset 8 → list 0x802B3F4); [category, id] by index from
  0x80196BC. Roll 1, GutsMan 2, WindMan 3, FireMan 5, ThunderMan 6, MetalMan 9, JunkMan 10, AquaMan 11, WoodMan 12,
  StarMan 26. All uncompressed, 19–20 animations laid out like the player's (0 stand, 3 warp, 0xA / 0xD / 0xE the Soul
  charge poses). Hashes in data/registry.json (bn45roll …).
- Net sprite and mugshot: one id by index, table 0x8021AAC (copy at 0x806D7D8 with 0xFF for the XX slots): 17 18 19 2B 30 26
  2F 1B 27 2C 31 28 1E 20 24 34 32 40 38 1C 41 3F 39. Net sprites in category 0x18's list 0x802B76C, mugshots in category
  0x20's list 0x802B8FC, same id. This corrects checkpoint 1's by-eye ids for ThunderMan (0x2F), AquaMan (0x28),
  StarMan (0x34), IceMan (0x1C) and ElecMan (0x41).
- Net palette: the NPC variation table 0x806E830 (found from BN4's lookup code shape) lists only ids 0x20–0x42 NPCs, none of
  the partner ids, so the game draws them with palette 0, as the app does.

## App

data/link-navis.mjs (game 'bn45'), registry sprites bn45*, overworld.sources.bn45 (net sprites only), linkmugshots.bn45.
tools/re/bn45navis.py rebuilds the sprite entries. Face crop in the emotion window is app-chosen ([2, 12]).
