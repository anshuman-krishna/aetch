import { ellipseLength, Skin, type Limb } from '@/tryon/limb';
import { drag, keepInReach, rescale, start, wrap, type Placed } from '@/tryon/placing';

/** 100 px across and 400 px long, half a millimetre to the pixel: 50 mm wide, 200 mm long. */
const straight: Limb = {
  from: { x: 200, y: 50 },
  bend: { x: 200, y: 250 },
  to: { x: 200, y: 450 },
  radii: [50, 50, 50],
  roundness: 1,
  tilt: 0,
  mmPerPx: 0.5,
};
const real: Limb = {
  from: { x: 120, y: 80 },
  bend: { x: 330, y: 260 },
  to: { x: 300, y: 620 },
  radii: [92, 78, 51],
  roundness: 0.8,
  tilt: 18,
  mmPerPx: 0.47,
};

describe('a straight tube', () => {
  const skin = new Skin(straight);

  test('has the size it was given', () => {
    expect(skin.length).toBeCloseTo(200, 3);
    expect(skin.radiusMm(100)).toBeCloseTo(25, 6);
  });

  test('puts a quarter turn at the very edge', () => {
    const edge = skin.toPhoto({ along: 100, angle: Math.PI / 2 });
    expect(edge.x).toBeCloseTo(250, 6);
    expect(edge.y).toBeCloseTo(250, 3);
  });

  test('follows the skin: a quarter of the way round is r times pi over two', () => {
    expect(skin.arc(Math.PI / 2) * 25).toBeCloseTo((25 * Math.PI) / 2, 6);
  });
});

test('something flat keeps straight distances straight', () => {
  const skin = new Skin({ ...straight, roundness: 0 });
  // 10 mm to the side are 20 px on a surface that does not curve away
  const { x } = skin.toPhoto({ along: 100, angle: skin.angleAt(10 / 25) });
  expect(Math.abs(x - 200)).toBeCloseTo(20, 0);
});

test.each([
  ['a straight tube', straight],
  ['a bent, tapering, tilted arm', real],
  ['the same arm pointing away', { ...real, tilt: -30 }],
  ['nearly flat', { ...real, roundness: 0.1 }],
])('%s: from the skin to the photo and back is the same place', (_, limb) => {
  const skin = new Skin(limb);
  for (const share of [0.1, 0.35, 0.5, 0.8])
    for (const angle of [-1.1, -0.5, 0, 0.4, 1.2]) {
      const spot = { along: skin.length * share, angle };
      const back = skin.toSkin(skin.toPhoto(spot));
      expect(back.along).toBeCloseTo(spot.along, 0);
      expect(back.angle).toBeCloseTo(angle, 1);
      expect(back.inside).toBe(true);
    }
});

test('beside the limb is not on it', () => {
  const skin = new Skin(straight);
  expect(skin.toSkin({ x: 200, y: 250 }).inside).toBe(true);
  expect(skin.toSkin({ x: 270, y: 250 }).inside).toBe(false);
  expect(skin.toSkin({ x: 200, y: 470 }).inside).toBe(false);
});

describe('laying a drawing on it', () => {
  const skin = new Skin(straight);
  const middle: Placed = { along: 100, angle: 0, width: 20, turn: 0, mirrored: false };
  const corners = (mesh: ReturnType<typeof wrap>) => {
    const at = (i: number) => [mesh.positions[i * 2], mesh.positions[i * 2 + 1]];
    return { topLeft: at(0), topRight: at(48), bottomLeft: at(48 * 49), all: mesh.positions };
  };

  test('makes it as big as it says, wrapped round the side', () => {
    const { topLeft, topRight, bottomLeft } = corners(wrap(skin, middle, 0.5));
    // 40 mm tall is 80 px
    expect(bottomLeft[1] - topLeft[1]).toBeCloseTo(80, 1);
    // 20 mm across on a radius of 25 mm: 0.4 rad to each side
    expect(Math.abs(topRight[0] - topLeft[0])).toBeCloseTo(2 * 50 * Math.sin(0.4), 1);
  });

  test('reads the right way round, and the other way when mirrored', () => {
    const plain = corners(wrap(skin, middle, 1));
    const mirrored = corners(wrap(skin, { ...middle, mirrored: true }, 1));
    expect(plain.topLeft[0]).toBeLessThan(plain.topRight[0]);
    expect(mirrored.topLeft[0]).toBeGreaterThan(mirrored.topRight[0]);
  });

  test('is turned and not mirrored on an arm that points up', () => {
    const up = new Skin({ ...straight, from: straight.to, to: straight.from });
    const { topLeft, topRight, bottomLeft } = corners(wrap(up, middle, 1));
    // both of its axes flip, which is half a turn
    expect(topLeft[0]).toBeGreaterThan(topRight[0]);
    expect(topLeft[1]).toBeGreaterThan(bottomLeft[1]);
  });

  test('turns clockwise', () => {
    const { topLeft, topRight } = corners(wrap(skin, { ...middle, turn: 90 }, 1));
    expect(topRight[1]).toBeGreaterThan(topLeft[1] + 30);
  });

  test('marks what has gone round the back', () => {
    const band = wrap(skin, { ...middle, width: 150 }, 8);
    const seen = [...band.facing].filter((f) => f > 0).length / band.facing.length;
    // half way round is visible: 78.5 of 150 mm
    expect(seen).toBeCloseTo(0.52, 1);
  });

  test('keeps its size where the limb gets thinner', () => {
    const cone = new Skin({ ...straight, radii: [70, 50, 30] });
    const widthAt = (along: number) => {
      const { positions, facing } = wrap(cone, { ...middle, along, width: 10 }, 1);
      const row = 24 * 49;
      expect(facing[row]).toBeGreaterThan(0.8);
      return Math.abs(positions[(row + 48) * 2] - positions[row * 2]);
    };
    expect(widthAt(40)).toBeCloseTo(20, 0);
    expect(widthAt(160)).toBeCloseTo(20, 0);
  });
});

describe('moving it', () => {
  const skin = new Skin(real);
  const placed = start(skin, 0.8);

  test('the bit of skin you grab stays under your finger', () => {
    const from = skin.toPhoto(placed);
    const to = skin.toPhoto({ along: placed.along + 30, angle: 0.5 });
    const moved = skin.toPhoto(drag(skin, placed, from, to));
    expect(Math.hypot(moved.x - to.x, moved.y - to.y)).toBeLessThan(1);
  });

  test('it cannot be lost off the end or behind', () => {
    const far = keepInReach(skin, { ...placed, along: 9999, angle: 3, turn: 540 });
    expect(far.along).toBe(skin.length);
    expect(far.angle).toBeLessThan(Math.PI / 2);
    expect(far.turn).toBe(-180);
  });

  test('it starts in view, with room round it, whatever its shape', () => {
    for (const ratio of [0.3, 1, 5]) {
      const { positions, facing } = wrap(skin, start(skin, ratio), ratio);
      expect(Math.min(...facing)).toBeGreaterThan(0.3);
      expect(positions.every((n) => Number.isFinite(n))).toBe(true);
    }
  });
});

test('measuring again keeps the drawing where it was and its millimetres true', () => {
  const placed = start(new Skin(real), 1, 60);
  const before = new Skin(real).toPhoto(placed);
  const next = rescale(real, placed, real.mmPerPx * 1.7);
  const after = new Skin(next.limb).toPhoto(next.placed);
  expect(after.x).toBeCloseTo(before.x, 1);
  expect(after.y).toBeCloseTo(before.y, 1);
  expect(next.placed.width).toBe(60);
});

test('once round an ellipse', () => {
  expect(ellipseLength(10, 10)).toBeCloseTo(20 * Math.PI, 6);
  // 4a(E(e)) for a=2, b=1
  expect(ellipseLength(2, 1)).toBeCloseTo(9.68845, 3);
});
