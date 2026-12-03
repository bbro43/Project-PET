"""List the net's NPCs from a BN4 / BN5 / BN6 US ROM (numbers only: no text or graphics are written).

Run with -I:  python3 -I tools/extract_net_npcs.py GAME ROM.gba > npcs.json      (GAME: bn6 bn5 bn4)

Each Internet map group has a list of NPC scripts per map (NPCList_maps80 0x80347E0 in BN6, read from the group table just
before InternetSpawnMapObjectJumptable; BN5 Team Protoman 0x8035008, BN4 Red Sun 0x8029E14). Each script is one NPC. Its
commands (bn6f include/bytecode/npc_script.inc; BN5 and BN4 use the same codes, BN4 adds 0x42: jump if sub_8043F4C(b1) == b2)
branch on the story progress (ns_jump_if_progress_in_range) and on event flags, then set the sprite (NPC table, sprite
category 6), text index, coordinates and facing, and start a movement pattern or stand. This runs each script at every
progress value 0x00–0x80 with all flags clear and keeps each distinct visible state: progress, sprite, palette, text index
(and whether it reads the map's text archive or the "decomp buffer" one), x / y / z, animation and movement.
"""
import json, struct, sys

# command code: (bn6f npc_script.inc name, length in bytes)
OPS = {0x00: ('end', 1), 0x02: ('jump', 5), 0x03: ('free_and_end', 1), 0x04: ('jump_if_flag_set', 7),
       0x05: ('jump_if_flag_clear', 7), 0x06: ('set_event_flag', 3), 0x07: ('clear_event_flag', 3), 0x08: ('set_active_and_visible', 1),
       0x09: ('set_active_and_invisible', 1), 0x0A: ('set_collision_radius', 2), 0x0B: ('set_z_reach', 2), 0x0C: ('shift_center', 4),
       0x0D: ('enable_npc_interaction', 1), 0x0E: ('disable_npc_interaction', 1), 0x0F: ('set_npc_palette_index', 2), 0x10: ('pause', 2),
       0x11: ('init_hop', 3), 0x12: ('face_player_when_interacted', 1), 0x13: ('do_not_face_player_when_interacted', 1), 0x14: ('set_coords', 7),
       0x15: ('move_in_direction', 4), 0x16: ('set_animation', 2), 0x17: ('set_sprite', 2), 0x18: ('set_text_script_index', 2),
       0x19: ('disable_layer_priority_override', 1), 0x1A: ('set_layer_priority_override_to_2', 1), 0x1B: ('set_layer_priority_override_to_3', 1), 0x1C: ('write_hidden_oam_pieces', 5),
       0x1D: ('set_individual_hidden_oam_piece', 2), 0x1E: ('clear_individual_hidden_oam_piece', 2), 0x1F: ('disable_collision', 1), 0x20: ('enable_collision', 1),
       0x21: ('give_attached_shadow', 1), 0x22: ('give_detatched_shadow', 1), 0x23: ('remove_shadow', 1), 0x24: ('set_sprite_to_cur_pet_navi', 1),
       0x25: ('set_sprite_with_category', 3), 0x26: ('toggle_sprite_mirror', 1), 0x27: ('disable_collision_alternate', 1), 0x28: ('play_sound', 3),
       0x29: ('init_mystery_data', 3), 0x2A: ('wait_anim_frame', 2), 0x2B: ('set_color_shader', 3), 0x2D: ('set_mosaic', 3),
       0x2E: ('set_animation_force_update', 2), 0x2F: ('set_transform', 4), 0x30: ('remove_transform', 1), 0x31: ('set_alpha', 2),
       0x32: ('run_secondary_script', 5), 0x33: ('pause_secondary_script', 2), 0x34: ('end_secondary_script', 1), 0x35: ('init_native_callback', 5),
       0x36: ('jump_with_link', 5), 0x37: ('init_native_callback_with_args', 9), 0x38: ('init_movement', 8), 0x39: ('change_movement_direction', 2),
       0x3A: ('return_to_link', 1), 0x3B: ('jump_if_progress_in_range', 7), 0x3C: ('write_cutscene_var', 3), 0x3D: ('jump_if_cutscene_var_equals', 7),
       0x3E: ('jump_if_cutscene_var_not_equal', 7), 0x3F: ('wait_cutscene_var', 3), 0x40: ('set_unk_flags_60_flag_0x200', 1), 0x41: ('clear_unk_flags_60_flag_0x200', 1),
       0x44: ('set_text_script_index_and_ptr', 6), 0x45: ('wait_mystery_data_taken', 3), 0x46: ('set_obj_window_mode', 2), 0x47: ('play_music', 3),
       0x48: ('set_sprite_0x3_bit5', 1), 0x49: ('remove_shadow_ignore_flags', 1), 0x4A: ('do_camera_shake', 4), 0x4B: ('jump_if_anim_not_equal', 2),
       0x4C: ('set_text_script_index_and_ptr_to_decomp_buffer', 2), 0x4D: ('jump_alt', 9), 0x4E: ('init_leap', 5), 0x4F: ('init_vertical_movement', 4),
       0x50: ('init_diagonal_leap', 5), 0x51: ('init_groundman_minigame_prog', 3), 0x52: ('jack_out', 1), 0x53: ('jump_if_screen_fade_active', 5)}
LISTS = {'BR6E': 0x347E0, 'BR5E': 0x347E0, 'BRBE': 0x35008, 'BRKE': 0x3500C, 'B4WE': 0x29E14, 'B4BE': 0x29E18}

def route(d, a):
    """An NPC's movement routine (the script init_movement jumps to; NPCCommand_init_movement, asm/npc.s): its steps as
    codes — 1 n set animation n, 2 n turn by n eighths from the starting direction and walk the set distance
    (change_movement_direction), 3 n wait n frames — ending 0 (back to the NPC's main script: stop) or 4 (loop)."""
    u32 = lambda o: struct.unpack_from('<I', d, o)[0]; out = []; o = a
    for _ in range(64):
        op = d[o]
        if op == 0x16: out += [1, d[o + 1]]; o += 2
        elif op == 0x39: out += [2, d[o + 1]]; o += 2
        elif op == 0x10: out += [3, d[o + 1]]; o += 2
        elif op == 0x02: return out + [4] if (u32(o + 1) & 0x1FFFFFF) == a else out + [0]
        elif op == 0x3A: return out + [0]
        else: return out + [0]  # anything else: stop there (app)
    return out + [0]

def run(d, a, P):
    u32 = lambda o: struct.unpack_from('<I', d, o)[0]; s16 = lambda o: struct.unpack_from('<h', d, o)[0]
    st = {'visible': False}; o = a
    for _ in range(400):
        op = d[o]
        if op == 0x42 and op not in OPS: o = (u32(o + 3) & 0x1FFFFFF) if d[o + 2] == 0 else o + 7; continue  # BN4 only
        if op not in OPS: return None
        name, n = OPS[op]
        if name == 'end': return st
        if name == 'free_and_end': return None
        if name == 'jump': o = u32(o + 1) & 0x1FFFFFF; continue
        if name == 'jump_if_flag_set': o += n; continue
        if name == 'jump_if_flag_clear': o = u32(o + 3) & 0x1FFFFFF; continue
        if name == 'jump_if_progress_in_range': o = (u32(o + 3) & 0x1FFFFFF) if d[o + 1] <= P <= d[o + 2] else o + n; continue
        if name in ('jump_with_link', 'init_native_callback', 'init_native_callback_with_args', 'pause', 'init_hop', 'wait_anim_frame'): return st
        if name == 'init_movement': st['move'] = [d[o + 1], d[o + 2], d[o + 3]] + route(d, u32(o + 4) & 0x1FFFFFF); return st
        if name == 'set_active_and_visible': st['visible'] = True
        elif name == 'set_active_and_invisible': st['visible'] = False
        elif name == 'set_sprite': st['sprite'] = d[o + 1]; st.pop('cat', None)
        elif name == 'set_sprite_with_category': st['cat'] = d[o + 1]; st['sprite'] = d[o + 2]
        elif name == 'set_text_script_index': st['text'] = d[o + 1]; st['archive'] = 'map'
        elif name == 'set_text_script_index_and_ptr_to_decomp_buffer': st['text'] = d[o + 1]; st['archive'] = 'decomp'
        elif name == 'set_text_script_index_and_ptr': st['text'] = d[o + 1]; st['archive'] = 'ptr'; st['ptr'] = u32(o + 2)
        elif name == 'set_coords': st['x'], st['y'], st['z'] = s16(o + 1), s16(o + 3), s16(o + 5)
        elif name == 'set_animation': st['anim'] = d[o + 1]
        elif name == 'set_npc_palette_index': st['palette'] = d[o + 1]
        elif name in ('init_mystery_data', 'set_sprite_to_cur_pet_navi'): return None
        o += n
    return None

GROUPS = {'bn6': {0x88: 7, 0x8C: 16, 0x8D: 16, 0x90: 3, 0x91: 3, 0x92: 2, 0x93: 2, 0x94: 3, 0x95: 4, 0x96: 3},
          'bn5': {0x86: 9, 0x88: 6, 0x8C: 16, 0x8D: 14, 0x8E: 16, 0x90: 2, 0x91: 2, 0x92: 3, 0x93: 3, 0x94: 6},
          'bn4': {0x88: 8, 0x8C: 16, 0x8D: 12, 0x8E: 16, 0x90: 3, 0x91: 4, 0x92: 3, 0x93: 4, 0x94: 8}}

def main(game, path):
    d = open(path, 'rb').read(); code = d[0xAC:0xB0].decode()
    if code not in LISTS: sys.exit('Not a US BN4-6 ROM: ' + code)
    u32 = lambda o: struct.unpack_from('<I', d, o)[0]; lst = LISTS[code]; out = {}
    for g, n in GROUPS[game].items():
        t = u32(lst + 4 * (g - 0x80))
        if t >> 24 != 8: continue
        for m in range(n):
            p = u32((t & 0x1FFFFFF) + 4 * m)
            if p >> 24 != 8: continue
            a = p & 0x1FFFFFF; slot = 0; maps = []
            while u32(a) >> 24 == 8:
                s = u32(a) & 0x1FFFFFF; seen = {}; 
                for P in range(0x81):
                    r = run(d, s, P)
                    if not r or not r['visible'] or 'cat' in r or r.get('sprite') is None or r.get('x') is None: continue
                    k = json.dumps({x: r.get(x) for x in ('sprite', 'palette', 'text', 'archive', 'x', 'y', 'z', 'anim', 'move')})
                    seen.setdefault(k, []).append(P)
                maps.append({'slot': slot, 'variants': [dict(json.loads(k), progress=[v[0], v[-1]]) for k, v in seen.items()]})
                slot += 1; a += 4
            out[f'{g:02x}-{m}'] = maps
    json.dump(out, sys.stdout)

if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
