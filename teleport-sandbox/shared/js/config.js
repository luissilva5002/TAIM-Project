// Tunable constants. Change behaviour here, not in the logic modules.

export const CONFIG = {
  depth: { min: 3, max: 50, initial: 15, keyStep: 1, wheelStep: 0.02 },

  camera: {
    fov: 75,
    near: 0.1,
    far: 1400,
    start: { x: 0, y: 1.95, z: 15 }, // standing on the park path, eye height
    pitchLimit: Math.PI / 2 - 0.1,
    mouseSensitivity: 0.004,
    padSensitivity: 0.03,
  },

  // Seed for the procedural town: same seed -> same town every time you load
  seed: 20261203,

  city: {
    roads: [-125, -75, -25, 25, 75, 125], // road centre lines (both x and z)
    roadWidth: 10,
    roadLength: 500,        // roads leave town and run off into the distance
    blockCenters: [-100, -50, 0, 50, 100],
    blockSize: 40,          // kerb to kerb
    sidewalk: 3,
    curbHeight: 0.15,
    lawnTop: 0.19,
    townEdge: 125,
    groundSize: 1200,
    floorHeight: 3.2,
    podiumHeight: 4.2,      // ground-floor shops
  },

  // Special blocks (by block centre). Everything else is generated.
  blocks: {
    park: [0, 0],
    landmark: [0, -50],      // glass tower straight ahead of the start
    parking: [100, 0],
    pitch: [-100, 0],
  },

  // Goal markers, visited in order. Shared by every method, so same coordinates everywhere.
  // Positions are on road centre lines (flat ground), x/z in metres. Start is (0, 15).
  markers: {
    radius: 4,           // landing circle radius
    timeLimit: 45,       // seconds per mission (timer runs only while no dialog is open)
    maxLandingHeight: 4, // camera must be this close to the ground (m) to count as landed
    list: [
      { x: 0, z: -25, mission: 'Teleport to the first marker: the road straight ahead of the park.' },
      { x: 50, z: 25, mission: 'Teleport to the second marker, to the east along the road.' },
      { x: 75, z: -50, mission: 'Teleport to the third marker, to the north-east.' },
    ],
  },

  traffic: { carsPerRoad: 2, speedMin: 8, speedMax: 13, laneOffset: 2.2 },

  scene: {
    fogNear: 140,
    fogFar: 560,
  },

  groundArc: {
    maxSteps: 40,
    velocityPerDepth: 0.8,
    gravity: 9.8,
    dt: 0.05,
    landingOffsetY: 1.8,
  },

  air: { minHeight: 1.2, laserYOffset: -0.3 },

  warp: { durationMs: 600, fovPeak: 100, speedLines: 60 },

  colors: { cyan: 0x00f0ff, magenta: 0xff007f, green: 0x00ff88, invalid: 0xff0000 },

  starCount: 1500,
};
