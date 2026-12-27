// The page is one record. A turn of its groove is as many songs as the 1920s left,
// and every drawing below is made from the files in data/.

import { LENS, PAD, TAU, able, clamp, disc, lerp, names, own, prepare, strips } from "./record.js";

const INK = "#1b1b1b";
const STEP = 0.875; // of a window per step: exactly one press of Page Down

const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const minus = (n) => String(n).replace("-", "\u2212");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

/* ========== Data ========== */
async function load(file) {
	const response = await fetch(`data/${file}`);
	if (!response.ok) throw new Error(`data/${file} answered ${response.status}`);
	if (file.endsWith(".json")) return response.json();
	const [head, ...rows] = (await response.text()).trim().split(/\r?\n/).map((line) =>
		line.includes('"')
			? [...line.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map((m) =>
					m[1].replace(/^"|"$/g, "").replaceAll('""', '"')
				)
			: line.split(",")
	);
	return rows.map((row) => Object.fromEntries(head.map((key, i) => [key, row[i]])));
}

// Without its data or a graphics card the page is the plain article that also works without scripts.
const asArticle = () => document.documentElement.classList.remove("js");

const [songs, sound, tags, words] = await Promise.all(
	["tracks_by_decade.csv", "decade_audio.csv", "genre_counts.csv", "decade_overview.json"].map(load)
).catch((error) => {
	asArticle();
	throw error;
});

// Both files open with a single song from the 1900s.
export const decades = songs.slice(1).map(({ decade, count }) => {
	const audio = sound.find((row) => row.decade === decade);
	const genres = tags.filter((row) => row.decade === decade).map((row) => [row.genres, +row.count]);
	return { name: decade, songs: +count, audio, genres, words: words[decade] };
});

const strength = (d) => 10 ** (d.audio.loudness / 20);
const loudest = Math.max(...decades.map(strength));
const quietest = Math.min(...decades.map(strength));
const acoustic = decades.map((d) => +d.audio.acousticness);

let laid = 0;
let waves = 0;
for (const d of decades) {
	d.turns = d.songs / decades[0].songs;
	d.start = laid;
	d.end = laid += d.turns;
	d.bpm = +d.audio.tempo; // also the waves in one turn
	d.phase = waves % 1;
	waves += d.bpm * d.turns;
	d.height = strength(d) / loudest;
	d.drive = (Math.max(...acoustic) - d.audio.acousticness) / (Math.max(...acoustic) - Math.min(...acoustic));
	d.ink = `rgb(${own(d).map(Math.round)})`;
	d.weight = Math.round(lerp(200, 850, (strength(d) - quietest) / (loudest - quietest)));
	const all = d.genres.reduce((sum, [, count]) => sum + count, 0);
	d.shares = d.genres.map(([, count]) => count / all);
}
const TURNS = laid;
const until = (name) => decades.find((d) => d.name === name).end;

// Who worked with whom, per decade. Loaded apart, because only the last act needs it.
export const graphs = Promise.all(
	["decade_artists.json", "network_nodes.csv", "network_edges.csv"].map(load)
).then(([listed, rows, pairs]) => {
	const artists = new Map();
	for (const { spotify_id: id, name, followers } of rows) {
		// A few artists are in the file twice. The entry with more followers is the real one.
		if (!(artists.get(id)?.followers > +followers)) artists.set(id, { id, name, followers: +followers });
	}
	return Object.fromEntries(
		decades.map((d) => {
			const nodes = [...new Set(listed[d.name])]
				.filter((id) => artists.has(id))
				.map((id) => ({ ...artists.get(id), near: [] }));
			const index = new Map(nodes.map((node, i) => [node.id, i]));
			const links = pairs
				.filter((p) => index.has(p.id_0) && index.has(p.id_1))
				.map((p) => [index.get(p.id_0), index.get(p.id_1)]);
			for (const [a, b] of links) {
				nodes[a].near.push(b);
				nodes[b].near.push(a);
			}
			return [d.name, { nodes, links }];
		})
	);
});

/* ========== Drawing ========== */
// Artists stand around the rim, and a thread joins two who made something together.
function threads(c, r, s) {
	const graph = woven?.[s.decade];
	if (!graph) return;
	const { ring, links, lead } = graph;
	const rim = r - 24;
	const place = new Map(ring.map((node, i) => [node, (TAU * i) / ring.length]));
	const spot = (i) => [Math.sin(place.get(i)) * rim, -Math.cos(place.get(i)) * rim];
	const d = decades.find((one) => one.name === s.decade);
	const thread = (a, b) => {
		const [ax, ay] = spot(a);
		const [bx, by] = spot(b);
		// Neighbours are joined along the rim, the others through the middle.
		const pull = lerp(0.5, 0.22, clamp(Math.hypot(ax - bx, ay - by) / rim));
		c.beginPath();
		c.moveTo(ax, ay);
		c.quadraticCurveTo((ax + bx) * pull, (ay + by) * pull, bx, by);
		c.stroke();
	};
	c.strokeStyle = d.ink;
	c.lineWidth = lerp(1.6, 0.6, clamp(Math.log10(links.length) / 3.6));
	c.globalAlpha = lerp(1, 0.2, clamp(Math.log10(links.length) / 3.6) ** 2);
	for (const [a, b] of links) if (a !== lead && b !== lead) thread(a, b);
	c.strokeStyle = INK;
	c.lineWidth = links.length > 1000 ? 0.9 : 1.4;
	c.globalAlpha = 0.9;
	for (const [a, b] of links) if (a === lead || b === lead) thread(a, b);
	c.globalAlpha = 1;
	c.fillStyle = INK;
	for (const i of ring) {
		c.beginPath();
		c.arc(...spot(i), i === lead ? 5 : Math.min(2.6, (rim * 1.6) / ring.length), 0, TAU);
		c.fill();
	}
	c.font = "600 13px Inter, sans-serif";
	c.textAlign = "left"; // right of the middle, so the needle never stops halfway through a name
	c.textBaseline = "alphabetic";
	c.fillText(s.name, 1, -rim - 11);
}

/* ========== Steps ========== */
const all = decades.map(() => 1);
const plain = { art: "disc", waves: 0, zoom: 1, cut: TURNS };
const lines = { art: "strips", bend: 0, loud: 0, electric: 0, focus: all, value: (d) => `${Math.round(d.bpm)} bpm` };

// In the same order as the .step elements in visualisation.html.
const steps = [
	{ ...plain, waves: 1, turns: TURNS },
	{ ...plain, turns: until("1920s"), figure: "needle" },
	{ ...plain, turns: until("1950s"), figure: "needle" },
	{ ...plain, turns: until("1980s"), figure: "needle" },
	{ ...plain, turns: until("2010s"), figure: "needle" },
	{ ...plain, turns: TURNS, figure: "needle" },
	{ art: "names", decade: "1920s", figure: 85, unit: "genres" },
	{ art: "names", decade: "2010s", figure: 3731, unit: "genres" },
	{ ...lines, figure: 122, unit: "beats a minute" },
	{ ...lines, loud: 1, value: (d) => `${minus(Math.round(d.audio.loudness))} dB`, figure: 9, unit: "decibels louder" },
	{ ...lines, loud: 1, electric: 1, focus: decades.map((d) => (d.name === "1970s" ? 1 : 0.5)), value: (d) => `${Math.round(d.audio.acousticness * 100)}%`, figure: "1970s", unit: "" },
	{ ...plain, waves: 1, turns: TURNS, figure: 448080, unit: "songs" },
	{ ...plain, waves: 1, turns: TURNS, zoom: LENS, figure: 118.5, unit: "waves a turn" },
	{ art: "threads", decade: "1920s", name: "Bach", figure: 8, unit: "threads" },
	{ art: "threads", decade: "1950s", name: "Bach", figure: 226, unit: "threads" },
	{ art: "threads", decade: "2010s", name: "J Balvin", figure: 3991, unit: "threads" },
];

/* ========== Stage ========== */
const story = document.querySelector(".story");
const stage = story.querySelector(".stage");
const view = story.querySelector(".stage__art");
const act = story.querySelector(".act");
const figure = story.querySelector(".figure");
const texts = [...story.querySelectorAll(".step")];

const sheet = document.createElement("canvas"); // the drawing a sweep reveals
const held = document.createElement("canvas"); // the drawing it covers

let radius = 0;
let step = 0;
let state = steps[0];
let half = false; // a sweep was cut short, so the canvas shows two drawings
let run = 0;
let woven = null;

function paint(canvas, s) {
	const c = canvas.getContext("2d");
	const scale = canvas.width / (2 * (radius + PAD));
	c.resetTransform();
	c.clearRect(0, 0, canvas.width, canvas.height);
	c.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2);
	({ disc, names, strips, threads })[s.art](c, radius, s, decades);
}

function show(s, painted) {
	state = s;
	if (!painted) paint(view, s);
	if (steps[step].figure === "needle" && s.art === "disc") {
		const d = decades.find((one) => s.turns <= one.end + 1e-6) ?? decades.at(-1);
		label(d.name, "", d.weight);
	}
}

function label(text, unit, weight = 500) {
	figure.firstElementChild.textContent = text;
	figure.lastElementChild.textContent = unit;
	figure.style.setProperty("--weight", weight);
	figure.classList.toggle("is-long", text.length > 5);
}

function between(a, b, t) {
	const s = { ...b };
	for (const key of ["bend", "loud", "electric", "waves", "cut"]) if (key in b) s[key] = lerp(a[key], b[key], ease(t));
	// A steady pace on a line that gets longer all the time, and for a lens.
	for (const key of ["turns", "zoom"]) if (key in b) s[key] = a[key] * (b[key] / a[key]) ** ease(t);
	if (b.focus) s.focus = b.focus.map((v, i) => lerp(a.focus[i], v, ease(t)));
	if (b.value) s.value = t < 0.5 ? a.value : b.value;
	return s;
}

// Calls draw with 0 to 1 while going() holds. Answers false when it stopped early.
const animate = (ms, draw, going) =>
	new Promise((done) => {
		const from = performance.now();
		requestAnimationFrame(function frame(now) {
			if (!going()) return done(false);
			const t = clamp((now - from) / ms);
			draw(t);
			if (t < 1) requestAnimationFrame(frame);
			else done(true);
		});
	});

// The same for the stage, where every new step takes over from the one before.
const play = (ms, draw) => {
	const id = run;
	return animate(ms, draw, () => id === run);
};

const change = (to, ms) => {
	const from = state;
	return play(ms, (t) => show(between(from, to, t)));
};

// The needle goes round once, way 1 or -1, and what it has passed is the next drawing.
function pass(canvas, old, next, way, t) {
	const c = canvas.getContext("2d");
	const half = canvas.width / 2;
	const wedge = (image, from, to) => {
		c.save();
		c.beginPath();
		c.moveTo(0, 0);
		c.arc(0, 0, 2 * half, (from - 0.25) * TAU, (to - 0.25) * TAU, way < 0);
		c.clip();
		c.drawImage(image, -half, -half);
		c.restore();
	};
	c.setTransform(1, 0, 0, 1, half, half);
	c.clearRect(-half, -half, 2 * half, 2 * half);
	if (t === 1) return c.drawImage(next, -half, -half);
	wedge(next, 0, way * t);
	wedge(old, way * t, way);
	c.strokeStyle = INK;
	c.lineWidth = half / 200;
	c.beginPath();
	c.moveTo(0, 0);
	c.lineTo(0.97 * half * Math.sin(way * t * TAU), -0.97 * half * Math.cos(way * t * TAU));
	c.stroke();
}

function sweep(to, way) {
	held.getContext("2d").clearRect(0, 0, held.width, held.height);
	held.getContext("2d").drawImage(view, 0, 0);
	paint(sheet, to);
	state = to;
	half = true;
	return play(1100, (t) => {
		pass(view, held, sheet, way, ease(t));
		if (t < 1) return;
		half = false;
		show(to, true);
	});
}

function count(from, to) {
	const old = steps[from];
	const now = steps[to];
	if (now.figure === undefined || now.figure === "needle") return;
	const digits = now.figure % 1 ? 1 : 0;
	const print = (v) => (typeof v === "number" ? v.toLocaleString("en", { minimumFractionDigits: digits, maximumFractionDigits: digits }) : v);
	if (old.unit === now.unit && typeof old.figure === "number" && !calm.matches) {
		play(1400, (t) => label(print(t < 1 ? lerp(old.figure, now.figure, ease(t)) : now.figure), now.unit));
	} else {
		label(print(now.figure), now.unit, decades.find((d) => d.name === now.figure)?.weight);
	}
}

async function go(next, jump) {
	const from = step;
	const to = steps[next];
	const id = ++run;
	const fresh = steps[from].unit !== to.unit || steps[from].figure === undefined;
	step = next;

	texts.forEach((text, i) => text.classList.toggle("is-on", i === next));
	stage.classList.toggle("is-cover", next === 0);
	const title = texts.slice(0, next + 1).findLast((text) => text.dataset.act)?.dataset.act ?? "";
	if (act.innerHTML !== title) {
		act.innerHTML = title;
		if (!jump) rise(act);
	}
	count(from, next);
	if (fresh && !jump) rise(figure);

	if (jump || calm.matches) {
		half = false;
		return show(to);
	}
	if (to.art !== state.art || to.decade !== state.decade || half) {
		if (state.art === "strips" && state.bend < 1 && !half) {
			if (!(await change({ ...state, bend: 1 }, 700))) return;
		}
		if (!(await sweep(to.art === "strips" ? { ...to, bend: 1 } : to, next < from ? -1 : 1))) return;
	}
	if (id === run && state !== to) await change(to, 1700);
}

function rise(element) {
	if (!calm.matches) element.animate([{ opacity: 0, translate: "0 0.12em" }, { opacity: 1, translate: "0 0" }], { duration: 450, easing: "ease-out" });
}

/* ========== Scroll and size ========== */
const target = () => {
	const passed = (scrollY - story.offsetTop) / (stage.offsetHeight * STEP);
	return Math.min(steps.length - 1, Math.max(0, Math.round(passed)));
};

function resize(first) {
	const size = view.clientWidth;
	if (!size || (!first && size === 2 * (radius + PAD))) return;
	radius = size / 2 - PAD;
	for (const canvas of [view, sheet, held]) canvas.width = canvas.height = Math.round(size * Math.min(3, devicePixelRatio));
	step = target();
	go(step, true);
	// On the cover the record is cut while you watch.
	if (first && !step && !calm.matches) play(2600, (t) => show({ ...steps[0], cut: TURNS * ease(t) }));
}

story.style.setProperty("--steps", steps.length);
if (able()) {
	resize(true);
	new ResizeObserver(() => resize(false)).observe(view);
	addEventListener("scroll", () => target() !== step && go(target()), { passive: true });
	document.fonts.ready.then(() => {
		if (state.art !== "disc" && !half) show(state);
		setTimeout(async () => {
			for (const s of steps) if (s.art === "names") await prepare(decades.find((d) => d.name === s.decade));
		}, 3000);
	});
} else {
	asArticle();
}

graphs.then((loaded) => {
	woven = {};
	for (const { decade } of steps) {
		if (!decade) continue;
		const { nodes, links } = loaded[decade];
		const lead = nodes.reduce((best, node, i) => (node.near.length > nodes[best].near.length ? i : best), 0);
		woven[decade] = { links, lead, ring: nodes.map((_, i) => (i + lead) % nodes.length) };
	}
	if (state.art === "threads") go(step, true);
});

/* ========== The numbers ========== */
graphs.then((loaded) => {
	const columns = [
		["Decade", (d) => d.name],
		["Songs", (d) => d.songs.toLocaleString("en")],
		["Turns", (d) => d.turns.toFixed(1)],
		["Genres", (d) => d.genres.length.toLocaleString("en")],
		["Biggest genre", (d) => d.genres[0][0]],
		["Beats a minute", (d) => d.bpm.toFixed(1)],
		["Loudness, dB", (d) => minus((+d.audio.loudness).toFixed(1))],
		...["acousticness", "energy", "danceability", "valence", "instrumentalness", "speechiness", "liveness"].map((key) => [
			key[0].toUpperCase() + key.slice(1),
			(d) => (+d.audio[key]).toFixed(2),
		]),
		["Artists", (d) => loaded[d.name].nodes.length],
		["Threads", (d) => loaded[d.name].links.length.toLocaleString("en")],
	];
	const table = document.querySelector(".numbers table");
	const row = (cells, tag) => {
		const tr = document.createElement("tr");
		cells.forEach((cell, i) => {
			const box = document.createElement(i ? tag : "th");
			box.scope = tag === "th" ? "col" : i ? "" : "row";
			if (!box.scope) box.removeAttribute("scope");
			box.textContent = cell;
			tr.append(box);
		});
		return tr;
	};
	table.createTHead().append(row(columns.map(([name]) => name), "th"));
	table.createTBody().append(...decades.map((d) => row(columns.map(([, read]) => read(d)), "td")));
	table.closest("details").hidden = false;
});

/* ========== Shared with network.js ========== */
// The genres of a decade in its own colour. With a way to go, the needle goes round to them.
let spelled = 0;
export function spell(canvas, name, way) {
	const id = ++spelled;
	const size = canvas.clientWidth;
	const [old, next] = [canvas.cloneNode(), canvas.cloneNode()];
	if (canvas.width) old.getContext("2d").drawImage(canvas, 0, 0);
	next.width = next.height = Math.round(size * Math.min(3, devicePixelRatio));
	const c = next.getContext("2d");
	c.setTransform(next.width / size, 0, 0, next.width / size, next.width / 2, next.width / 2);
	names(c, size / 2, { decade: name, colour: own(decades.find((d) => d.name === name)) }, decades);
	if (canvas.width !== next.width) canvas.width = canvas.height = next.width;
	if (!way || calm.matches) pass(canvas, old, next, 1, 1);
	else animate(1100, (t) => pass(canvas, old, next, way, ease(t)), () => id === spelled);
}
