"use client";

import { useEffect, useRef } from "react";
import { FISH, SHARK, WHALE, type Species, type Sprite } from "./ocean-sprites.ts";

// Distâncias em pixels, tempos em segundos.
const FONT = '14px Consolas, Menlo, "DejaVu Sans Mono", monospace';
const LINE = 16;
const SURFACE = 5.5 * LINE;
const BACK_OPACITY = 0.32;
const FRONT_OPACITY = 0.42;

type Swimmer = {
  kinds: Species[];
  species: Species;
  big: boolean;
  /** Centro do corpo; "depth" é a profundidade em torno da qual ele oscila. */
  x: number;
  depth: number;
  facing: 1 | -1;
  speed: number;
  /** Fase do nado: avança mais rápido quando o bicho acelera. */
  stroke: number;
  phase: number;
  /** Impulso extra das arrancadas, que se dissipa sozinho. */
  boost: number;
  escape: number;
  /** Progresso da meia-volta, de 0 a 1; null quando nada em linha reta. */
  turn: number | null;
  spout: number;
};
type Drop = { x: number; y: number; vx: number; vy: number; age: number };
type Bubble = { x: number; y: number; speed: number; phase: number; age: number };
type Stamp = { ink: HTMLCanvasElement; body: HTMLCanvasElement; width: number; height: number };

const between = (min: number, max: number) => min + Math.random() * (max - min);
const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];

/**
 * Desenha textos uma única vez em bitmaps e depois só os move. Além de mais
 * leve, permite posições fracionárias, que o desenho direto de texto arredonda.
 */
class Stamps {
  private cache = new Map<string[], Stamp>();
  private glyphs = new Map<string, string[]>();
  readonly cell: number;
  readonly ratio: number;
  readonly color: string;

  constructor(ratio: number, color: string) {
    this.ratio = ratio;
    this.color = color;
    const context = document.createElement("canvas").getContext("2d")!;
    context.font = FONT;
    this.cell = context.measureText("M").width;
  }

  glyph(char: string): Stamp {
    let lines = this.glyphs.get(char);
    if (!lines) this.glyphs.set(char, (lines = [char]));
    return this.of(lines);
  }

  of(lines: string[]): Stamp {
    let stamp = this.cache.get(lines);
    if (!stamp) this.cache.set(lines, (stamp = this.make(lines)));
    return stamp;
  }

  private make(lines: string[]): Stamp {
    const width = Math.ceil(Math.max(...lines.map((line) => line.length)) * this.cell) + 2;
    const height = lines.length * LINE + 2;
    const layer = () => {
      const canvas = document.createElement("canvas");
      canvas.width = Math.ceil(width * this.ratio);
      canvas.height = Math.ceil(height * this.ratio);
      const context = canvas.getContext("2d")!;
      context.scale(canvas.width / width, canvas.height / height);
      context.fillStyle = this.color;
      context.font = FONT;
      context.textBaseline = "top";
      return { canvas, context };
    };
    const ink = layer();
    const body = layer();
    lines.forEach((line, row) => {
      ink.context.fillText(line, 1, row * LINE + 1);
      // Do primeiro ao último caractere da linha: é a área que cobre o que está atrás.
      const start = line.search(/\S/);
      if (start < 0) return;
      const length = line.trimEnd().length - start;
      body.context.fillRect(1 + start * this.cell, row * LINE + 1, length * this.cell, LINE);
    });
    return { ink: ink.canvas, body: body.canvas, width, height };
  }
}

class Scene {
  private swimmers: Swimmer[] = [];
  private bubbles: Bubble[] = [];
  private drops: Drop[] = [];
  private weeds: { x: number; height: number; phase: number }[] = [];
  private time = between(0, 100);
  readonly width: number;
  readonly height: number;
  private readonly cell: number;

  constructor(width: number, height: number, cell: number) {
    this.width = width;
    this.height = height;
    this.cell = cell;
    this.add([WHALE], true);
    this.add([SHARK], true);
    if (width > 850) this.add([SHARK], true);
    const fish = Math.min(16, Math.max(5, Math.round((width * height) / 52_000)));
    for (let i = 0; i < fish; i++) this.add(FISH, false);
    for (let x = between(8, 45); x < width; x += between(40, 125)) {
      this.weeds.push({ x, height: Math.floor(between(2, 7)), phase: between(0, 6) });
    }
    for (let i = 0; i < width / 62; i++) this.bubble(between(0, width), between(SURFACE, height));
  }

  private widthOf = ({ species }: Swimmer) => species.right.width * this.cell;
  private heightOf = ({ species }: Swimmer) => species.right.lines.length * LINE;

  private add(kinds: Species[], big: boolean) {
    const swimmer: Swimmer = {
      kinds, big, species: kinds[0], x: 0, depth: 0, facing: 1, speed: 0,
      stroke: between(0, 6), phase: between(0, 6), boost: 0, escape: 0, turn: null, spout: between(2, 6),
    };
    this.launch(swimmer);
    swimmer.x = between(0, this.width);
    this.swimmers.push(swimmer);
  }

  /** Coloca o bicho fora da tela, em um lado e uma profundidade sorteados. */
  private launch(swimmer: Swimmer) {
    swimmer.species = pick(swimmer.kinds);
    swimmer.facing = Math.random() < 0.5 ? 1 : -1;
    swimmer.speed = swimmer.big ? between(16, 38) : between(22, 70);
    swimmer.boost = swimmer.escape = 0;
    swimmer.turn = null;
    const outside = this.widthOf(swimmer) / 2 + between(0, swimmer.big ? 300 : 120);
    swimmer.x = swimmer.facing > 0 ? -outside : this.width + outside;
    swimmer.depth = this.freeDepth(swimmer);
  }

  private depthRange(swimmer: Swimmer): [number, number] {
    const half = this.heightOf(swimmer) / 2;
    // Os grandes preferem o fundo, onde não disputam espaço com o título.
    const highest = (swimmer.big ? this.height * 0.55 : SURFACE + 3 * LINE) + half;
    return [highest, Math.max(highest + LINE, this.height - half - 1.5 * LINE)];
  }

  /** Entre algumas profundidades sorteadas, fica com a mais distante dos outros bichos. */
  private freeDepth(swimmer: Swimmer): number {
    const [highest, deepest] = this.depthRange(swimmer);
    const others = this.swimmers.filter((other) => other !== swimmer && other.big === swimmer.big);
    let best = { depth: highest, room: -1 };
    for (let i = 0; i < 6; i++) {
      const depth = between(highest, deepest);
      const room = Math.min(this.height, ...others.map((other) => Math.abs(other.depth - depth)));
      if (room > best.room) best = { depth, room };
    }
    return best.depth;
  }

  /** Sobe e desce devagar em torno da profundidade, com a inclinação que acompanha o movimento. */
  private pose(swimmer: Swimmer): { y: number; tilt: number } {
    const [reach, pace] = swimmer.big ? [10, 0.45] : [16, 0.8];
    const angle = this.time * pace + swimmer.phase;
    const climb = Math.cos(angle) * reach * pace + swimmer.escape * swimmer.boost;
    const forward = swimmer.speed * (1 + swimmer.boost);
    return {
      y: swimmer.depth + Math.sin(angle) * reach,
      tilt: Math.atan2(climb, forward) * 0.6 * swimmer.facing,
    };
  }

  private swim(swimmer: Swimmer, seconds: number) {
    const { big } = swimmer;
    const half = this.widthOf(swimmer) / 2;
    const chance = (perSecond: number) => Math.random() < perSecond * seconds;

    // Peixes arrancam de vez em quando e fogem de quem é grande e chega perto.
    if (!big && swimmer.boost < 0.4) {
      const threat = this.swimmers.find(
        (other) => other.big && other.species === SHARK &&
          Math.abs(other.x - swimmer.x) < 190 && Math.abs(other.depth - swimmer.depth) < 80,
      );
      if (threat) {
        swimmer.boost = between(1.8, 2.8);
        swimmer.escape = swimmer.depth < threat.depth ? -22 : 22;
      } else if (chance(0.14)) {
        swimmer.boost = between(1.2, 2.4);
        swimmer.escape = between(-14, 14);
      }
    }
    swimmer.boost *= Math.exp(-seconds * 1.1);
    const [highest, deepest] = this.depthRange(swimmer);
    const depth = swimmer.depth + swimmer.escape * swimmer.boost * seconds;
    swimmer.depth = Math.min(deepest, Math.max(highest, depth));

    if (swimmer.turn !== null) {
      swimmer.turn += seconds / (big ? 2.2 : 0.8);
      if (swimmer.turn >= 1) {
        swimmer.turn = null;
        swimmer.facing = swimmer.facing > 0 ? -1 : 1;
      }
    } else if (swimmer.x > this.width * 0.15 && swimmer.x < this.width * 0.85 && chance(big ? 0.015 : 0.05)) {
      swimmer.turn = 0;
    }

    // Na meia-volta a velocidade passa por zero e inverte.
    const heading = swimmer.facing * Math.cos((swimmer.turn ?? 0) * Math.PI);
    const thrust = 1 + swimmer.boost + 0.2 * Math.sin(swimmer.stroke * 2);
    swimmer.x += heading * swimmer.speed * thrust * seconds;
    swimmer.stroke += (big ? 2.4 : 5 + swimmer.speed * 0.05) * (1 + swimmer.boost) * seconds;

    const gone = heading > 0 ? swimmer.x - half > this.width : swimmer.x + half < 0;
    if (gone) return this.launch(swimmer);
    if (chance(big ? 0.4 : 0.08 + swimmer.boost)) this.bubble(swimmer.x + heading * half, this.pose(swimmer).y);

    if (swimmer.species === WHALE) {
      swimmer.spout -= seconds;
      if (swimmer.spout < -1.3) swimmer.spout = between(4, 9);
      else if (swimmer.spout < 0 && swimmer.turn === null && chance(38)) this.spray(swimmer);
    }
  }

  private spray(whale: Swimmer) {
    const sprite = whale.facing > 0 ? whale.species.right : whale.species.left;
    const hole = (sprite.lines[0].indexOf(":") + 0.5) * this.cell - this.widthOf(whale) / 2;
    this.drops.push({
      x: whale.x + hole,
      y: this.pose(whale).y - this.heightOf(whale) / 2,
      vx: between(-26, 26),
      vy: between(-105, -70),
      age: 0,
    });
  }

  private bubble(x: number, y: number) {
    this.bubbles.push({ x, y, speed: between(22, 60), phase: between(0, 6), age: 0 });
  }

  /** Avança pelo tempo real decorrido: a velocidade é a mesma em telas de 60 ou 144 Hz. */
  step(seconds: number) {
    this.time += seconds;
    for (const swimmer of this.swimmers) this.swim(swimmer, seconds);
    for (const drop of this.drops) {
      drop.vy += 120 * seconds;
      drop.x += drop.vx * seconds;
      drop.y += drop.vy * seconds;
      drop.age += seconds;
    }
    this.drops = this.drops.filter((drop) => drop.age < 1.3);
    if (Math.random() < (this.width / 560) * seconds) this.bubble(between(0, this.width), this.height - LINE);
    for (const bubble of this.bubbles) {
      bubble.y -= bubble.speed * seconds;
      bubble.age += seconds;
    }
    this.bubbles = this.bubbles.filter((bubble) => bubble.y > SURFACE);
  }

  /**
   * Desenha o bicho coluna por coluna. Uma onda percorre o corpo da cabeça à
   * cauda, quase nula na cabeça e forte na cauda, que também encolhe e estica.
   */
  private drawSwimmer(context: CanvasRenderingContext2D, stamps: Stamps, swimmer: Swimmer) {
    const { big, stroke, phase, boost } = swimmer;
    const turn = swimmer.turn ?? 0;
    const facing = turn < 0.5 ? swimmer.facing : -swimmer.facing;
    const sprite = facing > 0 ? swimmer.species.right : swimmer.species.left;
    const blinking = (this.time + phase * 3) % (3.5 + phase * 0.4) < 0.16;
    const stamp = stamps.of(blinking ? sprite.blink : sprite.lines);
    const { y, tilt } = this.pose(swimmer);
    const { cell } = this;
    const full = sprite.width * cell;
    const sway = (2.4 + full * 0.016) * (1 + Math.min(boost, 1.5) * 0.35);

    const columns = Array.from({ length: sprite.width }, (_, fromHead) => {
      const along = (fromHead + 0.5) / sprite.width;
      const flex = along ** 1.6;
      return {
        index: facing > 0 ? sprite.width - 1 - fromHead : fromHead,
        lift: Math.sin(stroke - along * (big ? 3.6 : 2.6)) * sway * (0.12 + flex),
        width: cell * (1 - (big ? 0.12 : 0.3) * flex * (0.5 + 0.5 * Math.sin(stroke * 2 - along * 2))),
      };
    });

    context.save();
    context.translate(swimmer.x, y);
    context.rotate(tilt * Math.abs(Math.cos(turn * Math.PI)));
    context.scale(Math.max(0.04, Math.abs(Math.cos(turn * Math.PI))), 1);
    const paint = (layer: HTMLCanvasElement, overlap: number) => {
      let edge = (facing * full) / 2;
      for (const { index, lift, width } of columns) {
        const left = facing > 0 ? edge - width : edge;
        context.drawImage(
          layer,
          (1 + index * cell) * stamps.ratio, 0, cell * stamps.ratio, layer.height,
          left - overlap, lift - stamp.height / 2, width + overlap * 2, stamp.height,
        );
        edge -= facing * width;
      }
    };
    context.globalAlpha = 1;
    context.globalCompositeOperation = "destination-out";
    paint(stamp.body, 0.5);
    context.globalCompositeOperation = "source-over";
    context.globalAlpha = big ? BACK_OPACITY : FRONT_OPACITY;
    paint(stamp.ink, 0);
    context.restore();
  }

  draw(context: CanvasRenderingContext2D, stamps: Stamps) {
    const { time, width, height, cell } = this;
    const put = (stamp: Stamp, x: number, y: number, scale = 1) =>
      context.drawImage(stamp.ink, x, y, stamp.width * scale, stamp.height * scale);

    context.globalAlpha = BACK_OPACITY;
    const ripple = stamps.glyph("~");
    const drift = (time * 12) % (9 * cell);
    for (let x = -9 * cell; x < width; x += 9 * cell) {
      for (let i = 0; i < 3; i++) {
        const left = x + drift + i * cell;
        put(ripple, left, SURFACE + 3 * LINE + Math.sin(left * 0.02 + time) * 3);
      }
    }
    for (let i = 0; i * cell < width; i++) put(stamps.glyph("..:,.;.:'.,"[(i * 7) % 11]), i * cell, height - LINE);
    for (const weed of this.weeds) {
      for (let i = 0; i < weed.height; i++) {
        // A raiz fica presa e a ponta balança mais.
        const sway = Math.sin(time * 0.9 + weed.phase - i * 0.45) * (i + 1) * 1.5;
        put(stamps.glyph(i % 2 ? ")" : "("), weed.x + sway, height - (i + 2) * LINE);
      }
    }

    for (const big of [true, false]) {
      for (const swimmer of this.swimmers) {
        if (swimmer.big === big) this.drawSwimmer(context, stamps, swimmer);
      }
    }

    for (const { x, y, age } of this.drops) {
      context.globalAlpha = FRONT_OPACITY * (1 - age / 1.3);
      put(stamps.glyph(age < 0.35 ? ":" : age < 0.8 ? "'" : "."), x - cell / 2, y - LINE / 2);
    }

    const bubble = stamps.glyph("O");
    for (const { x, y, phase, age } of this.bubbles) {
      // Cresce enquanto sobe e some aos poucos perto da superfície.
      const scale = 0.4 + 0.6 * (1 - y / height);
      context.globalAlpha = FRONT_OPACITY * Math.min(1, age * 2, (y - SURFACE) / (2 * LINE));
      put(bubble, x + Math.sin(time * 1.6 + phase) * 6, y, scale);
    }

    context.globalAlpha = FRONT_OPACITY;
    for (let x = 0; x < width; x += cell) {
      const swell = Math.sin(x * 0.017 + time * 0.75) + Math.sin(x * 0.0065 - time * 0.45);
      put(ripple, x, SURFACE - LINE / 2 + swell * 9);
    }
    context.globalAlpha = 1;
  }
}

export function Ocean() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const context = canvas.getContext("2d")!;
    const style = getComputedStyle(canvas);
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let stamps: Stamps | null = null;
    let scene: Scene | null = null;
    let frame = 0;
    let last = 0;

    function resize() {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const ratio = devicePixelRatio || 1;
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      draw();
    }

    function draw() {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const ratio = devicePixelRatio || 1;
      // Refaz os bitmaps se o tema ou o zoom mudar.
      if (stamps?.color !== style.color || stamps.ratio !== ratio) stamps = new Stamps(ratio, style.color);
      // A barra de endereço do celular muda a altura ao rolar; não recomeça por tão pouco.
      if (!scene || scene.width !== width || Math.abs(scene.height - height) > 100) {
        scene = new Scene(width, height, stamps.cell);
      }
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.translate(0, height - scene.height);
      scene.draw(context, stamps);
    }

    function loop(now: number) {
      frame = requestAnimationFrame(loop);
      // O limite evita um salto ao voltar de outra aba.
      scene?.step(Math.min((now - last) / 1000, 0.05));
      last = now;
      draw();
    }

    function start() {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (reduced.matches) draw();
      else frame = requestAnimationFrame(loop);
    }

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    reduced.addEventListener("change", start);
    start();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      reduced.removeEventListener("change", start);
    };
  }, []);

  return <canvas ref={ref} className="ocean" aria-hidden="true" />;
}
