# BN5 / BN4 code map (for navigating without a disassembly)

Found with tools/re (Thumb disassembler + function-shape matching against the bn6f disassembly). Addresses are the US
ROMs'. BN5 Team ProtoMan and Team Colonel share almost all battle code addresses (checked: sprite list, form table
function, tables below unless noted).

| What | BN6 (Falzar) | BN5 (Team ProtoMan) | BN4 (Red Sun) |
|---|---|---|---|
| Sprite list (SpritePointersList) | 0x8032??? via 0x8002724 | 0x8032728 (TC 0x803272C) | 0x802793C (BM 0x8027940) |
| Object tables t1 / t3 / t4 | 0x8003C9C / 0x8003EC4 / 0x80042C8 | 0x8003958 / 0x8003B80 / 0x8003F60 | 0x8003A24 / 0x8003C40 / 0x8003F78 |
| AIAttackJumptable (family − 0x10) | 0x80EAC60 | 0x80EB42C (RunAIAttack 0x8018582) | — |
| Panel offset lists (REGIONS) | 0x8019B78 (47) | 0x80162A4 (32, same as BN6's first 32) | 0x80125B0 (26, same) |
| GetBattleNaviStatsByte (from object) | 0x8013774 | 0x8010DF6 | — |
| Form → sprite index | sub_800FC9E | 0x800DA3A (identity: TF n → index n) | — |
| Form element table | byte_80108B8 | 0x800E634 (read at 0x800E60E) | 0x800C964 |
| Form abilities (6 bytes / TF) | byte_8020354 (sub_800FEEC) | 0x801CA1C (0x800DCA0; TC 0x801CA16) | — |
| Power attack inits | off_80117D4 | 0x800F370 (loader 0x800F2F8) | — |
| Power attack charge times | powerAttackChargeTimes_8020404 | 0x801CA6C (0x801069A) | — |
| Damage base + step × level | sub_8012642 (cap 5) | 0x800FE5E (Attack + 1) | — |
| Soul names | — | team lists ("Medy", "Num"…) in compressed text | text list 0x748FC0 (RollSoul … WoodSoul) |
