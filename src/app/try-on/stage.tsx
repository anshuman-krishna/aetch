'use client';

import { useEffect, useMemo, useRef, type KeyboardEvent, type PointerEvent } from 'react';
import type { Look } from '@/tryon/age';
import type { Ink } from '@/tryon/ink';
import { Skin, type Limb, type Point } from '@/tryon/limb';
import { paint, type Box, type Surface } from '@/tryon/paint';
import { drag, keepInReach, wrap, type Mesh, type Placed } from '@/tryon/placing';

export type Line = [Point, Point];

interface Props {
  surface: Surface;
  limb: Limb;
  /** already at the right size and age */
  ink: Ink | null;
  look: Look;
  placed: Placed;
  title: string;
  mode: 'place' | 'outline' | 'measure';
  line: Line;
  onPlaced: (placed: Placed) => void;
  onLimb: (limb: Limb) => void;
  onLine: (line: Line) => void;
}

const { hypot, atan2, PI } = Math;
const path = (points: Point[], closed = false) =>
  points.map(({ x, y }, i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('') +
  (closed ? 'Z' : '');

/** The photo with the drawing in it, and whatever is there to be grabbed. */
export function Stage(props: Props) {
  const { surface, limb, ink, look, placed, title, mode, line } = props;
  const { width, height } = surface.photo;
  const canvas = useRef<HTMLCanvasElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const shown = useRef<{ surface?: Surface; view?: ImageData; box?: Box }>({});

  const skin = useMemo(() => new Skin(limb), [limb]);
  const ratio = ink ? ink.width / ink.height : 1;
  const mesh = useMemo(() => wrap(skin, placed, ratio), [skin, placed, ratio]);

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      const ctx = canvas.current?.getContext('2d');
      if (!ctx) return;
      const { data } = surface.photo;
      const now = shown.current;
      if (now.surface !== surface) {
        now.surface = surface;
        now.view = new ImageData(new Uint8ClampedArray(data), width, height);
        now.box = undefined;
        ctx.putImageData(now.view, 0, 0);
      }
      const view = now.view!;
      const before = now.box;
      // put the photo back where the drawing was
      if (before)
        for (let y = before.top; y <= before.bottom; y++) {
          const [a, b] = [(y * width + before.left) * 4, (y * width + before.right + 1) * 4];
          view.data.set(data.subarray(a, b), a);
        }
      const box = ink ? paint(surface, ink, mesh, look, view.data) : undefined;
      now.box = box && box.right >= box.left ? box : undefined;
      for (const { left, top, right, bottom } of [before, now.box].filter((b) => b !== undefined))
        ctx.putImageData(view, 0, 0, left, top, right - left + 1, bottom - top + 1);
    });
    return () => cancelAnimationFrame(frame);
  }, [surface, ink, mesh, look, width, height]);

  const at = (event: { clientX: number; clientY: number }): Point => {
    const box = svg.current!.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) / box.width) * width,
      y: ((event.clientY - box.top) / box.height) * height,
    };
  };

  return (
    <div className="relative" style={{ aspectRatio: `${width} / ${height}` }}>
      <canvas
        ref={canvas}
        width={width}
        height={height}
        role="img"
        aria-label={`${title} on the skin, ${(placed.width / 10).toFixed(1)} cm wide`}
        className="absolute inset-0 size-full"
      />
      <svg
        ref={svg}
        viewBox={`0 0 ${width} ${height}`}
        className="absolute inset-0 size-full overflow-hidden select-none"
      >
        {mode === 'place' && ink && (
          <Drawing {...props} skin={skin} mesh={mesh} at={at} unit={width / 400} />
        )}
        {mode === 'outline' && <Outline {...props} skin={skin} at={at} unit={width / 400} />}
        {mode === 'measure' && (
          <Ruler line={line} onLine={props.onLine} at={at} unit={width / 400} />
        )}
      </svg>
    </div>
  );
}

interface Tools {
  at: (event: { clientX: number; clientY: number }) => Point;
  /** about one css pixel on a phone, in pixels of the photo */
  unit: number;
}

/** The part of the drawing that can be seen, as an area to grab. */
function edgeOf({ positions, facing }: Mesh): Point[] {
  const row = Math.sqrt(facing.length);
  const at = (i: number) => ({ x: positions[i * 2], y: positions[i * 2 + 1] });
  const round: number[] = [];
  for (let i = 0; i < row - 1; i++) round.push(i);
  for (let i = 0; i < row - 1; i++) round.push(row * i + row - 1);
  for (let i = row - 1; i > 0; i--) round.push(row * (row - 1) + i);
  for (let i = row - 1; i > 0; i--) round.push(row * i);
  return round.filter((i) => facing[i] > 0).map(at);
}

function Drawing({
  skin,
  mesh,
  at,
  unit,
  placed,
  title,
  onPlaced,
}: Props & Tools & { skin: Skin; mesh: Mesh }) {
  const fingers = useRef(new Map<number, Point>());
  const held = useRef<{ placed: Placed; from: Point; apart?: number; angle?: number }>(null);

  /** Starts over from where things are now, whenever a finger comes or goes. */
  function hold() {
    const [a, b] = fingers.current.values();
    held.current = !a
      ? null
      : b
        ? {
            placed,
            from: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
            apart: hypot(a.x - b.x, a.y - b.y),
            angle: atan2(b.y - a.y, b.x - a.x),
          }
        : { placed, from: a };
  }
  const down = (event: PointerEvent<SVGElement>) => {
    if (event.button) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    fingers.current.set(event.pointerId, at(event));
    hold();
  };
  const move = (event: PointerEvent) => {
    if (!held.current || !fingers.current.has(event.pointerId)) return;
    fingers.current.set(event.pointerId, at(event));
    const [a, b] = fingers.current.values();
    const { placed: was, from, apart, angle } = held.current;
    if (!b) return onPlaced(drag(skin, was, from, a));
    const bigger = hypot(a.x - b.x, a.y - b.y) / Math.max(1, apart!);
    const turned = ((atan2(b.y - a.y, b.x - a.x) - angle!) * 180) / PI;
    const moved = drag(skin, was, from, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    onPlaced(keepInReach(skin, { ...moved, width: was.width * bigger, turn: was.turn + turned }));
  };
  const up = (event: PointerEvent) => {
    fingers.current.delete(event.pointerId);
    hold();
  };

  function key(event: KeyboardEvent) {
    const step = (event.shiftKey ? 10 : 2) / skin.limb.mmPerPx;
    const to = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[event.key];
    const change = {
      '+': { width: placed.width * 1.05 },
      '=': { width: placed.width * 1.05 },
      '-': { width: placed.width / 1.05 },
      ',': { turn: placed.turn - 5 },
      '.': { turn: placed.turn + 5 },
    }[event.key];
    if (!to && !change) return;
    event.preventDefault();
    if (change) return onPlaced(keepInReach(skin, { ...placed, ...change }));
    const here = skin.toPhoto(placed);
    onPlaced(drag(skin, placed, here, { x: here.x + to![0], y: here.y + to![1] }));
  }

  return (
    <>
      {/* a tap elsewhere on the limb moves the drawing there */}
      <rect
        width="100%"
        height="100%"
        fill="transparent"
        onClick={(event) => {
          const spot = skin.toSkin(at(event));
          if (spot.inside) onPlaced(keepInReach(skin, { ...placed, ...spot }));
        }}
      />
      <path
        d={path(edgeOf(mesh), true)}
        fill="transparent"
        strokeWidth={24 * unit}
        stroke="transparent"
        strokeLinejoin="round"
        tabIndex={0}
        role="button"
        aria-label={`${title}. Arrow keys move it, plus and minus change its size, comma and full stop turn it`}
        className="peer cursor-grab touch-none outline-none active:cursor-grabbing"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        onWheel={(event) => {
          // a pinch on a trackpad arrives as a wheel with ctrl held
          if (event.ctrlKey)
            onPlaced(
              keepInReach(skin, { ...placed, width: placed.width * Math.exp(-event.deltaY / 200) }),
            );
        }}
      />
      <path
        d={path(edgeOf(mesh), true)}
        className="pointer-events-none fill-none stroke-transparent peer-hover:stroke-[#4a33b0] peer-focus-visible:stroke-[#4a33b0]"
        strokeWidth={1.5 * unit}
        strokeDasharray={`${5 * unit} ${4 * unit}`}
      />
    </>
  );
}

interface HandleProps extends Tools {
  point: Point;
  label: string;
  onMove: (to: Point) => void;
}

function Handle({ point, label, onMove, at, unit }: HandleProps) {
  return (
    <g
      tabIndex={0}
      role="button"
      aria-label={`${label}. Arrow keys move it`}
      className="group/handle cursor-move touch-none outline-none"
      transform={`translate(${point.x} ${point.y})`}
      onPointerDown={(event) => event.currentTarget.setPointerCapture(event.pointerId)}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) onMove(at(event));
      }}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 10 : 2;
        const by = {
          ArrowLeft: [-step, 0],
          ArrowRight: [step, 0],
          ArrowUp: [0, -step],
          ArrowDown: [0, step],
        }[event.key];
        if (!by) return;
        event.preventDefault();
        onMove({ x: point.x + by[0], y: point.y + by[1] });
      }}
    >
      <circle r={22 * unit} fill="transparent" />
      <circle
        r={7 * unit}
        strokeWidth={2 * unit}
        className="fill-white stroke-[#4a33b0] group-hover/handle:fill-[#4a33b0] group-focus-visible/handle:fill-[#4a33b0]"
      />
    </g>
  );
}

function Outline({ skin, limb, onLimb, ...tools }: Props & Tools & { skin: Skin }) {
  const { unit } = tools;
  const spots = Array.from({ length: 25 }, (_, i) => skin.spine(i / 24));
  const side = (way: number) =>
    spots.map((p) => ({ x: p.x + p.dy * p.radius * way, y: p.y - p.dx * p.radius * way }));
  const middle = skin.spine(0.5);
  const edges = [0, 0.5, 1].map((s) => {
    const p = skin.spine(s);
    return { s, x: p.x + p.dy * p.radius, y: p.y - p.dx * p.radius, p };
  });

  function widen(i: number, to: Point) {
    const { p } = edges[i];
    const radius = Math.max(8 * unit, (to.x - p.x) * p.dy - (to.y - p.y) * p.dx);
    const radii: Limb['radii'] = [...limb.radii];
    radii[i] = radius;
    onLimb({ ...limb, radii });
  }

  return (
    <>
      <g
        className="pointer-events-none fill-none stroke-[#4a33b0]"
        strokeWidth={1.75 * unit}
        strokeLinecap="round"
      >
        <path d={path(side(1))} />
        <path d={path(side(-1))} />
        {[0, 0.25, 0.5, 0.75, 1].map((s) => (
          <path key={s} d={path(skin.ring(s))} strokeWidth={unit} />
        ))}
        <path d={path(spots)} strokeWidth={unit} strokeDasharray={`${6 * unit} ${6 * unit}`} />
      </g>
      <Handle
        {...tools}
        point={limb.from}
        label="One end of the limb"
        onMove={(from) => onLimb({ ...limb, from })}
      />
      <Handle
        {...tools}
        point={middle}
        label="The bend"
        onMove={({ x, y }) =>
          onLimb({
            ...limb,
            bend: {
              x: 2 * x - (limb.from.x + limb.to.x) / 2,
              y: 2 * y - (limb.from.y + limb.to.y) / 2,
            },
          })
        }
      />
      <Handle
        {...tools}
        point={limb.to}
        label="The other end of the limb"
        onMove={(to) => onLimb({ ...limb, to })}
      />
      {edges.map((edge, i) => (
        <Handle
          key={edge.s}
          {...tools}
          point={edge}
          label={
            [
              'How wide it is at one end',
              'How wide it is in the middle',
              'How wide it is at the other end',
            ][i]
          }
          onMove={(to) => widen(i, to)}
        />
      ))}
    </>
  );
}

function Ruler({ line, onLine, ...tools }: Tools & Pick<Props, 'line' | 'onLine'>) {
  const [a, b] = line;
  const { unit } = tools;
  return (
    <>
      <path
        d={path([a, b])}
        className="pointer-events-none stroke-[#bd1c28]"
        strokeWidth={2 * unit}
      />
      <Handle {...tools} point={a} label="One edge of the thing" onMove={(to) => onLine([to, b])} />
      <Handle {...tools} point={b} label="Its other edge" onMove={(to) => onLine([a, to])} />
    </>
  );
}
