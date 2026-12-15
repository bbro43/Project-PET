"""BN1-3 virus names -> the app's (family, version index), for the encounter tools (owner, 14 Dec 2026: the families with
heavy appearances on the thin net maps are added as their own (data/bn123-viruses.mjs); every other one is swapped for a
similar virus the app already has, keeping its version).

Version index: the app's families from BN6 and the BN1-3 ones count V1 / V2 / V3 as 0 / 1 / 2; BN4 / BN5 families list
each version with its EX, so V1 / V2 / V3 are 0 / 2 / 4.
"""
import re

ADDED = {  # the added families: each name -> its version in data/bn123-viruses.mjs
    'Canodumb': ('Canodumb', 0), 'Canodumb2': ('Canodumb', 1), 'Canodumb3': ('Canodumb', 2),
    'Fishy': ('Fishy', 0), 'Fishy2': ('Fishy', 1), 'Fishy3': ('Fishy', 2), 'FishyΩ': ('Fishy', 3),
    'Ratty': ('Ratty', 0), 'Ratty2': ('Ratty', 1), 'Ratty3': ('Ratty', 2), 'RattyΩ': ('Ratty', 3),
    'Beetle': ('Beetle', 0), 'Deetle': ('Beetle', 1), 'Geetle': ('Beetle', 2), 'BeetleΩ': ('Beetle', 3),
    'Slimer': ('Slimer', 0), 'Slimey': ('Slimer', 1), 'Slimest': ('Slimer', 2), 'SlimerΩ': ('Slimer', 3),
    'Scutz': ('Scuttle', 0), 'Scuttle': ('Scuttle', 1), 'Scuttler': ('Scuttle', 2), 'Scuttzer': ('Scuttle', 3), 'Scuttlest': ('Scuttle', 4), 'ScuttleΩ': ('Scuttle', 5),
    'Totem': ('Totem', 0), 'Totam': ('Totem', 1), 'Totun': ('Totem', 2), 'TotemΩ': ('Totem', 3),
    'Spooky': ('Spooky', 0), 'Spooky2': ('Spooky', 1), 'Spooky3': ('Spooky', 2),
    'Handy': ('Handy', 0), 'Handy2': ('Handy', 1), 'Handy3': ('Handy', 2),
    'Snapper': ('Snapper', 0), 'Snapper2': ('Snapper', 1), 'Snapper3': ('Snapper', 2),
    # added for the thin spots (owner, 14 Dec 2026: "about another 10 viruses")
    'Bunny': ('Bunny', 0), 'TuffBunny': ('Bunny', 1), 'MegaBunny': ('Bunny', 2), 'BunnyΩ': ('Bunny', 3),
    'HardHead': ('HardHead', 0), 'ColdHead': ('HardHead', 1), 'HotHead': ('HardHead', 2), 'HardHedΩ': ('HardHead', 3),
    'Mushy': ('Mushy', 0), 'Mashy': ('Mushy', 1), 'Moshy': ('Mushy', 2), 'MushyΩ': ('Mushy', 3),
    'Yort': ('Yort', 0), 'Yurt': ('Yort', 1), 'Yart': ('Yort', 2), 'YortΩ': ('Yort', 3),
    'Needler': ('Needler', 0), 'Nailer': ('Needler', 1), 'Spiker': ('Needler', 2), 'NeedlerΩ': ('Needler', 3),
    'Eleball': ('Eleball', 0), 'Elesphere': ('Eleball', 1), 'Eleglobe': ('Eleball', 2), 'EleballΩ': ('Eleball', 3),
    'MettFire': ('MettFire', 0), 'FullFire': ('MettFire', 1), 'DeathFire': ('MettFire', 2),
    'CanDevil': ('CanDevil', 0), 'CanDevil2': ('CanDevil', 1), 'CanDevil3': ('CanDevil', 2),
    'Flappy': ('Flappy', 0), 'Flappy2': ('Flappy', 1), 'Flappy3': ('Flappy', 2),
    'Sparky': ('Sparky', 0), 'Sparkler': ('Sparky', 1), 'Sparknoid': ('Sparky', 2),
    # BN2's Beetank family is BN3's Beetle line (bomb throwers)
    'Beetank': ('Beetle', 0), 'Beetank2': ('Beetle', 1), 'Beetank3': ('Beetle', 2),
}
SAME = {  # BN1-3 versions of families the app already has (the newest game's)
    'Mettaur': ('Mettaur', 1), 'Swordy': ('Swordy', 1), 'KillerEye': ('KillerEye', 1), 'DemonEye': ('KillerEye', 1, 1), 'JokerEye': ('KillerEye', 1, 2),
    'Quaker': ('Quaker', 1), 'Shaker': ('Quaker', 1, 1), 'Breaker': ('Quaker', 1, 2), 'WindBox': ('WindBox', 2), 'VacuumFan': ('WindBox', 2, 0.5),
    'Trumpy': ('Trumpy', 1), 'Tuby': ('Trumpy', 1, 1), 'Tromby': ('Trumpy', 1, 2), 'Shrimpy': ('Shrimpy', 2), 'Spikey': ('Spikey', 2),
    'Boomer': ('Boomer', 2), 'Gloomer': ('Boomer', 2, 1), 'Doomer': ('Boomer', 2, 2), 'Dominerd': ('Dominerd', 2), 'Puffy': ('Puffy', 1), 'Buffy': ('Puffy', 1, 1),
}
# Swaps (owner rule): base name (the family's first version, as the game names it) -> (app family, step) and why.
SWAP = {
    'Puffball': ('Puffy', 1), 'Poofball': ('Puffy', 1, 1), 'Goofball': ('Puffy', 1, 2),           # spores / puffs
    'Viney': ('Shrubby', 1), 'Viner': ('Shrubby', 1, 1), 'Vinert': ('Shrubby', 1, 2),             # wood plants
    'KillPlant': ('Shrubby', 1), 'KillWeed': ('Shrubby', 1, 1), 'KillFleur': ('Shrubby', 1, 2),
    'Basher': ('Canodumb', 1), 'Smasher': ('Canodumb', 1, 1), 'Trasher': ('Canodumb', 1, 2),     # cannons
    'Metrid': ('Spikey', 2), 'Metrod': ('Spikey', 2, 1), 'Metrodo': ('Spikey', 2, 2),             # fire from above
    'Flamey': ('Spikey', 2),
    'SnowBlow': ('WindBox', 2), 'LowBlow': ('WindBox', 2, 1), 'MoBlow': ('WindBox', 2, 2), 'Twisty': ('WindBox', 2),
    'Jelly': ('Slimer', 1), 'HeatJelly': ('Slimer', 1, 1), 'ErthJelly': ('Slimer', 1, 2),         # blobs
    'RedUFO': ('Lark', 2, 1),                                                                      # fliers
    'Shadow': ('Swordy', 1), 'RedDevil': ('Swordy', 1, 1), 'BlueDemon': ('Swordy', 1, 2),          # sword slashers
    'Magneaker': ('MagTect', 2), 'Magnoid': ('MagTect', 2, 1),                                     # magnets
    'Cloudy': ('Weather', 1),                                                                      # rain cloud
    'Octon': ('Shrimpy', 2), 'Octor': ('Shrimpy', 2, 1), 'Octovian': ('Shrimpy', 2, 2),           # aqua shooters
    'Shellgeek': ('Armadillo', 1), 'Shellnerd': ('Armadillo', 1, 1), 'Shellman': ('Armadillo', 1, 2),
    'Mole': ('Moloko', 2), 'Popper': ('BombCorn', 1), 'Lavagon': ('Dragon', 1),
    'Pengi': ('WindBox', 2), 'Penga': ('WindBox', 2, 1), 'Pengon': ('WindBox', 2, 2),             # ice breath
    'Elebee': ('Billy', 2), 'Elehornet': ('Billy', 2, 1), 'Elewasp': ('Billy', 2, 2),
    'Heavy': ('Armadillo', 1), 'Heavier': ('Armadillo', 1, 1), 'Heaviest': ('Armadillo', 1, 2),
    'Momogro': ('Shrubby', 1), 'Momogra': ('Shrubby', 1, 1), 'Momogre': ('Shrubby', 1, 2),
    'Twins': ('Gunner', 1), 'Volcano': ('Spikey', 2), 'Volcaner': ('Spikey', 2, 1), 'Volcanest': ('Spikey', 2, 2),
    'Brushman': ('Swordy', 1), 'BrushMan': ('Swordy', 1),
}

def app(name):
    """(family, version index) for a BN2 / BN3 virus name, or None (left out)."""
    if name in ADDED: return ADDED[name]
    for table in (SAME, SWAP):
        if name in table:
            fam, step, *x = table[name]; return fam, int(round((x[0] if x else 0) * step))
    m = re.match(r'^(.*?)([23Ω]?)$', name); base, lvl = m.group(1), {'': 0, '2': 1, '3': 2, 'Ω': 2}[m.group(2)]
    for table in (SAME, SWAP):
        if base in table:
            fam, step, *x = table[base]; return fam, int(round(min(2, lvl + (x[0] if x else 0)) * step))
    return None

# BN1 (no names in battle): families by the enemy table's sprite index, named by comparing each sprite with BN2's
# (shape match plus a look): 16 Canodumb and 31 Beetank match BN2's exactly, 38 Fishy, 32 Spooky, 40 Swordy, 65 Ratty,
# 60 Cloudy and 76 Popper closely. A sprite not named is swapped by its element byte (+2): none Mettaur, fire Spikey,
# aqua Shrimpy, elec Billy, wood Shrubby.
BN1_SPRITE = {1: 'Mettaur', 16: 'Canodumb', 31: 'Beetank', 32: 'Spooky', 38: 'Fishy', 40: 'Swordy', 60: 'Cloudy', 65: 'Ratty', 76: 'Popper'}
BN1_ELEMENT = {0: ('Mettaur', 1), 1: ('Spikey', 2), 2: ('Shrimpy', 2), 3: ('Billy', 2), 4: ('Shrubby', 1)}

def app1(sprite, element, version):
    if sprite in BN1_SPRITE:
        n = BN1_SPRITE[sprite] + {0: '', 1: '2', 2: '3'}.get(version, '3')
        r = app(n) or app(BN1_SPRITE[sprite])
        if r: return r
    fam, step = BN1_ELEMENT.get(element, BN1_ELEMENT[0])
    return fam, min(2, version) * step
