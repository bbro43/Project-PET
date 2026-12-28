// Project PET Phase 4J — editable source for the two subway rooms (app-made art, hand-edited; nothing generates this file).
// Read by src/story/trainart.mjs (painting) and src/story/train.mjs (collision, thresholds, marks).
export default {
 "note": "Project PET Phase 4J (20 Dec 2026): editable source for the two original subway rooms (passenger car, control cab). App-made art, not from any game. World units as the human field uses them (src/rom/overworld.mjs): 8 per floor cell, screen x = x + y, screen y = (y - x) / 2 - z. World +x is the train's front (screen up-right), +y the near side (screen down-right). Scale from the BN6 Lan sprite the project draws (32 px tall, feet at 16,27 of a 24x33 frame; walk 1 unit a frame along an axis) beside the BN1 school hallway doors (3 cells wide, about 48 px tall, walls about 56 px): see documentation/story/2026-12-20-phase4j-train.md. src/story/trainart.mjs paints from this file; tools/build_train.mjs writes the reviewed PNGs. Edit sizes, colours and stamps here.",
 "cell": 8,
 "palette": {
  "navy": "#100c48",
  "slab": "#c8d8c0",
  "slabDark": "#98b0a0",
  "floor": "#a8e0c8",
  "floorLine": "#88c8b0",
  "floorLight": "#b8ecd4",
  "sill": "#f0c830",
  "sillDark": "#c89818",
  "wall": "#eef0d4",
  "wallShade": "#d4dcb8",
  "wallDark": "#b8c4a0",
  "skirt": "#9cb098",
  "teal": "#18a098",
  "tealDark": "#0c7068",
  "trim": "#f0c830",
  "glass": "#183070",
  "glassLight": "#2848a0",
  "frame": "#a8b4c0",
  "frameDark": "#6c7888",
  "silver": "#c8d0dc",
  "silverDark": "#8890a0",
  "silverLight": "#f0f4f8",
  "strap": "#f8f8f8",
  "strapShade": "#b8c0c8",
  "seat": "#3050c8",
  "seatLight": "#5878e8",
  "seatDark": "#1c3090",
  "seatBase": "#c8ccc0",
  "seatBaseDark": "#9ca098",
  "door": "#c8ccd4",
  "doorDark": "#9098a4",
  "doorLight": "#e8ecf0",
  "gang": "#20a8a0",
  "gangDark": "#107870",
  "gangLight": "#48c8c0",
  "plate": "#202838",
  "plateText": "#f8f8f8",
  "console": "#1c2a60",
  "consoleLight": "#34488c",
  "consoleDark": "#101840",
  "consoleTrim": "#e8e8d0",
  "gauge": "#30e0f0",
  "gaugeDark": "#086878",
  "gaugeBack": "#082040",
  "lever": "#e02828",
  "leverDark": "#901818",
  "leverBase": "#606878",
  "beaconOff": "#a06818",
  "beaconOn": "#ffb020",
  "beaconHot": "#fff0a0",
  "signalGreen": "#40f070",
  "screen": "#20d0e8",
  "screenDark": "#0a5868",
  "screenAlert": "#f04040",
  "tunnel": "#0a1238",
  "tunnelMid": "#203484",
  "tunnelLight": "#f8e070",
  "rail": "#8090b0",
  "railLight": "#c0d0e8",
  "platform": "#d8d0b0",
  "platformEdge": "#f0c830",
  "platformWall": "#7088a8",
  "floorShadow": "#84c4ac",
  "seatJoin": "#14206c",
  "seatLip": "#88a8ff",
  "gangFloor": "#587070",
  "gangRib": "#46605e",
  "seal": "#141c2c",
  "steel": "#7c8696",
  "glassInset": "#0c1838",
  "panel": "#24346c",
  "panelEdge": "#0c1438",
  "panelHi": "#4a60a8",
  "intercom": "#b8c0cc",
  "tail": "#ff3830",
  "headlight": "#fff8d0",
  "otherTrain": "#2a3448",
  "otherWin": "#ffe890",
  "railBed": "#1c2450",
  "ceiling": "#121c4c",
  "ring": "#2c40a0",
  "diagram": "#06243a",
  "tie": "#56689c"
 },
 "wallHeight": 56,
 "slab": 6,
 "rooms": {
  "car": {
   "name": "Passenger car",
   "length": 216,
   "width": 72,
   "canvas": {
    "w": 352,
    "h": 240,
    "ox": 24,
    "oy": 176
   },
   "aisle": [
    16,
    56
   ],
   "walk": [
    {
     "x": [
      0,
      216
     ],
     "y": [
      16,
      56
     ],
     "note": "aisle, rear threshold to front threshold"
    },
    {
     "x": [
      0,
      16
     ],
     "y": [
      4,
      68
     ],
     "note": "rear corners"
    },
    {
     "x": [
      200,
      216
     ],
     "y": [
      4,
      68
     ],
     "note": "front corners"
    },
    {
     "x": [
      88,
      128
     ],
     "y": [
      8,
      68
     ],
     "note": "central boarding gap (both sides)"
    }
   ],
   "thresholds": {
    "rear": {
     "x": [
      -8,
      0
     ],
     "y": [
      24,
      48
     ],
     "trigger": 1
    },
    "front": {
     "x": [
      216,
      224
     ],
     "y": [
      24,
      48
     ],
     "trigger": 2
    },
    "side": {
     "x": [
      96,
      120
     ],
     "y": [
      0,
      8
     ],
     "trigger": 3,
     "open": "boarding"
    }
   },
   "farBenches": [
    [
     16,
     88
    ],
    [
     128,
     200
    ]
   ],
   "nearBenches": [
    [
     16,
     88
    ],
    [
     128,
     200
    ]
   ],
   "windows": [
    [
     22,
     50
    ],
    [
     56,
     84
    ],
    [
     132,
     160
    ],
    [
     166,
     194
    ]
   ],
   "windowZ": [
    28,
    48
   ],
   "doors": {
    "x": [
     96,
     120
    ],
    "z": [
     0,
     44
    ]
   },
   "routeStrip": {
    "x": [
     94,
     122
    ],
    "z": [
     46,
     53
    ],
    "stops": 5,
    "current": 2
   },
   "rails": [
    [
     18,
     86
    ],
    [
     130,
     198
    ]
   ],
   "railY": 12,
   "railZ": 54,
   "strapStep": 14,
   "gangway": {
    "y": [
     26,
     46
    ],
    "z": [
     0,
     44
    ]
   },
   "plate": {
    "y": [
     52,
     64
    ],
    "z": [
     30,
     46
    ]
   },
   "intercom": {
    "y": [
     12,
     20
    ],
    "z": [
     22,
     34
    ]
   },
   "note_J": "Refinement pass (20 Dec 2026): window rims and insets, strap attachments, seat lips and joins, floor shadows, a low teal gangway jamb at the rear with a recessed plate, steel-bordered boarding doors with seals, a centre seam and a tactile safety strip, an intercom beside the front door."
  },
  "cab": {
   "name": "Control cab",
   "length": 104,
   "width": 72,
   "canvas": {
    "w": 240,
    "h": 160,
    "ox": 28,
    "oy": 98
   },
   "walk": [
    {
     "x": [
      0,
      82
     ],
     "y": [
      4,
      68
     ],
     "note": "cab floor"
    },
    {
     "x": [
      0,
      14
     ],
     "y": [
      4,
      68
     ],
     "note": "entry"
    }
   ],
   "thresholds": {
    "rear": {
     "x": [
      -8,
      0
     ],
     "y": [
      24,
      48
     ],
     "trigger": 1
    }
   },
   "terminal": {
    "x": [
     16,
     36
    ],
    "y": [
     0,
     3
    ],
    "z": [
     22,
     40
    ],
    "screen": {
     "x": [
      18,
      34
     ],
     "z": [
      24,
      38
     ]
    },
    "socket": {
     "x": [
      23,
      29
     ],
     "z": [
      13,
      19
     ]
    },
    "note": "shallow wall-mounted display and jack socket (J07)"
   },
   "console": {
    "x": [
     84,
     104
    ],
    "y": [
     4,
     68
    ],
    "z": 18
   },
   "windshield": {
    "y": [
     4,
     68
    ],
    "z": [
     20,
     54
    ],
    "horizon": 0.55
   },
   "levers": {
    "akira": {
     "y": 20
    },
    "lan": {
     "y": 52
    },
    "x": 86
   },
   "gauges": [
    {
     "y": [
      23,
      31
     ],
     "who": "akira"
    },
    {
     "y": [
      56,
      64
     ],
     "who": "lan"
    }
   ],
   "beacon": {
    "y": 39,
    "x": 85.8,
    "z": 22
   },
   "marks": {
    "akira": {
     "x": 76,
     "y": 20,
     "dir": 1
    },
    "lan": {
     "x": 76,
     "y": 52,
     "dir": 1
    }
   },
   "display": {
    "y": [
     21,
     37
    ],
    "z": [
     3,
     15
    ],
    "note": "in-world clearance diagram on the console's front face, between the operators: tunnel cross-section, our train and the other train"
   },
   "buttons": [
    {
     "y": [
      8,
      16
     ]
    },
    {
     "y": [
      58,
      66
     ]
    }
   ],
   "note_J": "Refinement pass: windshield about 21% larger (64 x 34 units, from 60 x 30) over a lower console; every control stands on the console's front edge, so nothing covers the track view; the terminal is a shallow wall display with a socket (no floor cabinet)."
  }
 },
 "stamps": {
  "strap": [
   "..x..",
   ".x.x.",
   ".x.x.",
   "x...x",
   "xxxxx"
  ],
  "digits": {
   "1": [
    ".x.",
    "xx.",
    ".x.",
    ".x.",
    "xxx"
   ],
   "2": [
    "xx.",
    "..x",
    ".x.",
    "x..",
    "xxx"
   ],
   "3": [
    "xx.",
    "..x",
    ".x.",
    "..x",
    "xx."
   ],
   "4": [
    "x.x",
    "x.x",
    "xxx",
    "..x",
    "..x"
   ],
   "5": [
    "xxx",
    "x..",
    "xx.",
    "..x",
    "xx."
   ]
  },
  "lever": [
   ".rr.",
   "rRRr",
   ".rr.",
   ".s.",
   ".s.",
   ".s.",
   ".s.",
   ".s.",
   "bbb"
  ],
  "beacon": [
   ".hh.",
   "hooh",
   "oooo",
   "bbbb"
  ],
  "grip": [
   "...d...",
   "..dxd..",
   ".dx.xd.",
   ".x...x.",
   "dx...xd",
   "dxxxxxd",
   ".ddddd."
  ]
 }
};
