import { createPlayer } from "./songs.js";

// Decade and colors
// Color palette: https://coolors.co/palette/33a8c7-52e3e1-a0e426-fdf148-ffab00-f77976-f050ae-d883ff-9336fd
const decadeColors = {
	"1920s": "#33a8c7",
	"1930s": "#52e3e1",
	"1940s": "#a0e426",
	"1950s": "#2ca02c",
	"1960s": "#ffab00",
	"1970s": "#f77976",
	"1980s": "#f050ae",
	"1990s": "#d883ff",
	"2000s": "#9336fd",
	"2010s": "#6a1b9a",
	"2020s": "#1a237e",
};

// Audio features to display in the charts (radar and line charts)
// Color palette: https://coolors.co/palette/50514f-f25f5c-ffe066-247ba0-70c1b3
// Color palette: https://coolors.co/palette/d88c9a-f2d0a9-f1e3d3-99c1b9-8e7dbe
const featureColors = {
	acousticness: "#70c1b3",
	valence: "#247ba0",
	liveness: "#d4a017", // #ffe066 could hardly be seen on the paper
	instrumentalness: "#f25f5c",
	speechiness: "#50514f",
	energy: "#8e7dbe",
	danceability: "#d88c9a",
};

export const decades = Object.keys(decadeColors);
const features = Object.keys(featureColors);

export const INK = "#1b1b1b";
export const PAPER = "#f5f4f0";
export const QUIET = "#d9d6cd";
export const calm = matchMedia("(prefers-reduced-motion: reduce)");
const stacked = matchMedia("(orientation: portrait), (width < 800px) and (height >= 480px)"); // the same query as in styles.css

export const clamp = (value) => Math.min(1, Math.max(0, value));
export const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const select = (query) => document.querySelector(query);

// Black or white, whichever reads better on the color
const inkOn = (color) => (d3.lab(color).l > 48 ? INK : "#fff");

const pen = document.createElement("canvas").getContext("2d");
function textWidth(text, font) {
	pen.font = `${font} Inter, sans-serif`;
	return pen.measureText(text).width;
}

// On a large screen the text of the page grows. The charts grow with it: this many pixels are one of theirs.
export let unit = 1;

// An empty svg that fills the container
export function createChart(container) {
	const node = d3.select(container);
	const { clientWidth, clientHeight } = node.node();
	const [width, height] = [clientWidth / unit, clientHeight / unit];
	node.selectAll("svg").remove();
	const svg = node.append("svg").attr("width", clientWidth).attr("height", clientHeight).attr("viewBox", [0, 0, width, height]).attr("aria-hidden", "true");
	return { svg, width, height };
}

/* ========== Scroll ========== */
// The same smooth scrolling as on the homepage. Without the library the page scrolls as usual.
const lenis =
	window.Lenis &&
	new Lenis({
		autoRaf: true,
		duration: 1.2,
		easing: (t) => Math.min(1, 1.001 - 2 ** (-10 * t)),
		smoothWheel: !calm.matches,
		touchMultiplier: 1.5,
	});

const thumb = select(".scroll-thumb");
const pageTravel = () => document.documentElement.scrollHeight - innerHeight;
const thumbTravel = () => innerHeight - thumb.offsetHeight;

thumb.addEventListener("pointerdown", (down) => {
	if (!down.isPrimary || down.button !== 0) return;
	thumb.setPointerCapture(down.pointerId);
	const start = scrollY;
	const scale = pageTravel() / thumbTravel();
	thumb.onpointermove = (move) => {
		const top = start + (move.clientY - down.clientY) * scale;
		if (lenis) lenis.scrollTo(top, { immediate: true });
		else scrollTo(0, top);
	};
});

thumb.addEventListener("lostpointercapture", () => {
	thumb.onpointermove = null;
});

// Every chart is drawn from two numbers: the step the reader is at (0, 1, 2, with the
// way in between), and how far the chart has grown (0 to 1).
const scenes = [];

export function addScene(scene) {
	scenes.push(scene);
	scene.draw = scene.create(scene);
	update(true);
}

// A step is being read in the middle of the screen, or of the room below the chart
const readingLine = (stage) => (innerHeight + (stacked.matches ? stage.clientHeight : 0)) / 2;

function positionOf({ stage, steps, track, count }) {
	if (track) {
		const box = track.getBoundingClientRect();
		return clamp(-box.top / (box.height - stage.clientHeight)) * (count - 1);
	}
	if (!steps) return 0;
	const line = readingLine(stage);
	const middles = steps.map((step) => {
		const box = step.getBoundingClientRect();
		return box.top + box.height / 2;
	});
	const next = middles.findIndex((middle) => middle > line);
	if (next === 0) return 0;
	if (next < 0) return steps.length - 1;
	return next - 1 + (line - middles[next - 1]) / (middles[next] - middles[next - 1]);
}

/* ========== Sound ========== */
const player = createPlayer(select(".player"), select(".songs"));

// The decade a text is about, by its heading or by the color it shares with the charts
function decadeOf(step) {
	const own = step?.style.getPropertyValue("--own");
	return step?.dataset.decade ?? decades.find((d) => d === step?.querySelector("h3")?.textContent || decadeColors[d] === own) ?? null;
}

function update(force) {
	if (thumb.offsetHeight) {
		const progress = clamp(scrollY / pageTravel());
		thumb.style.translate = `0 ${progress * thumbTravel()}px`;
		thumb.setAttribute("aria-valuenow", Math.round(progress * 100));
	}

	let heard = null;
	for (const [i, scene] of scenes.entries()) {
		const box = scene.stage.getBoundingClientRect();
		if (!force && (box.bottom < 0 || box.top > innerHeight)) continue;
		const step = Math.round(positionOf(scene));
		if (box.top <= innerHeight / 2 && box.bottom > innerHeight / 2) {
			document.documentElement.style.setProperty("--mood", scene.mood?.(step) ?? scene.steps?.[step].style.getPropertyValue("--own") ?? "");
			document.documentElement.style.setProperty("--turn", `${i * 40 + step * 12}deg`);
			heard = scene.decade ? scene.decade(step) : decadeOf(scene.steps?.[step]);
		}
		scene.steps?.forEach((element, i) => element.classList.toggle("is-on", i === step));
		const grow = scene.grow || Number((innerHeight - box.top) / box.height > 0.45);
		if (!force && step === scene.step && grow === scene.grow) continue;
		Object.assign(scene, { step, grow });
		play(scene, force || calm.matches);
	}
	player.choose(heard);
}

// The scroll only picks the step. The change always plays to its end, so a chart never rests
// on a shape between two steps that is not in the data.
function play(scene, atOnce) {
	const from = scene.shown ?? [scene.step, 0];
	const [duration, curve] = scene.pace?.(from[0]) || [700, d3.easeCubicOut];
	const between = d3.interpolateArray(from, [scene.step, scene.grow]);
	const show = (t) => {
		scene.shown = [...between(t)];
		scene.draw(...scene.shown);
	};
	const stage = d3.select(scene.stage);
	stage.interrupt("scene");
	if (atOnce) show(1);
	else stage.transition("scene").duration(duration).ease(curve).tween("scene", () => show);
}

// Scrolls the page to the place where a scene shows the given step
function goTo(scene, step) {
	const box = (scene.track ?? scene.steps[step]).getBoundingClientRect();
	const way = scene.track
		? ((box.height - scene.stage.clientHeight) * step) / (scene.count - 1)
		: box.height / 2 - readingLine(scene.stage);
	const top = scrollY + box.top + way;
	if (lenis) lenis.scrollTo(top, { immediate: calm.matches });
	else scrollTo({ top, behavior: calm.matches ? "auto" : "smooth" });
}

/* ========== Tooltip ========== */
const tooltip = select(".tooltip");

function showTooltip(event, name, value) {
	const strong = document.createElement("strong");
	strong.textContent = value;
	tooltip.replaceChildren(strong, ` ${name}`);
	const left = Math.min(event.clientX + 14, innerWidth - tooltip.offsetWidth - 8);
	tooltip.style.translate = `${left}px ${Math.max(8, event.clientY - 48)}px`;
	tooltip.classList.add("is-on");
}

const hideTooltip = () => tooltip.classList.remove("is-on");

/* ========== Data ========== */
let genreData = [];
let audioData = [];
let tracksByDecadeData = [];

// Load CSV files, render charts after all are loaded
async function start() {
	const [genreCsvData, audioCsvData, tracksCsvData] = await Promise.all([
		d3.csv("data/genre_counts.csv", d3.autoType),
		d3.csv("data/decade_audio.csv", d3.autoType),
		d3.csv("data/tracks_by_decade.csv", d3.autoType),
		document.fonts.load("600 13px Inter"), // the genre names are measured
	]);
	genreData = genreCsvData;
	audioData = decades.map((decade) => audioCsvData.find((d) => d.decade === decade));
	tracksByDecadeData = tracksCsvData;

	const stepsOf = (id) => [...document.querySelectorAll(`${id} .step`)];
	const beats = [...document.querySelectorAll("#genres-scene :is(.prelude, .beat)")];
	const opening = { stage: select(".wall"), track: select(".opening"), count: 4, create: createOpening };
	const genres = {
		stage: select("#genres-scene .stage"),
		steps: [...beats, ...stepsOf("#genres-scene")],
		beats: beats.length,
		create: createGenreChart,
		// The dots have a longer way to go than the bars
		pace: (from) => Math.min(from, genres.step) < beats.length && [1700, d3.easeLinear],
	};
	const waves = {
		stage: select("#waves-scene .stage"),
		steps: stepsOf("#waves-scene"),
		create: createWaveChart,
		pace: () => [1000, d3.easeCubicInOut],
	};
	const century = {
		stage: select("#charts-container .stage"),
		track: select("#charts-container"),
		count: decades.length,
		create: createCenturyCharts,
		mood: (step) => decadeColors[decades[step]],
		decade: (step) => decades[step],
	};
	const tempo = { stage: select("#audio-tempo-chart-container"), create: createTempoChart, picked: null, decade: () => tempo.picked };
	const audio = { stage: select("#features-scene .stage"), steps: stepsOf("#features-scene"), create: createAudioLineChart };
	scenes.push(opening, genres, waves, century, tempo, audio);

	select("#tracks-genres-toggle").addEventListener("change", (event) => goTo(genres, beats.length + (event.target.checked ? 1 : 0)));

	// Rerender charts when changing screen size
	let size = "";
	const render = () => {
		unit = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
		const now = scenes.map(({ stage }) => `${stage.clientWidth} ${stage.clientHeight}`).join();
		if (now !== size) for (const scene of scenes) scene.draw = scene.create(scene);
		size = now;
		update(true);
	};
	render();
	window.addEventListener("resize", render);

	let waiting = false;
	window.addEventListener(
		"scroll",
		() => {
			hideTooltip();
			if (waiting) return;
			waiting = true;
			requestAnimationFrame(() => {
				waiting = false;
				update();
			});
		},
		{ passive: true }
	);
	return { genreData, tracksByDecadeData };
}

// Without d3 or its data the page stays a plain article
export const ready = start().catch((error) => {
	document.documentElement.classList.remove("js");
	throw error;
});

/* ========== Opening ========== */
// The line being read lights up, and its painting opens over the ones before
function createOpening({ stage }) {
	const lines = [...stage.querySelectorAll(".lyrics span")];
	const paintings = [...stage.querySelectorAll(".painting")];
	return (position) => {
		const now = Math.round(position);
		lines.forEach((line, i) => line.classList.toggle("is-on", i === now));
		paintings.forEach((painting, i) => painting.classList.toggle("is-on", i <= now));
	};
}

/* ========== One dot is 100 songs ========== */
// Steps: -1 the painting, 0 one dot, 1 the first decade, 2 beside the biggest one, 3 all of them as rings, 4 the bars.
// `bar` gives the box of a decade's bar in the stage, so the dots land exactly there.
function createDots(canvas, tracks, bar) {
	const c = canvas.getContext("2d");
	const [W, H] = [canvas.clientWidth / unit, canvas.clientHeight / unit];
	const ratio = Math.min(3, devicePixelRatio) * unit;
	[canvas.width, canvas.height] = [W * ratio, H * ratio];

	const counts = tracks.map((count) => Math.round(count / 100));
	const total = d3.sum(counts);
	const most = d3.maxIndex(counts);
	const [few, many] = [counts[0], counts[most]];
	const [cx, cy, side] = [W / 2, H / 2, Math.min(W, H)];

	// Seeds of a sunflower: every dot has the same room, so the area of a disc shows its songs
	const golden = Math.PI * (3 - Math.sqrt(5));
	const seed = (x, y, i, gap) => {
		const [reach, angle] = [gap * Math.sqrt(i + 0.5), i * golden];
		return [x + reach * Math.cos(angle), y + reach * Math.sin(angle)];
	};
	const pair = Math.min((W - 80) / 2 / (Math.sqrt(few) + Math.sqrt(many)), (H * 0.41) / Math.sqrt(many));
	const gaps = [0, (side * 0.3) / Math.sqrt(few), pair, (side * 0.46) / Math.sqrt(total)];
	const edge = pair * (Math.sqrt(few) + Math.sqrt(many)) + 30;
	const left = [cx - edge + pair * Math.sqrt(few), cy];
	const right = [cx + edge - pair * Math.sqrt(many), cy];

	const tallest = bar(most);
	const across = Math.round(tallest.w / Math.sqrt((tallest.w * tallest.h) / many));
	const row = tallest.h / Math.ceil(many / across);
	const sizes = [side * 0.1, gaps[1] * 0.62, gaps[2] * 0.62, gaps[3] * 0.62, row * 0.44];

	// The painting closes in on its light blue circle until that is the first dot
	const painting = canvas.parentElement.querySelector(".circles img");
	const wide = side * (1375 / 1400);
	const circle = { x: cx + 0.0695 * wide, y: cy + 0.1229 * side, r: 0.0569 * wide };
	const reach = Math.hypot(W, H);
	const px = (value) => `${value * unit}px`;
	const eye = `${px(circle.x)} ${px(circle.y)}`;
	const drawPainting = (t, grow) => {
		const shut = ease(t);
		painting.style.visibility = t < 1 ? "visible" : "hidden";
		painting.style.opacity = clamp((1 - t) * 8);
		painting.style.transformOrigin = eye;
		painting.style.transform = `translate(${px((cx - circle.x) * shut)}, ${px((cy - circle.y) * shut)}) scale(${lerp(1, sizes[0] / circle.r, shut)})`;
		painting.style.clipPath = `circle(${px(reach * (circle.r / reach) ** shut * ease(grow))} at ${eye})`;
	};

	// For every step the place of each dot, if it shows there, and when it sets off to get there
	const steps = sizes.map(() => ({ x: [], y: [], on: [], wait: [] }));
	const owner = [];
	counts.forEach((count, decade) => {
		const box = bar(decade);
		for (let i = 0; i < count; i++) {
			const n = owner.push(decade) - 1;
			const ring = seed(cx, cy, n, gaps[3]);
			const inner = [lerp(cx, ring[0], 0.7), lerp(cy, ring[1], 0.7)];
			const places = [
				[cx, cy, n === 0, 0],
				decade === 0 ? [...seed(cx, cy, i, gaps[1]), true, i / few] : [...(decade === most ? right : inner), false, 0],
				decade === 0 ? [...seed(...left, i, pair), true, 0] : decade === most ? [...seed(...right, i, pair), true, i / many] : [...inner, false, 0],
				[...ring, true, decade === 0 || decade === most ? 0 : n / total],
				[box.x + ((i % across) + 0.5) * (box.w / across), box.y + box.h - (Math.floor(i / across) + 0.5) * row, true, (decade / counts.length + i / many) / 2],
			];
			places.forEach(([x, y, on, wait], k) => {
				steps[k].x.push(x);
				steps[k].y.push(y);
				steps[k].on.push(Number(on));
				steps[k].wait.push(wait);
			});
		}
	});

	const label = (text, x, y, alpha) => {
		c.globalAlpha = alpha;
		c.strokeText(text, x, y);
		c.fillText(text, x, y);
	};

	return (scrolled, grow) => {
		drawPainting(clamp(scrolled + 1), grow);
		const position = Math.max(0, scrolled);
		c.setTransform(ratio, 0, 0, ratio, 0, 0);
		c.clearRect(0, 0, W, H);
		const landed = clamp((position - 3.85) / 0.15); // the bars take over
		if (landed === 1) return;
		const k = Math.min(3, Math.floor(position));
		const [from, to, t] = [steps[k], steps[k + 1], position - k];
		const size = sizes[k] * (sizes[k + 1] / sizes[k]) ** ease(t) * ease(grow);
		c.globalAlpha = 1 - landed;
		for (let n = total - 1; n >= 0; n--) {
			const way = ease(clamp(t * 2 - to.wait[n]));
			const radius = size * lerp(from.on[n], to.on[n], way);
			if (radius < 0.1) continue;
			// A path of its own for each dot. Copies of an image take eight times as long.
			c.fillStyle = decadeColors[decades[owner[n]]];
			c.beginPath();
			c.arc(lerp(from.x[n], to.x[n], way), lerp(from.y[n], to.y[n], way), radius, 0, 2 * Math.PI);
			c.fill();
		}

		c.font = "600 14px Inter, sans-serif";
		c.textAlign = "center";
		c.lineJoin = "round";
		c.lineWidth = 4;
		c.strokeStyle = PAPER;
		c.fillStyle = INK;
		const beside = clamp(1 - 4 * Math.abs(position - 2));
		label(decades[0], left[0], cy + pair * Math.sqrt(few) + 26, beside);
		label(decades[most], right[0], cy + pair * Math.sqrt(many) + 26, beside);
	};
}

/* ========== Tracks, genres and top genres ========== */
// One bar per decade that splits into its 15 biggest genres. An open decade is a list of them.
// After the dots, the steps are: 0 tracks, 1 genres, 2 top genres, 3 to 13 one decade opened, 14 top genres again
function createGenreChart(scene) {
	const BARS = 15;
	const LAST = scene.steps.length - scene.beats - 1;
	const { svg, width, height } = createChart("#genre-bar-chart-container");
	const margin = { top: 28, bottom: 34 };
	const base = height - margin.bottom;
	const plot = base - margin.top;
	const small = width < 520;
	const slot = width / decades.length;
	const solidWidth = slot - Math.min(8, slot * 0.1);
	const thin = solidWidth / BARS;

	const data = decades.map((decade) => {
		const all = genreData.filter((d) => d.decade === decade);
		return {
			decade,
			tracks: tracksByDecadeData.find((d) => d.decade === decade).count,
			genres: new Set(all.map((d) => d.genres)).size,
			top: all.slice(0, BARS),
		};
	});
	const maxTracks = d3.max(data, (d) => d.tracks);
	const maxGenres = d3.max(data, (d) => d.genres);
	const y = d3
		.scaleLinear()
		.domain([0, d3.max(data, (d) => d.top[0].count)])
		.range([0, plot]);

	// The list of an open decade: a name, its bar and the number of songs. The longest name of all decades sets the first column.
	const pitch = (plot - 12) / BARS;
	const nameSize = Math.min(small ? 12 : 14, pitch * 0.7);
	const start = d3.max(data, (d) => d3.max(d.top, (genre) => textWidth(genre.genres, `500 ${nameSize}px`))) + 12;
	const room = width - start - textWidth("7,346", `600 ${nameSize}px`) - 10;

	const ticks = y.ticks(4).slice(1);
	const grid = svg.append("g").selectAll("g").data(ticks).join("g").attr("transform", (d) => `translate(0,${base - y(d)})`);
	grid.append("line").attr("x2", width).attr("stroke", QUIET);
	grid
		.append("text")
		.attr("class", "tick")
		.attr("y", -5)
		.text((d) => d.toLocaleString("en"));

	const field = svg.append("g");
	const groups = field.selectAll("g").data(data).join("g");
	const bars = groups.selectAll("rect").data((d) => d.top).join("rect");
	const leaders = groups.append("text").attr("class", "leader").attr("text-anchor", "start");
	const words = data.map((d) => d.top[0].genres.split(" "));
	leaders.selectAll("tspan").data((_, i) => words[i]).join("tspan").attr("x", 0).attr("dy", (_, j) => (j ? "1.1em" : 0)).text(String);
	const roomy = d3.max(words.flat(), (word) => textWidth(word, "600 13px")) < slot;

	const list = svg.append("g").style("font-size", `${nameSize}px`);
	const rows = list.selectAll("g").data(d3.range(BARS)).join("g").attr("transform", (j) => `translate(${start},${margin.top + (j + 0.5) * pitch})`);
	const lengths = rows.append("rect").attr("y", -pitch * 0.36).attr("height", pitch * 0.72);
	const names = rows.append("text").attr("class", "genre-name").attr("x", -12).attr("dy", "0.35em").attr("text-anchor", "end");
	const counts = rows.append("text").attr("class", "genre-count").attr("dy", "0.35em");
	const values = svg.append("g").selectAll("text").data(data).join("text").attr("class", "value");
	const labels = svg
		.append("g")
		.selectAll("text")
		.data(data)
		.join("text")
		.attr("class", "decade-label")
		.attr("y", base + 22)
		.text((d) => d.decade);
	svg.append("line").attr("x2", width).attr("y1", base).attr("y2", base).attr("stroke", INK);
	const marker = svg.append("rect").attr("y", base - 1).attr("width", slot).attr("height", 4); // the open decade on the line of all decades

	const place = svg.node().getBoundingClientRect();
	const stage = scene.stage.getBoundingClientRect();
	const drawDots = createDots(
		scene.stage.querySelector(".dots"),
		data.map((d) => d.tracks),
		(i) => {
			const h = (data[i].tracks / maxTracks) * plot;
			return { x: (place.x - stage.x) / unit + i * slot, y: (place.y - stage.y) / unit + base - h, w: solidWidth, h };
		}
	);

	const head = select("#genres-scene .chart-head");
	const title = select("#genres-scene .chart-title");
	const toggle = select("#tracks-genres-toggle");
	const compact = slot < 54;
	const format = (value) => (compact && value >= 1000 ? `${(value / 1000).toFixed(value < 9950 ? 1 : 0)}k` : Math.round(value).toLocaleString("en"));
	let view = 0;
	let drawn = "";

	svg.on("pointermove click", (event) => {
		if (view < 1.5) return;
		const [px, py] = d3.pointer(event, svg.node());
		const i = Math.min(decades.length - 1, Math.max(0, Math.floor(px / slot)));
		const open = view > 2.5 && view < LAST - 0.5;
		if (event.type === "click") {
			if (open && py < base) return;
			hideTooltip();
			goTo(scene, scene.beats + i + 3);
			return;
		}
		if (open) return hideTooltip();
		const bar = data[i].top[Math.min(BARS - 1, Math.floor(((px - i * slot) / solidWidth) * BARS))];
		bars.classed("is-over", (d) => d === bar);
		showTooltip(event, `tracks of ${bar.genres}, ${bar.decade}`, bar.count.toLocaleString("en"));
	}).on("pointerleave", () => {
		bars.classed("is-over", false);
		hideTooltip();
	});

	return (scrolled, grow) => {
		drawDots(scrolled - 1, grow);
		const landing = clamp(scrolled - scene.beats + 1); // 1 when the dots have become the bars
		field.attr("opacity", clamp((landing - 0.85) / 0.1));
		svg.attr("opacity", clamp((landing - 0.5) * 3));
		head.classList.toggle("is-off", landing < 1);
		const position = Math.max(0, scrolled - scene.beats);
		view = position;
		toggle.disabled = position > 1.5 || landing < 1;
		if (drawn === `${position} ${grow}`) return; // the bars stand still under the dots
		drawn = `${position} ${grow}`;
		const split = position < 1.5 ? 0 : 1; // 0: one bar per decade, 1: one per genre
		// Between the two the bars sink to the ground and the others rise from it
		const dip = position > 1 && position < 2 ? Math.abs(3 - 2 * position) : 1;
		const opened = data.map((_, i) => clamp(1 - Math.abs(position - 3 - i)));
		const closing = clamp(Math.min(position - 2, LAST - position)); // how far any decade is open

		groups.each(function (d, i) {
			const x = i * slot;
			const end = x + solidWidth;
			const solid = (position < 1 ? lerp(d.tracks / maxTracks, d.genres / maxGenres, position) : d.genres / maxGenres) * plot;
			// The bars rise one decade after the other
			const rise = ease(clamp(grow * 1.8 - (i / decades.length) * 0.8)) * dip;
			// While they still are one bar, whole pixels keep the shared top edge sharp
			const tall = (bar) => (split ? lerp(solid, y(bar.count), split) * rise : Math.round(solid * rise));
			const group = d3.select(this).attr("fill", decadeColors[d.decade]);
			group
				.selectAll("rect")
				.attr("x", (_, j) => x + j * thin)
				.attr("width", (_, j) => lerp(end - x - j * thin, thin - Math.min(2, thin * 0.12), split))
				.attr("height", tall)
				.attr("y", (bar) => base - tall(bar));
			group
				.select(".leader")
				.attr("opacity", roomy ? split * rise : 0)
				.attr("transform", `translate(${x},${base - y(d.top[0].count) * rise - 8 - (words[i].length - 1) * 14})`);
			d3.select(values.nodes()[i])
				.attr("x", (x + end) / 2)
				.attr("y", base - solid * rise - 9)
				.attr("opacity", (1 - split) * rise)
				.text(format(lerp(d.tracks, d.genres, clamp(position))));
			// Where the names would touch, every second one waits
			const other = i % 2 ? 0 : 1 - Math.max(opened[i - 1] ?? 0, opened[i + 1] ?? 0);
			d3.select(labels.nodes()[i])
				.attr("x", (x + end) / 2)
				.attr("opacity", Math.max(slot > 38 ? 1 : other, opened[i]))
				.style("font-size", `${small ? 11 : 12.5}px`)
				.style("font-weight", opened[i] > 0.5 ? 700 : 500);
		});

		// An open decade: the thin bars make room for the list. From one decade to the next only its lengths move.
		const at = clamp((position - 3) / (decades.length - 1)) * (decades.length - 1);
		const [before, after, way] = [Math.floor(at), Math.ceil(at), at % 1];
		const { top } = data[Math.round(at)];
		const listed = clamp(closing * 2 - 1);
		const length = (j) => lerp(...[before, after].map((i) => data[i].top[j].count / data[i].top[0].count), way) * room * listed;
		const color = d3.interpolateRgb(decadeColors[decades[before]], decadeColors[decades[after]])(way);
		const legible = listed * Math.abs(1 - 2 * way);
		field.attr("display", closing < 0.5 ? null : "none").attr("opacity", clamp((landing - 0.85) / 0.1) * (1 - closing * 2));
		lengths.attr("width", length).attr("fill", color);
		names.attr("display", listed ? null : "none").attr("opacity", legible).text((j) => top[j].genres);
		counts.attr("x", (j) => length(j) + 8).attr("opacity", legible).text((j) => top[j].count.toLocaleString("en"));
		marker.attr("x", at * slot - (slot - solidWidth) / 2).attr("fill", color).attr("opacity", listed);

		grid.attr("opacity", split * dip * (1 - closing));
		const step = Math.round(position);
		title.textContent = ["Tracks by Decade", "Genres by Decade"][step] ?? "Top Genres by Decade";
		title.style.opacity = position < 2 ? Math.abs(1 - 2 * (position % 1)) : 1;
		toggle.checked = step === 1;
		toggle.parentElement.classList.toggle("is-off", position > 1.5);
	};
}

/* ========== Genre waves ========== */
// The genres each step is about, the one that gets the label first. In the last step all waves stand on one floor.
const waveSteps = [
	[],
	["tango", "vintage tango", "orquesta tipica"],
	["classic bollywood", "filmi", "ghazal"],
	["jazz", "vocal jazz", "cool jazz"],
	["rock", "classic rock", "album rock", "soft rock"],
	["pop", "dance pop", "pop dance"],
	["tango", "classic bollywood", "adult standards", "rock", "pop"],
];

function createWaveChart() {
	// The look of the pulsar plot on Joy Division's Unknown Pleasures
	const { svg, width, height } = createChart("#waves-chart-container");
	const LAST = waveSteps.length - 1;
	const small = width < 520;
	const [night, light] = ["#000", PAPER];
	const base = height - 30;
	const x = d3.scalePoint().domain(d3.range(decades.length)).range([18, width - 18]);

	// Every genre that was ever among the five biggest of a decade, in the order they peaked
	const lists = decades.map((decade) => genreData.filter((d) => d.decade === decade));
	const leaders = new Set(lists.flatMap((list) => list.filter((d) => d.count >= list[4].count).map((d) => d.genres)));
	const unsorted = [...leaders].map((genre) => {
		const shares = lists.map((list, i) => {
			const count = list.find((d) => d.genres === genre)?.count ?? 0;
			return (count / tracksByDecadeData.find((d) => d.decade === decades[i]).count) * 100;
		});
		const peak = d3.maxIndex(shares);
		return {
			genre,
			shares,
			peak,
			top: shares[peak],
			// The last two decade colors are too dark for the night
			color: { "2010s": "#b57be6", "2020s": "#8c9eff" }[decades[peak]] ?? decadeColors[decades[peak]],
			lit: waveSteps.map((genres) => Number(genres.includes(genre))),
			named: waveSteps.map((genres, step) => Number(step === LAST ? genres.includes(genre) : genres[0] === genre)),
		};
	});
	const rows = d3.sort(unsorted, (row) => row.peak, (row) => -row.top); // the low waves stand in front of the high ones
	const highest = d3.max(rows, (row) => row.top);
	const room = base - 30;
	const gap = (room * 0.42) / (rows.length - 1);
	const tall = (room * 0.58) / highest; // pixels for one percent

	svg.append("g")
		.selectAll("text")
		.data(decades)
		.join("text")
		.attr("class", "decade-label")
		.attr("x", (_, i) => x(i))
		.attr("y", base + 24)
		.attr("text-anchor", "middle")
		.attr("opacity", (_, i) => (x.step() < 44 && i % 2 ? 0 : 1))
		.text((d) => d);

	const groups = svg.append("g").selectAll("g").data(rows).join("g");
	const fills = groups.append("path");
	const lines = groups.append("path").attr("fill", "none").attr("stroke-linejoin", "round");
	const peaks = svg
		.append("g")
		.selectAll("text")
		.data(rows)
		.join("text")
		.attr("class", "wave-peak")
		.style("font-size", small ? "13px" : null)
		.attr("text-anchor", (d) => (d.peak === 0 ? "start" : d.peak === decades.length - 1 ? "end" : "middle"))
		.attr("x", (d) => x(d.peak));

	const line = d3.line().curve(d3.curveMonotoneX);
	const area = d3.area().y1((d) => d[1]).curve(d3.curveMonotoneX);
	let floors = [];
	let scale = tall;
	let shape = "";

	svg.on("pointermove click", (event) => {
		const [px, py] = d3.pointer(event, svg.node());
		const j = Math.min(decades.length - 1, Math.max(0, Math.round((px - x(0)) / x.step())));
		// The frontmost wave under the pointer, or else the nearest line
		const under = rows.findLastIndex((row, i) => py <= floors[i] && py >= floors[i] - row.shares[j] * scale);
		const row = rows[under < 0 ? d3.minIndex(floors, (floor) => Math.abs(floor - py)) : under];
		showTooltip(event, `${row.genre}, ${decades[j]}`, `${row.shares[j].toFixed(1)}%`);
	}).on("pointerleave", hideTooltip);

	return (position, grow) => {
		const from = Math.floor(position);
		const to = Math.min(LAST, from + 1);
		const t = position - from;
		const floor = clamp(position - LAST + 1); // how far the waves have come down to one floor
		const even = clamp(1 - position); // the first step shows all of them alike
		const lit = (row) => lerp(row.lit[from], row.lit[to], t);
		const named = (row) => lerp(row.named[from], row.named[to], t);
		scale = lerp(tall, room / highest, floor);
		floors = rows.map((_, i) => lerp(base - gap * (rows.length - 1 - i), base, floor));
		const wave = (row, i) => row.shares.map((share, j) => [x(j), floors[i] - share * scale * ease(clamp(grow * 2 - j / decades.length))]);

		if (shape !== `${floor} ${grow}`) {
			shape = `${floor} ${grow}`;
			fills.attr("d", (row, i) => area.y0(floors[i])(wave(row, i)));
			lines.attr("d", (row, i) => line(wave(row, i)));
		}
		fills
			.attr("fill", (row) => d3.interpolateRgb(night, row.color)(lerp(lit(row) * 0.3, named(row) * 0.55, named(row))))
			.attr("fill-opacity", (row) => lerp(1, 0.75 * lit(row), floor));
		lines
			.attr("stroke", (row) => d3.interpolateRgb(light, row.color)(lit(row)))
			.attr("stroke-width", (row) => 1.5 + named(row) * 1.5)
			.attr("opacity", (row) => Math.max(even * 0.9, lerp(0.34, 1, lit(row))));
		peaks
			// Two waves of 22 percent stand side by side on the floor, so the first label moves up
			.attr("y", (row, i) => floors[i] - row.top * scale - 12 - (row.genre === "classic bollywood" ? 20 * floor : 0))
			.attr("opacity", (row) => named(row) * grow)
			.text((row) => `${small ? row.genre.split(" ").at(-1) : row.genre} ${Math.round(row.top)}%`);
	};
}

/* ========== Radar and loudness ========== */
// Both charts show the same decade. Scrolling moves it on, pointing at a bar borrows it for a moment.
function createCenturyCharts(scene) {
	const drawRadar = createRadarChart();
	const { svg, draw: drawLoudness } = createLoudnessChart((decade) => goTo(scene, decade));
	let scrolled = 0;
	let shown = 0;
	let grown = 0;
	let over = null;
	let step = 0;

	const draw = () => {
		drawRadar(shown, grown);
		drawLoudness(scrolled, grown, Math.round(shown));
	};
	const glide = (target) =>
		svg
			.transition()
			.duration(calm.matches ? 0 : 500)
			.tween("decade", () => {
				const between = d3.interpolateNumber(shown, target);
				return (t) => {
					shown = between(t);
					draw();
				};
			});

	svg.on("pointermove", (event) => {
		const decade = svg.node().rowAt(event);
		if (event.pointerType !== "mouse" || decade === over) return;
		over = decade;
		glide(decade);
	}).on("pointerleave", () => {
		if (over === null) return;
		over = null;
		glide(scene.step);
	});

	return (position, grow) => {
		if (scene.step !== step) {
			// The reader scrolled on, so the borrowed decade goes back
			step = scene.step;
			over = null;
			svg.interrupt();
		}
		scrolled = position;
		if (over === null) shown = position;
		grown = grow;
		draw();
	};
}

function createRadarChart() {
	// Tutorial: https://yangdanny97.github.io/blog/2019/03/01/D3-Spider-Chart
	const { svg, width, height } = createChart("#audio-radar-chart-container");
	const small = width < 420;
	const radius = Math.min(width / 2 - (small ? 74 : 96), height / 2 - 38);
	const g = svg.append("g").attr("transform", `translate(${width / 2},${height / 2 + 6})`);

	// Convert polar coordinates to SVG coordinates
	// Ref: https://yangdanny97.github.io/blog/2019/03/01/D3-Spider-Chart#plotting-the-axes
	const angles = features.map((_, i) => Math.PI / 2 + (2 * Math.PI * i) / features.length);
	const angleToCoordinate = (angle, value) => [Math.cos(angle) * radius * value, -Math.sin(angle) * radius * value];

	g.selectAll("circle")
		.data([0.25, 0.5, 0.75, 1])
		.join("circle")
		.attr("r", (d) => radius * d)
		.attr("fill", "none")
		.attr("stroke", QUIET);
	g.selectAll("line")
		.data(angles)
		.join("line")
		.attr("x2", (d) => angleToCoordinate(d, 1)[0])
		.attr("y2", (d) => angleToCoordinate(d, 1)[1])
		.attr("stroke", QUIET);

	const line = d3.line().curve(d3.curveLinearClosed);
	const shape = (value, scale) => line(features.map((feature, i) => angleToCoordinate(angles[i], value(feature) * scale)));

	// The decades that have passed stay behind as a thin tint
	const past = g
		.append("g")
		.selectAll("path")
		.data(audioData)
		.join("path")
		.attr("d", (d) => shape((feature) => d[feature], 1))
		.attr("fill", (d) => decadeColors[d.decade]);
	const now = g.append("path").attr("class", "radar-now");

	const labels = g
		.append("g")
		.selectAll("text")
		.data(features)
		.join("text")
		.attr("class", "axislabel")
		.attr("transform", (_, i) => {
			const [x, y] = angleToCoordinate(angles[i], 1);
			return `translate(${x * (1 + 14 / radius)},${y * (1 + 20 / radius) + (i ? 0 : -8)})`;
		})
		.attr("text-anchor", (_, i) => {
			const side = Math.cos(angles[i]);
			return Math.abs(side) < 0.1 ? "middle" : side > 0 ? "start" : "end";
		});
	labels.append("tspan").text((d) => d);
	const numbers = labels.append("tspan").attr("class", "axisvalue").attr("x", 0).attr("dy", "1.2em");

	const title = select(".century-decade");
	const notes = document.querySelectorAll(".century-lines li");

	return (position, grow) => {
		const a = audioData[Math.floor(position)];
		const b = audioData[Math.min(audioData.length - 1, Math.floor(position) + 1)];
		const t = position % 1;
		const value = (feature) => lerp(a[feature], b[feature], t);
		const color = d3.interpolateRgb(decadeColors[a.decade], decadeColors[b.decade])(t);
		now.attr("d", shape(value, grow)).attr("fill", color).attr("stroke", color);
		past.attr("opacity", (_, i) => 0.13 * clamp(position - i));
		numbers.text((d) => (value(d) * grow).toFixed(2));
		title.textContent = decades[Math.round(position)];
		title.style.setProperty("--own", color);
		notes.forEach((note, i) => note.classList.toggle("is-on", i === Math.round(position)));
	};
}

function createLoudnessChart(onPick) {
	const { svg, width, height } = createChart("#audio-loudness-chart-container");
	const left = 58;

	// Decibels are a ratio. As a share of full strength the bars start at silence, so louder is longer.
	const strength = (d) => 10 ** (d.loudness / 20);
	const x = d3
		.scaleLinear()
		.domain([0, d3.max(audioData, strength)])
		.range([0, width - left - 62]);
	const y = d3.scaleBand().domain(d3.range(decades.length)).range([0, height]).paddingInner(0.28);

	// Cut into pieces like the lights of a level meter
	const meter = (g) =>
		g
			.attr("x1", left)
			.attr("y1", (_, i) => y(i) + y.bandwidth() / 2)
			.attr("y2", (_, i) => y(i) + y.bandwidth() / 2)
			.attr("stroke", (d) => decadeColors[d.decade])
			.attr("stroke-width", y.bandwidth())
			.attr("stroke-dasharray", "5 2");
	svg.append("g")
		.attr("opacity", 0.16)
		.selectAll("line")
		.data(audioData)
		.join("line")
		.call(meter)
		.attr("x2", (d) => left + x(strength(d)));
	const lit = svg.append("g").selectAll("line").data(audioData).join("line").call(meter);

	const middle = (text) => text.attr("y", (_, i) => y(i) + y.bandwidth() / 2).attr("dy", "0.35em");
	const labels = svg
		.append("g")
		.selectAll("text")
		.data(audioData)
		.join("text")
		.attr("class", "row-label")
		.call(middle)
		.text((d) => d.decade);
	const values = svg
		.append("g")
		.selectAll("text")
		.data(audioData)
		.join("text")
		.attr("class", "row-value")
		.call(middle)
		.attr("x", (d) => left + x(strength(d)) + 10)
		.text((d) => d.loudness.toFixed(2).replace("-", "\u2212"));

	svg.node().rowAt = (event) => {
		const [, py] = d3.pointer(event, svg.node());
		return Math.min(decades.length - 1, Math.max(0, Math.floor(py / y.step())));
	};
	svg.on("click", (event) => onPick(svg.node().rowAt(event)));

	return {
		svg,
		draw(position, grow, active) {
			const reach = (i) => clamp(position - i + 1) * grow;
			lit.attr("x2", (d, i) => left + x(strength(d)) * reach(i)).attr("display", (_, i) => (reach(i) ? null : "none"));
			values.attr("opacity", (_, i) => lerp(0.35, 1, reach(i)));
			labels.style("font-weight", (_, i) => (i === active ? 700 : 400));
		},
	};
}

/* ========== Tempo ========== */
let beat = 0; // the running animation frame

function createTempoChart(scene) {
	const { svg, width, height } = createChart("#audio-tempo-chart-container");
	const base = height - 34;
	const jump = Math.min(84, height * 0.2);
	const x = d3.scaleBand().domain(decades).range([0, width]).paddingInner(0.1);
	const slowest = d3.min(audioData, (d) => d.tempo);
	const y = d3
		.scaleLinear()
		.domain([0, d3.max(audioData, (d) => d.tempo)])
		.range([0, base - jump - 32]);
	const small = x.bandwidth() < 44;
	const radius = Math.min(11, x.bandwidth() * 0.24);

	const middle = (d) => x(d.decade) + x.bandwidth() / 2;
	const bars = svg
		.append("g")
		.selectAll("rect")
		.data(audioData)
		.join("rect")
		.attr("x", (d) => x(d.decade))
		.attr("width", x.bandwidth())
		.attr("fill", (d) => decadeColors[d.decade]);
	const values = svg
		.append("g")
		.selectAll("text")
		.data(audioData)
		.join("text")
		.attr("class", "value")
		.attr("x", middle)
		.style("fill", (d) => inkOn(decadeColors[d.decade]))
		.text((d) => d.tempo.toFixed(small ? 0 : 1));
	const balls = svg
		.append("g")
		.selectAll("circle")
		.data(audioData)
		.join("circle")
		.attr("r", radius)
		.attr("cx", middle)
		.attr("fill", INK);
	svg.append("g")
		.selectAll("text")
		.data(audioData)
		.join("text")
		.attr("class", "decade-label")
		.attr("x", middle)
		.attr("y", base + 22)
		.attr("opacity", (_, i) => (x.bandwidth() < 34 && i % 2 ? 0 : 1))
		.text((d) => d.decade);
	svg.append("line").attr("x2", width).attr("y1", base).attr("y2", base).attr("stroke", INK);

	const mark = () => bars.attr("opacity", (d) => (scene.picked && scene.picked !== d.decade ? 0.35 : 1));
	mark();
	svg.on("click", (event) => {
		const [px] = d3.pointer(event, svg.node());
		const { decade } = d3.least(audioData, (d) => Math.abs(middle(d) - px));
		scene.picked = scene.picked === decade ? null : decade;
		mark();
		player.choose(scene.picked, true);
	});

	let grown = 0;
	const place = (seconds) => {
		// A ball that lands more often cannot jump as high
		const bounce = audioData.map((d) => {
			const phase = ((seconds * d.tempo) / 60) % 1;
			return {
				height: 4 * phase * (1 - phase) * jump * (slowest / d.tempo) ** 2,
				press: seconds ? 5 * Math.exp(-phase * 9) : 0, // the bar gives way under it
			};
		});
		const top = (d, i) => base - y(d.tempo) * grown + bounce[i].press * grown;
		bars.attr("y", top).attr("height", (d, i) => Math.max(0, base - top(d, i)));
		values.attr("y", (d, i) => top(d, i) + (small ? 18 : 26)).attr("opacity", clamp(grown * 4 - 3));
		balls.attr("cy", (d, i) => top(d, i) - radius - bounce[i].height).attr("opacity", clamp(grown * 4 - 3));
	};

	cancelAnimationFrame(beat);
	beat = 0;
	let began = 0;
	const play = (time) => {
		const box = svg.node().getBoundingClientRect();
		if (grown < 1 || box.bottom < 0 || box.top > innerHeight) {
			beat = 0;
			return;
		}
		began ||= time;
		place((time - began) / 1000);
		beat = requestAnimationFrame(play);
	};

	return (_, grow) => {
		grown = grow;
		if (beat) return;
		place(0);
		if (grow === 1 && !calm.matches) {
			began = 0;
			beat = requestAnimationFrame(play);
		}
	};
}

/* ========== Audio features ========== */
// What happened to each feature, the decade where it shows, and where the note has room
const annotations = {
	danceability: ["2010s", "Danceability increases as we enter a new decade"],
	energy: ["2000s", "Rise of electronic music and music concerts changed the way artists perform", "up"],
	acousticness: ["1970s", "Invention of synthesizers changed the way artists create music", "up", "right"],
	valence: ["2000s", "Despite all the changes, music stays on the happy side"],
	liveness: ["1950s", "Music changed from live recordings to studio production"],
	instrumentalness: ["1950s", "Rise of rock & roll", "up", "right"],
	speechiness: ["2010s", "Hip-hop and rap bring spoken word into mainstream music"],
};

// Breaks a text into lines that fit the width, all about as long
function wrap(text, width, font) {
	const lines = [""];
	for (const word of text.split(" ")) {
		const longer = `${lines.at(-1)} ${word}`.trim();
		if (textWidth(longer, font) > width) lines.push(word);
		else lines[lines.length - 1] = longer;
	}
	const tighter = width * 0.92;
	const same = lines.length > 1 && tighter > textWidth(text, font) / lines.length && wrap(text, tighter, font);
	return same && same.length === lines.length ? same : lines;
}

function createAudioLineChart(scene) {
	// Ref: https://observablehq.com/@d3/multi-line-chart/2
	const { svg, width, height } = createChart("#audio-line-chart-container");
	const small = width < 520;
	const size = small ? 11 : 14;
	const margin = { top: 16, right: small ? 96 : 128, bottom: 34, left: 30 };
	const base = height - margin.bottom;

	// The order of the steps beside the chart
	const order = scene.steps.map((step) => step.querySelector("h3")?.textContent.toLowerCase());

	const x = d3.scalePoint().domain(decades).range([margin.left + 18, width - margin.right]);
	const y = d3.scaleLinear().domain([0, 1]).range([base, margin.top]);
	const line = d3.line().x((d) => x(d.decade)).y((d) => y(d.value)).curve(d3.curveMonotoneX);

	const grid = svg.append("g").selectAll("g").data(y.ticks(5)).join("g").attr("transform", (d) => `translate(0,${y(d)})`);
	grid.append("line").attr("x1", margin.left).attr("x2", x("2020s")).attr("stroke", (d) => (d ? QUIET : INK));
	grid.append("text").attr("class", "tick").attr("dy", "0.35em").text((d) => d.toFixed(1));
	svg.append("g")
		.selectAll("text")
		.data(decades)
		.join("text")
		.attr("class", "decade-label")
		.attr("x", (d) => x(d))
		.attr("y", base + 22)
		.attr("opacity", (_, i) => (x.step() < 44 && i % (x.step() < 24 ? 5 : 2) ? 0 : 1))
		.text((d) => d);

	const reveal = svg.append("clipPath").attr("id", "audio-line-reveal").append("rect").attr("height", height);
	const series = features.map((feature) => ({
		feature,
		color: featureColors[feature],
		values: audioData.map((d) => ({ decade: d.decade, value: d[feature] })),
	}));

	// Names at the end of the lines. Where two lines end together, the names make room.
	const ends = d3.sort(series, (d) => -d.values.at(-1).value);
	ends.forEach((d, i) => {
		const own = y(d.values.at(-1).value);
		d.labelY = i ? Math.max(own, ends[i - 1].labelY + size + 4) : own;
	});

	// Between acousticness and energy, in the color of the one that leads. They cross where the difference is zero.
	const lead = audioData.map((d) => d.acousticness - d.energy);
	const turn = lead.findIndex((d) => d < 0);
	const crossing = x(decades[turn]) - (x.step() * lead[turn]) / (lead[turn] - lead[turn - 1]);
	const [begin, end] = [x(decades[0]), x(decades.at(-1))];
	svg.append("linearGradient")
		.attr("id", "audio-lead")
		.attr("gradientUnits", "userSpaceOnUse")
		.attr("x1", begin)
		.attr("x2", end)
		.selectAll("stop")
		.data(["acousticness", "energy"])
		.join("stop")
		.attr("offset", (crossing - begin) / (end - begin))
		.attr("stop-color", (d) => featureColors[d]);
	const between = svg
		.append("path")
		.datum(audioData)
		.attr("clip-path", "url(#audio-line-reveal)")
		.attr("fill", "url(#audio-lead)")
		.attr(
			"d",
			d3
				.area()
				.x((d) => x(d.decade))
				.y0((d) => y(d.acousticness))
				.y1((d) => y(d.energy))
				.curve(d3.curveMonotoneX)
		);

	const groups = svg.append("g").selectAll("g").data(series).join("g");
	const paths = groups
		.append("path")
		.attr("clip-path", "url(#audio-line-reveal)")
		.attr("fill", "none")
		.attr("stroke-linejoin", "round") // For smoothing the corner of the line
		.attr("stroke-linecap", "round") // For smoothing the end of the line
		.attr("d", (d) => line(d.values));
	const names = groups
		.append("text")
		.attr("class", "line-name")
		.style("font-size", `${size}px`)
		.attr("x", x("2020s") + 12)
		.attr("y", (d) => d.labelY)
		.attr("dy", "0.35em")
		.text((d) => d.feature);

	// The note of a feature hangs on its line: above it in the lower half, else mostly below
	const notes = svg.append("g").selectAll("g").data(series).join("g");
	notes.each(function ({ feature, color, values }) {
		const [decade, message, side, align] = annotations[feature];
		const point = [x(decade), y(values.find((d) => d.decade === decade).value)];
		const up = side === "up" || point[1] > (base + margin.top) / 2;
		const lines = wrap(message, small ? 130 : 200, `600 ${size}px`);
		// On a low screen it moves closer to the line, or it would cover the title
		const end = up ? Math.max(point[1] - 40, size + 8 + (lines.length - 1) * size * 1.35) : point[1] + 40;
		const half = d3.max(lines, (text) => textWidth(text, `600 ${size}px`)) / 2;
		const center = Math.min(width - margin.right - half, Math.max(margin.left + half, point[0] + (align ? half - 8 : 0)));
		const note = d3.select(this);
		note.append("line").attr("x1", point[0]).attr("x2", point[0]).attr("y1", point[1]).attr("y2", end).attr("stroke", color).attr("stroke-width", 1.5);
		note.append("circle").attr("cx", point[0]).attr("cy", point[1]).attr("r", 5).attr("fill", color).attr("stroke", PAPER).attr("stroke-width", 2);
		note.append("text")
			.attr("class", "note")
			.style("font-size", `${size}px`)
			.selectAll("tspan")
			.data(lines)
			.join("tspan")
			.attr("x", center)
			.attr("y", (_, i) => (up ? end - 8 - (lines.length - 1 - i) * size * 1.35 : end + size + 4 + i * size * 1.35))
			.text((d) => d);
		// Where the line starts and where it ends
		for (const { decade, value } of [values[0], values.at(-1)]) {
			note.append("circle").attr("cx", x(decade)).attr("cy", y(value)).attr("r", 5).attr("fill", color).attr("stroke", PAPER).attr("stroke-width", 2);
			note.append("text").attr("class", "note").style("font-size", `${size}px`).attr("x", x(decade)).attr("y", y(value) - 13).text(value.toFixed(2));
		}
	});

	const dot = svg.append("g").attr("display", "none");
	dot.append("circle").attr("r", 5).attr("stroke", PAPER).attr("stroke-width", 2);

	let last = [0, 0];
	let over = null; // the line under the pointer

	function draw(position, grow) {
		last = [position, grow];
		const focus = (feature) => (over ? Number(over === feature) : clamp(1 - Math.abs(position - order.indexOf(feature))));
		const all = over ? 0 : clamp(1 - position); // the first step shows every line
		const trade = over ? 0 : focus("energy"); // energy is read against acousticness
		const seen = (feature) => Math.max(all, focus(feature), feature === "acousticness" ? trade : 0);
		reveal.attr("width", lerp(0, width, grow));
		between.attr("opacity", 0.22 * trade);
		paths
			.attr("stroke", (d) => d3.interpolateRgb(QUIET, d.color)(seen(d.feature)))
			.attr("stroke-width", (d) => 3 + 2 * focus(d.feature));
		names.attr("opacity", (d) => seen(d.feature) * clamp(grow * 5 - 4)).attr("font-weight", (d) => (focus(d.feature) > 0.5 ? 700 : 500));
		notes.attr("opacity", (d) => (over ? 0 : clamp(focus(d.feature) * 2 - 1) * grow));
		groups.sort((a, b) => focus(a.feature) - focus(b.feature));
	}

	/* ========== Graph interaction ========== */
	// When the pointer moves, find the closest point, update the interactive tip
	const points = series.flatMap(({ feature, color, values }) => values.map((d) => ({ ...d, feature, color })));
	const leave = () => {
		if (!over) return;
		over = null;
		dot.attr("display", "none");
		hideTooltip();
	};
	svg.on("pointermove click", (event) => {
		// A finger that moves is scrolling, one that taps is asking
		if ((event.type === "pointermove" && event.pointerType !== "mouse") || last[1] < 1) return;
		const [px, py] = d3.pointer(event, svg.node());
		const near = d3.least(points, (d) => Math.hypot(x(d.decade) - px, y(d.value) - py));
		over = near.feature;
		draw(...last);
		dot.attr("display", null).attr("transform", `translate(${x(near.decade)},${y(near.value)})`).attr("fill", near.color);
		showTooltip(event, `${near.feature}, ${near.decade}`, near.value.toFixed(3));
	}).on("pointerleave", () => {
		leave();
		draw(...last);
	});

	return (position, grow) => {
		if (position !== last[0]) leave(); // the reader scrolled on
		draw(position, grow);
	};
}
