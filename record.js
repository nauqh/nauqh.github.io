// The drawings that run on the graphics card: the record, the strips it uncoils into, and the genres
// written as a record. A plain canvas needed 100 ms for one frame of the groove on a dense laptop screen.
// Each one is centred on 0, 0 of the canvas context it gets, and stays inside the radius r.

export const TAU = Math.PI * 2;
export const HOLE = 6; // empty turns in the middle, so that one turn alone still reads as a ring
export const LENS = 8; // how far the 1980s are enlarged
export const PAD = 8; // room around the disc for the needle and the waves on the rim
const SECONDS = 8; // music on each uncoiled strip
const HAND = "600 100px Inter, sans-serif";
const INK = [27, 27, 27];
const SOUND = [47, 95, 143];
const RHYTHM = [196, 80, 106];

export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v) => Math.min(1, Math.max(0, v));
const mix = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
export const own = (d) => mix(SOUND, RHYTHM, d.drive); // the decade's own colour

const LINES = `
const float TAU = 6.2831853;
uniform float side, ratio, thick;               // css px of the canvas, device px in one of them, half a line
uniform float pitch, turns, cut, zoom, hold, rim; // the record
uniform float angle, outer, gap, top, left;     // the strips
uniform float start[11], count[11], phase[11], tall[11], drive[11];
uniform vec4 ink[11];
out vec4 color;

// A clean wave is a sine. Driving it harder flattens the tops, as an electric amp does.
float wave(float at, float push) {
	float k = .01 + 5. * push * push;
	return tanh(k * sin(at)) / tanh(k);
}

// Lays the line of decade i over this pixel. The pixel is off css px outside the middle of the line,
// where the wave is at that phase, and rate is how much the phase grows in one css px along it.
void lay(int i, float off, float at, float rate, float part) {
	if (abs(off) > tall[i] + thick + 1.) return;
	float far = abs(off);
	if (tall[i] > .01) {
		float reach = thick + 1. / ratio;
		vec2 a = vec2(-reach, tall[i] * wave(at - reach * rate, drive[i]));
		far = 1e3;
		for (int j = 1; j <= 8; j++) {
			float x = reach * (float(j) / 4. - 1.);
			vec2 b = vec2(x, tall[i] * wave(at + x * rate, drive[i]));
			vec2 edge = b - a, gone = vec2(0, off) - a;
			far = min(far, length(gone - edge * clamp(dot(gone, edge) / dot(edge, edge), 0., 1.)));
			a = b;
		}
	}
	float cover = max(0., min(far * ratio + .5, thick * ratio) - max(far * ratio - .5, -thick * ratio));
	cover *= part * ink[i].a;
	color = vec4(ink[i].rgb, 1) * cover + color * (1. - cover);
}

void main() {
	vec2 p = gl_FragCoord.xy / ratio - side / 2.;
	color = vec4(0);
	if (gap > 0.) {
		float x = p.x - left, y = top - p.y;
		// Written this way it stays exact when the strips are straight and their centre is far away.
		float off = (x * x + y * y - 2. * outer * y) / (length(vec2(x, outer - y)) + outer);
		float turn = atan(x, outer - y);
		if (turn < (angle - TAU) / 2.) turn += TAU;
		float near = round(-off / gap);
		for (float k = max(0., near - 1.); k <= min(10., near + 1.); k++) {
			int i = 10 - int(k);
			float far = outer - k * gap;
			float ends = clamp(min(turn, angle - turn) * far * ratio + .5, 0., 1.);
			lay(i, off + k * gap, TAU * count[i] * turn / angle, TAU * count[i] / (angle * far), ends);
		}
		return;
	}
	vec2 q = vec2(p.x, p.y - hold) / zoom + vec2(0, hold);
	float far = length(q) / pitch - ${HOLE}.;
	float base = fract(turns + atan(q.x, q.y) / TAU);
	float near = base + round(far - base);
	for (float t = near - 1.; t <= near + 1.; t++) {
		if (t < 0. || t > min(turns, cut)) continue;
		int i = 0;
		for (int j = 1; j < 11; j++) if (t >= start[j]) i = j;
		float at = TAU * fract(phase[i] + count[i] * (t - start[i]));
		lay(i, (far - t) * pitch * zoom, at, count[i] / (pitch * zoom * (${HOLE}. + t)), 1.);
	}
	color *= clamp((rim - length(p)) * ratio + .5, 0., 1.);
}`;

const STAMPS = `
in vec4 spot;
out vec2 from;
void main() { gl_Position = vec4(spot.xy, 0, 1); from = spot.zw; }`;
const STAMPED = `
uniform sampler2D plate;
uniform vec4 ink[1];
in vec2 from;
out vec4 color;
void main() { color = ink[0] * texture(plate, from).a; }`;
const WHOLE = "void main() { gl_Position = vec4(vec2(gl_VertexID & 1, gl_VertexID >> 1) * 4. - 1., 0, 1); }";

function setUp() {
	const gl = document.createElement("canvas").getContext("webgl2", { antialias: false, depth: false });
	if (!gl) return null;
	const [lines, stamps] = [[WHOLE, LINES], [STAMPS, STAMPED]].map((sources) => {
		const program = gl.createProgram();
		sources.forEach((source, i) => {
			const shader = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER);
			gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
			gl.compileShader(shader);
			gl.attachShader(program, shader);
		});
		gl.linkProgram(program);
		return program;
	});
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
	gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
	for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
	for (const key of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, key, gl.CLAMP_TO_EDGE);
	return { gl, lines, stamps };
}

let kit = setUp();
// Asked only once the data is there. The card gets its programs ready meanwhile, and asking makes the page wait for it.
export const able = () => Boolean(kit) && [kit.lines, kit.stamps].every((one) => kit.gl.getProgramParameter(one, kit.gl.LINK_STATUS));

// Draws with one of the two programs and copies the result into the context.
function draw(c, name, values, vertices = 3) {
	const { gl } = kit;
	const { width, height } = c.canvas;
	if (gl.canvas.width !== width) gl.canvas.width = gl.canvas.height = width;
	gl.viewport(0, 0, width, height);
	gl.clear(gl.COLOR_BUFFER_BIT);
	gl.useProgram(kit[name]);
	for (const [key, value] of Object.entries(values)) {
		const place = gl.getUniformLocation(kit[name], key);
		if (key === "ink") gl.uniform4fv(place, value);
		else gl.uniform1fv(place, [value].flat());
	}
	gl.drawArrays(gl.TRIANGLES, 0, vertices);
	c.save();
	c.resetTransform();
	c.drawImage(gl.canvas, 0, 0);
	c.restore();
}

const begin = () => {
	if (kit?.gl.isContextLost()) kit = setUp();
	return Boolean(kit);
};

/* ========== The record ========== */
// s: turns laid so far (the needle stays at the top and the past shrinks inwards), waves from 0 to 1,
// cut for how much is engraved, and zoom.
export function disc(c, r, s, decades) {
	if (!begin()) return;
	const line = Math.min((r / (HOLE + s.turns)) * 0.45, 14);
	const pitch = (r - line) / (HOLE + s.turns);
	const near = Math.log(s.zoom) / Math.log(LENS);
	const middle = decades.find((d) => d.name === "1980s");
	draw(c, "lines", {
		side: c.canvas.width / c.getTransform().a,
		ratio: c.getTransform().a,
		thick: (line / 2) * s.zoom,
		pitch,
		turns: s.turns,
		cut: s.cut,
		zoom: s.zoom,
		// The one point that stays put, so that the 1980s end up in the middle.
		hold: (pitch * (HOLE + (middle.start + middle.end) / 2) * LENS) / (LENS - 1),
		rim: r + 1.5,
		gap: 0,
		start: decades.map((d) => d.start),
		count: decades.map((d) => d.bpm),
		phase: decades.map((d) => d.phase),
		tall: decades.map((d) => 0.5 * d.height * s.waves * pitch * s.zoom),
		drive: decades.map((d) => d.drive),
		ink: decades.flatMap((d) => {
			const past = lerp(1, 0.28, clamp((s.turns - d.end) / (0.1 * d.turns)));
			const colour = mix(INK, own(d), s.waves).map((v) => v / 255);
			return [...colour, lerp(past, 1, s.waves) * (d === middle ? 1 : lerp(1, 0.3, near))];
		}),
	});
	c.globalAlpha = 1 - s.waves;
	c.fillStyle = `rgb(${INK})`;
	c.beginPath();
	c.arc(0, line - r, Math.max(4.5, line * 0.95), 0, TAU);
	c.fill();
	c.globalAlpha = 1;
}

/* ========== The strips ========== */
// One strip per decade. Straight (bend 0) it is eight seconds of sound, coiled (bend 1) it is a ring of a record.
export function strips(c, r, s, decades) {
	if (!begin()) return;
	const count = decades.length;
	const type = Math.min(13, Math.max(11, r * 0.05));
	const angle = Math.max(1e-4, 0.75 * TAU * s.bend);
	const early = 1 - (1 - s.bend) ** 3.6; // the rows close up first, or their ends would hang out of the frame
	const gap = lerp((2 * r) / count, 0.08 * r, early);
	const top = lerp(r - r / count, 0.97 * r, early);
	const left = lerp(type * 3.4 - r, 0, s.bend);
	const width = r - left - lerp(type * 4.6, 0.03 * r, s.bend);
	draw(c, "lines", {
		side: c.canvas.width / c.getTransform().a,
		ratio: c.getTransform().a,
		thick: Math.max(0.7, r * 0.0038),
		angle,
		// All strips bend around one centre, so they never cross, and the outer one just fits.
		outer: Math.min(width / Math.sin(Math.min(angle, TAU / 4)), (0.97 * r + top) / (1 - Math.cos(Math.min(angle, TAU / 2)))),
		gap,
		top,
		left,
		count: decades.map((d) => (d.bpm / 60) * SECONDS),
		tall: decades.map((d) => gap * 0.4 * lerp(0.4, d.height, s.loud)),
		drive: decades.map((d) => d.drive * s.electric),
		ink: decades.flatMap((d, i) => [
			...mix(INK, own(d), s.electric).map((v) => v / 255),
			lerp(0.22, 1, s.focus[i]),
		]),
	});
	c.fillStyle = `rgb(${INK})`;
	c.textBaseline = "middle";
	decades.forEach((d, i) => {
		const y = (count - 1 - i) * gap - top;
		const loud = lerp(0.6, 1, s.focus[i]);
		c.textAlign = "right";
		c.font = `600 ${type}px Inter, sans-serif`;
		c.globalAlpha = loud * clamp(1 - s.bend * 3);
		c.fillText(d.name, left - 9, y);
		c.textAlign = "left";
		c.font = `400 ${type}px Inter, sans-serif`;
		c.globalAlpha = loud * clamp(1 - s.bend * 20);
		c.fillText(s.value(d), left + width + 12, y);
	});
	c.globalAlpha = 1;
}

/* ========== The genres ========== */
const measure = document.createElement("canvas").getContext("2d");
const em = (text) => measure.measureText(text).width / 100;

// How far a letter moves the line on, given the next one. All the names are made of a few hundred pairs.
const pairs = new Map();
function advance(letter, next = "") {
	const pair = letter + next;
	if (!pairs.has(pair)) pairs.set(pair, em(pair) - em(next));
	return pairs.get(pair);
}

// Lays names end to end around a disc of radius 1. Each turn runs along the underside of the one before
// and may only drift in gently, so the small names flow around the big ones.
function wind(names, scale) {
	const edge = new Float32Array(2048).fill(1); // a power of two, so that & goes round
	const before = edge.slice(); // the edge without the names of this turn
	const slot = TAU / edge.length;
	const under = (i) => i & (edge.length - 1);
	const drift = 1 + 0.3 * slot;
	const laid = [];
	let angle = 0;
	for (const name of names) {
		const size = scale * name.weight;
		const first = Math.round(angle / slot);
		const above = (at) => {
			const i = Math.round(at / slot);
			return (i < first ? before : edge)[under(i)];
		};
		// The average of a letter or two to both sides, or the letters would collide where the line turns.
		const line = (at) => {
			const half = (0.5 * size) / above(at);
			return (above(at - 2 * half) + above(at - half) + above(at) + above(at + half) + above(at + 2 * half)) / 5 - 0.76 * size;
		};
		let from = line(angle);
		// A name is cut into letters where it would stray from the curve by more than a thousandth of the disc.
		const long = (name.wide * size) ** 2 > 0.008 * from;
		if (long) name.letters ??= [...name.text].map((text, i, all) => ({ text, wide: advance(text, all[i + 1]) }));
		for (const { text, wide } of long ? name.letters : [name]) {
			if (from < 0.07) return null;
			const next = angle + (wide * size) / from;
			const to = line(next);
			laid.push({ text, wide, size, angle: (angle + next) / 2, reach: (from + to) / 2, tilt: Math.atan2(from - to, wide * size) });
			angle = next;
			from = to;
		}
		angle += (0.5 * size) / from;
		const last = Math.round(angle / slot);
		if (last - first > 0.9 * edge.length) return null;
		for (let i = first; i < last; i++) {
			before[under(i)] = edge[under(i)];
			edge[under(i)] = Math.min(edge[under(i)] - size, edge[under(i - 1)] * drift);
		}
		for (let i = first; edge[under(i - 1)] > edge[under(i)] * drift; i--) edge[under(i - 1)] = edge[under(i)] * drift;
	}
	return laid;
}

const written = new Map();
document.fonts.ready.then(() => [written, pairs].forEach((known) => known.clear()));

// Looks for the size at which the names just fill the disc, with a break after every try.
function* fit(d) {
	measure.font = HAND;
	const names = d.genres.map(([text], i) => ({ text, wide: em(text), weight: Math.sqrt(d.shares[i]) }));
	let [fits, over, best] = [0.5, 0.8, null]; // every decade ends up between 0.65 and 0.73
	for (let i = 0; i < 8; i++) {
		const scale = (fits + over) / 2;
		const laid = wind(names, scale);
		if (laid) [fits, best] = [scale, laid];
		else over = scale;
		yield;
	}
	written.set(d.name, best);
}

function write(d) {
	if (!written.has(d.name)) for (const _ of fit(d)) continue;
	return written.get(d.name);
}

// The same ahead of time, one try per frame, so that it never holds up a drawing.
export async function prepare(d) {
	if (!written.has(d.name)) for (const _ of fit(d)) await new Promise(requestAnimationFrame);
}

// Every genre of a decade on one line that winds inwards. The bigger the name, the more often it comes up.
// Turning thousands of words is slow, so each is written once, upright, on a plate and stamped from there.
export function names(c, r, s, decades) {
	if (!begin()) return;
	const { gl, stamps } = kit;
	const pieces = write(decades.find((d) => d.name === s.decade));
	const grain = r * c.getTransform().a * 1.4;
	const plate = document.createElement("canvas");
	const p = plate.getContext("2d");
	const spots = new Map();
	let [x, y, row] = [0, 0, 0];
	for (const piece of pieces) {
		const size = 1.15 ** Math.ceil(Math.log(piece.size * grain) / Math.log(1.15)); // few sizes, so letters are reused
		piece.key = `${piece.text} ${size}`;
		if (spots.has(piece.key)) continue;
		const wide = (piece.wide + 0.3) * size;
		if (x + wide > 2048) [x, y, row] = [0, y + row, 0];
		spots.set(piece.key, { text: piece.text, size, x, y, wide });
		x += Math.ceil(wide) + 1;
		row = Math.max(row, Math.ceil(size * 1.15) + 1);
	}
	plate.width = 2048;
	plate.height = y + row;
	let font = 0;
	for (const { text, size, x, y } of spots.values()) {
		if (size !== font) p.font = `600 ${size}px Inter, sans-serif`;
		font = size;
		p.fillText(text, x + 0.15 * size, y + 0.85 * size);
	}
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, plate);

	const unit = (2 * r * c.getTransform().a) / c.canvas.width; // the radius on the card, where the canvas is 2 wide
	const corners = new Float32Array(pieces.length * 24);
	pieces.forEach(({ key, wide, size, angle, reach, tilt }, n) => {
		const spot = spots.get(key);
		const [sin, cos] = [Math.sin(angle + tilt), Math.cos(angle + tilt)];
		[[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]].forEach(([right, high], i) => {
			const a = (right - 0.5) * (wide + 0.3) * size;
			const b = (high * 1.15 - 0.3) * size;
			corners.set(
				[
					unit * (Math.sin(angle) * reach + cos * a + sin * b),
					unit * (Math.cos(angle) * reach - sin * a + cos * b),
					(spot.x + right * spot.wide) / plate.width,
					(spot.y + (1 - high) * 1.15 * spot.size) / plate.height,
				],
				n * 24 + i * 4
			);
		});
	});
	gl.bufferData(gl.ARRAY_BUFFER, corners, gl.DYNAMIC_DRAW);
	const spot = gl.getAttribLocation(stamps, "spot");
	gl.enableVertexAttribArray(spot);
	gl.vertexAttribPointer(spot, 4, gl.FLOAT, false, 0, 0);
	draw(c, "stamps", { ink: [...(s.colour ?? INK).map((v) => v / 255), 1] }, pieces.length * 6);
	gl.disableVertexAttribArray(spot);
}
