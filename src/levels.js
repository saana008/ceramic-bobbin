(function (global) {
  "use strict";

  const CB = (global.CeramicBobbin = global.CeramicBobbin || {});

  const WORLD_WIDTH = 960;
  const WORLD_HEIGHT = 580;

  // Helper to generate peg offsets relative to bobbin center
  function ringPegs(count, radius, startAngleDeg = -90) {
    const pegs = [];
    for (let i = 0; i < count; i++) {
      const ang = ((startAngleDeg + (360 / count) * i) * Math.PI) / 180;
      pegs.push({
        dx: Math.round(Math.cos(ang) * radius),
        dy: Math.round(Math.sin(ang) * radius),
      });
    }
    return pegs;
  }

  const LEVELS = [
    {
      id: 1,
      name: "THE FIRST SPOOL",
      subtitle: "Basic Ceramic Chamber",
      description:
        "Learn the potter's rhythm. Step up to each glazed bobbin, press E to mount your thread, and press SPACE inside the gold timing window.",
      worldWidth: WORLD_WIDTH,
      worldHeight: WORLD_HEIGHT,
      playerStart: { x: 145, y: 290 },
      spoolMax: 120,
      threadCostGood: 10,
      threadCostPerfect: 7,
      threadCostMiss: 16,
      obstacles: [
        { x: 445, y: 120, w: 70, h: 95, label: "Kiln Shelf" },
        { x: 445, y: 365, w: 70, h: 95, label: "Kiln Shelf" },
      ],
      spotlights: [
        {
          x: 480,
          y: 290,
          angle: 0,
          speed: 0.42,
          fov: (68 * Math.PI) / 180,
          range: 540,
          color: "rgba(255, 206, 128, 0.32)",
        },
      ],
      cracks: [
        { x1: 285, y1: 110, x2: 285, y2: 265, period: 6.4, activeAt: 3.6, warnLen: 1.5, activeLen: 1.8, phase: 0.4 },
        { x1: 660, y1: 315, x2: 660, y2: 485, period: 6.4, activeAt: 3.6, warnLen: 1.5, activeLen: 1.8, phase: 3.6 },
      ],
      bobbins: [
        {
          id: "b1",
          name: "Kiln Bobbin I",
          patternName: "TRIANGLE SEAM",
          x: 240,
          y: 425,
          radius: 36,
          rhythmSpeed: 1.25,
          pegs: ringPegs(3, 52, -90),
          sequence: [0, 1, 2, 0],
        },
        {
          id: "b2",
          name: "Kiln Bobbin II",
          patternName: "DIAMOND WEAVE",
          x: 745,
          y: 215,
          radius: 38,
          rhythmSpeed: 1.35,
          pegs: ringPegs(4, 54, -90),
          sequence: [0, 1, 2, 3, 0],
        },
      ],
    },

    {
      id: 2,
      name: "TWIN KILN ARCHES",
      subtitle: "Brick Corridors & Cross-Seams",
      description:
        "Twin brick arches split the chamber. Time your crossings over the floor fissures and follow each bobbin's intersecting seam sequence.",
      worldWidth: WORLD_WIDTH,
      worldHeight: WORLD_HEIGHT,
      playerStart: { x: 115, y: 470 },
      spoolMax: 120,
      threadCostGood: 7.2,
      threadCostPerfect: 5.0,
      threadCostMiss: 12.5,
      obstacles: [
        { x: 310, y: 120, w: 68, h: 170, label: "West Arch" },
        { x: 582, y: 290, w: 68, h: 170, label: "East Arch" },
      ],
      spotlights: [
        {
          x: 480,
          y: 290,
          angle: 1.2,
          speed: 0.58,
          fov: (56 * Math.PI) / 180,
          range: 560,
          color: "rgba(255, 200, 120, 0.30)",
        },
      ],
      cracks: [
        { x1: 185, y1: 315, x2: 335, y2: 315, period: 5.6, activeAt: 3.1, warnLen: 1.35, activeLen: 1.7, phase: 0.2 },
        { x1: 420, y1: 165, x2: 540, y2: 290, period: 5.8, activeAt: 3.2, warnLen: 1.35, activeLen: 1.75, phase: 2.4 },
        { x1: 680, y1: 120, x2: 680, y2: 270, period: 5.6, activeAt: 3.1, warnLen: 1.35, activeLen: 1.7, phase: 4.1 },
      ],
      bobbins: [
        {
          id: "b1",
          name: "West Bobbin",
          patternName: "CROSS STITCH",
          x: 185,
          y: 165,
          radius: 36,
          rhythmSpeed: 1.45,
          pegs: ringPegs(4, 54, -45),
          sequence: [0, 2, 1, 3, 0],
        },
        {
          id: "b2",
          name: "Center Bobbin",
          patternName: "PENTAGON SEAL",
          x: 480,
          y: 430,
          radius: 36,
          rhythmSpeed: 1.5,
          pegs: ringPegs(5, 55, -90),
          sequence: [0, 1, 2, 3, 4, 0],
        },
        {
          id: "b3",
          name: "East Bobbin",
          patternName: "HOURGLASS KNOT",
          x: 805,
          y: 175,
          radius: 36,
          rhythmSpeed: 1.55,
          pegs: ringPegs(4, 54, -45),
          sequence: [0, 1, 3, 2, 0],
        },
      ],
    },

    {
      id: 3,
      name: "CROSS-STITCH FORGE",
      subtitle: "Central Brazier & Star Patterns",
      description:
        "A blazing central furnace radiates heat across the floor. Watch the spotlight sweep before locking into five-point star stitches.",
      worldWidth: WORLD_WIDTH,
      worldHeight: WORLD_HEIGHT,
      playerStart: { x: 480, y: 505 },
      spoolMax: 125,
      threadCostGood: 6.2,
      threadCostPerfect: 4.3,
      threadCostMiss: 11,
      obstacles: [
        { x: 420, y: 230, w: 120, h: 120, label: "Central Kiln" },
        { x: 185, y: 255, w: 54, h: 75, label: "Clay Stack" },
        { x: 721, y: 255, w: 54, h: 75, label: "Clay Stack" },
      ],
      spotlights: [
        {
          x: 480,
          y: 290,
          angle: -0.5,
          speed: -0.72,
          fov: (50 * Math.PI) / 180,
          range: 560,
          color: "rgba(255, 192, 112, 0.30)",
        },
      ],
      cracks: [
        { x1: 270, y1: 115, x2: 395, y2: 215, period: 5.2, activeAt: 2.8, warnLen: 1.3, activeLen: 1.65, phase: 0.0 },
        { x1: 565, y1: 215, x2: 690, y2: 115, period: 5.2, activeAt: 2.8, warnLen: 1.3, activeLen: 1.65, phase: 1.7 },
        { x1: 270, y1: 465, x2: 395, y2: 365, period: 5.2, activeAt: 2.8, warnLen: 1.3, activeLen: 1.65, phase: 2.9 },
        { x1: 565, y1: 365, x2: 690, y2: 465, period: 5.2, activeAt: 2.8, warnLen: 1.3, activeLen: 1.65, phase: 4.1 },
      ],
      bobbins: [
        {
          id: "b1",
          name: "North-West Loom",
          patternName: "STAR WEAVE",
          x: 165,
          y: 135,
          radius: 36,
          rhythmSpeed: 1.65,
          pegs: ringPegs(5, 55, -90),
          sequence: [0, 2, 4, 1, 3, 0],
        },
        {
          id: "b2",
          name: "North-East Loom",
          patternName: "HEX COIL",
          x: 795,
          y: 135,
          radius: 36,
          rhythmSpeed: 1.72,
          pegs: ringPegs(6, 56, -90),
          sequence: [0, 1, 2, 3, 4, 5, 0],
        },
        {
          id: "b3",
          name: "South-East Loom",
          patternName: "FORGE KNOT",
          x: 775,
          y: 445,
          radius: 36,
          rhythmSpeed: 1.78,
          pegs: ringPegs(5, 55, -90),
          sequence: [0, 3, 1, 4, 2, 0],
        },
      ],
    },

    {
      id: 4,
      name: "EMBER CRUCIBLE",
      subtitle: "Dual Spotlights & Quad Bobbins",
      description:
        "Two narrow brass lamps cross the crucible. Four intricate ceramic bobbins stand guarded by pulsing magma seams—plan every stitch.",
      worldWidth: WORLD_WIDTH,
      worldHeight: WORLD_HEIGHT,
      playerStart: { x: 480, y: 290 },
      spoolMax: 130,
      threadCostGood: 5.5,
      threadCostPerfect: 3.8,
      threadCostMiss: 10.5,
      obstacles: [
        { x: 295, y: 185, w: 62, h: 62, label: "Pillar NW" },
        { x: 603, y: 185, w: 62, h: 62, label: "Pillar NE" },
        { x: 295, y: 333, w: 62, h: 62, label: "Pillar SW" },
        { x: 603, y: 333, w: 62, h: 62, label: "Pillar SE" },
      ],
      spotlights: [
        {
          x: 240,
          y: 290,
          angle: 0,
          speed: 0.78,
          fov: (46 * Math.PI) / 180,
          range: 520,
          color: "rgba(255, 204, 122, 0.28)",
        },
        {
          x: 720,
          y: 290,
          angle: Math.PI,
          speed: -0.78,
          fov: (46 * Math.PI) / 180,
          range: 520,
          color: "rgba(140, 215, 255, 0.22)",
        },
      ],
      cracks: [
        { x1: 480, y1: 72, x2: 480, y2: 210, period: 4.8, activeAt: 2.5, warnLen: 1.25, activeLen: 1.6, phase: 0.0 },
        { x1: 480, y1: 370, x2: 480, y2: 508, period: 4.8, activeAt: 2.5, warnLen: 1.25, activeLen: 1.6, phase: 2.4 },
        { x1: 140, y1: 290, x2: 265, y2: 290, period: 5.0, activeAt: 2.6, warnLen: 1.25, activeLen: 1.6, phase: 1.2 },
        { x1: 695, y1: 290, x2: 820, y2: 290, period: 5.0, activeAt: 2.6, warnLen: 1.25, activeLen: 1.6, phase: 3.6 },
        { x1: 380, y1: 145, x2: 580, y2: 145, period: 5.4, activeAt: 3.0, warnLen: 1.25, activeLen: 1.5, phase: 0.8 },
      ],
      bobbins: [
        {
          id: "b1",
          name: "Crucible NW",
          patternName: "HEX LATTICE",
          x: 155,
          y: 130,
          radius: 34,
          rhythmSpeed: 1.82,
          pegs: ringPegs(6, 54, -90),
          sequence: [0, 2, 4, 1, 3, 5],
        },
        {
          id: "b2",
          name: "Crucible NE",
          patternName: "LOOM DIAMOND",
          x: 805,
          y: 130,
          radius: 34,
          rhythmSpeed: 1.88,
          pegs: ringPegs(4, 54, -90),
          sequence: [0, 2, 1, 3, 0],
        },
        {
          id: "b3",
          name: "Crucible SW",
          patternName: "CRUCIBLE STAR",
          x: 155,
          y: 450,
          radius: 34,
          rhythmSpeed: 1.92,
          pegs: ringPegs(5, 54, -90),
          sequence: [0, 2, 4, 1, 3, 0],
        },
        {
          id: "b4",
          name: "Crucible SE",
          patternName: "TWIN CROWN",
          x: 805,
          y: 450,
          radius: 34,
          rhythmSpeed: 1.96,
          pegs: ringPegs(6, 54, -60),
          sequence: [0, 1, 3, 4, 2, 5],
        },
      ],
    },

    {
      id: 5,
      name: "MASTER'S KILN ESCAPE",
      subtitle: "The Final Sanctuary",
      description:
        "Complete the four sacred kiln seals with razor-sharp rhythm to unlatch the outer gate and escape the ancient pottery workshop!",
      worldWidth: WORLD_WIDTH,
      worldHeight: WORLD_HEIGHT,
      playerStart: { x: 480, y: 495 },
      spoolMax: 135,
      threadCostGood: 4.8,
      threadCostPerfect: 3.3,
      threadCostMiss: 9.5,
      obstacles: [
        { x: 432, y: 242, w: 96, h: 96, label: "Grand Brazier" },
        { x: 255, y: 125, w: 58, h: 85, label: "Kiln Buttress" },
        { x: 647, y: 125, w: 58, h: 85, label: "Kiln Buttress" },
        { x: 255, y: 370, w: 58, h: 85, label: "Kiln Buttress" },
        { x: 647, y: 370, w: 58, h: 85, label: "Kiln Buttress" },
      ],
      spotlights: [
        {
          x: 480,
          y: 290,
          angle: 0,
          speed: 0.92,
          fov: (44 * Math.PI) / 180,
          range: 560,
          color: "rgba(255, 208, 128, 0.30)",
        },
        {
          x: 480,
          y: 290,
          angle: Math.PI,
          speed: -0.62,
          fov: (38 * Math.PI) / 180,
          range: 540,
          color: "rgba(255, 145, 95, 0.22)",
        },
      ],
      cracks: [
        { x1: 150, y1: 290, x2: 390, y2: 290, period: 4.6, activeAt: 2.4, warnLen: 1.2, activeLen: 1.55, phase: 0.0 },
        { x1: 570, y1: 290, x2: 810, y2: 290, period: 4.6, activeAt: 2.4, warnLen: 1.2, activeLen: 1.55, phase: 2.3 },
        { x1: 480, y1: 75, x2: 480, y2: 220, period: 4.6, activeAt: 2.4, warnLen: 1.2, activeLen: 1.55, phase: 1.15 },
        { x1: 480, y1: 360, x2: 480, y2: 455, period: 4.6, activeAt: 2.4, warnLen: 1.2, activeLen: 1.55, phase: 3.45 },
        { x1: 345, y1: 180, x2: 410, y2: 235, period: 5.0, activeAt: 2.7, warnLen: 1.2, activeLen: 1.5, phase: 0.6 },
        { x1: 550, y1: 345, x2: 615, y2: 400, period: 5.0, activeAt: 2.7, warnLen: 1.2, activeLen: 1.5, phase: 3.1 },
      ],
      bobbins: [
        {
          id: "b1",
          name: "Sanctuary NW",
          patternName: "LOTUS WEAVE",
          x: 140,
          y: 130,
          radius: 34,
          rhythmSpeed: 2.02,
          pegs: ringPegs(6, 54, -90),
          sequence: [0, 3, 1, 4, 2, 5, 0],
        },
        {
          id: "b2",
          name: "Sanctuary NE",
          patternName: "GRAND SPIRAL",
          x: 820,
          y: 130,
          radius: 34,
          rhythmSpeed: 2.08,
          pegs: ringPegs(6, 54, -90),
          sequence: [0, 1, 2, 4, 5, 3, 0],
        },
        {
          id: "b3",
          name: "Sanctuary SW",
          patternName: "KILN SEAL",
          x: 140,
          y: 450,
          radius: 34,
          rhythmSpeed: 2.12,
          pegs: ringPegs(5, 54, -90),
          sequence: [0, 2, 4, 1, 3, 0],
        },
        {
          id: "b4",
          name: "Sanctuary SE",
          patternName: "ESCAPE CROWN",
          x: 820,
          y: 450,
          radius: 34,
          rhythmSpeed: 2.18,
          pegs: ringPegs(7, 56, -90),
          sequence: [0, 2, 4, 6, 1, 3, 5],
        },
      ],
    },
  ];

  CB.LEVELS = LEVELS;
  CB.WORLD_WIDTH = WORLD_WIDTH;
  CB.WORLD_HEIGHT = WORLD_HEIGHT;
})(window);
