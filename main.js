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

const decades = Object.keys(decadeColors);
const features = Object.keys(featureColors);

const INK = "#1b1b1b";
const PAPER = "#f5f4f0";
const QUIET = "#d9d6cd";
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const stacked = matchMedia("(orientation: portrait), (width < 640px)"); // the same query as in styles.css

const clamp = (value) => Math.min(1, Math.max(0, value));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const select = (query) => document.querySelector(query);

// Black or white, whichever reads better on the color
const inkOn = (color) => (d3.lab(color).l > 48 ? INK : "#fff");

const pen = document.createElement("canvas").getContext("2d");
function textWidth(text, font) {
	pen.font = `${font} Inter, sans-serif`;
	return pen.measureText(text).width;
}

// An empty svg that fills the container
function createChart(container) {
	const node = d3.select(container);
	const width = node.node().clientWidth;
	const height = node.node().clientHeight;
	node.selectAll("svg").remove();
	const svg = node.append("svg").attr("width", width).attr("height", height).attr("aria-hidden", "true");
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

// Every chart is drawn from two numbers: the step the reader is at (0, 1, 2, with the
// way in between), and how far the chart has grown (0 to 1).
const scenes = [];

function positionOf({ stage, steps, track, count }) {
	if (track) {
		const box = track.getBoundingClientRect();
		return clamp(-box.top / (box.height - stage.clientHeight)) * (count - 1);
	}
	if (!steps) return 0;
	const line = innerHeight * (stacked.matches ? 0.75 : 0.5);
	const middles = steps.map((step) => {
		const box = step.getBoundingClientRect();
		return box.top + box.height / 2;
	});
	const next = middles.findIndex((middle) => middle > line);
	if (next === 0) return 0;
	if (next < 0) return steps.length - 1;
	return next - 1 + (line - middles[next - 1]) / (middles[next] - middles[next - 1]);
}

function update(force) {
	for (const scene of scenes) {
		const box = scene.stage.getBoundingClientRect();
		if (!force && (box.bottom < 0 || box.top > innerHeight)) continue;
		const step = Math.round(positionOf(scene));
		scene.steps?.forEach((element, i) => element.classList.toggle("is-on", i === step));
		const grow = scene.grow || Number((innerHeight - box.top) / box.height > 0.45);
		if (!force && step === scene.step && grow === scene.grow) continue;
		Object.assign(scene, { step, grow });
		play(scene, force || calm.matches ? 0 : 700);
	}
}

// The scroll only picks the step. The change always plays to its end, so a chart never rests
// on a shape between two steps that is not in the data.
function play(scene, duration) {
	const from = scene.shown ?? [scene.step, 0];
	const between = d3.interpolateArray(from, [scene.step, scene.grow]);
	const show = (t) => {
		scene.shown = [...between(t)];
		scene.draw(...scene.shown);
	};
	const stage = d3.select(scene.stage);
	stage.interrupt("scene");
	if (duration) stage.transition("scene").duration(duration).ease(d3.easeCubicOut).tween("scene", () => show);
	else show(1);
}

// Scrolls the page to the place where a scene shows the given step
function goTo(scene, step) {
	const box = (scene.track ?? scene.steps[step]).getBoundingClientRect();
	const way = scene.track
		? ((box.height - scene.stage.clientHeight) * step) / (scene.count - 1)
		: box.height / 2 - innerHeight * (stacked.matches ? 0.75 : 0.5);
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
	const genres = { stage: select("#genres-scene .stage"), steps: stepsOf("#genres-scene"), create: createGenreChart };
	const century = {
		stage: select("#charts-container .stage"),
		track: select("#charts-container"),
		count: decades.length,
		create: createCenturyCharts,
	};
	const tempo = { stage: select("#audio-tempo-chart-container"), create: createTempoChart };
	const audio = { stage: select("#features-scene .stage"), steps: stepsOf("#features-scene"), create: createAudioLineChart };
	scenes.push(genres, century, tempo, audio);

	select("#tracks-genres-toggle").addEventListener("change", (event) => goTo(genres, event.target.checked ? 1 : 0));

	// Rerender charts when changing screen size
	let size = "";
	const render = () => {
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
}

// Without d3 or its data the page stays a plain article
start().catch((error) => {
	document.documentElement.classList.remove("js");
	throw error;
});

/* ========== Tracks, genres and top genres ========== */
// One bar per decade that splits into its 15 biggest genres.
// Steps: 0 tracks, 1 genres, 2 top genres, 3 to 13 one decade opened, 14 top genres again
function createGenreChart(scene) {
	const BARS = 15;
	const LAST = scene.steps.length - 1;
	const { svg, width, height } = createChart("#genre-bar-chart-container");
	const margin = { top: 28, bottom: 34 };
	const base = height - margin.bottom;
	const plot = base - margin.top;
	const small = width < 520;
	const nameSize = small ? 11 : 13;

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

	// A name stands in its bar until one does not fit. From there on they stand on top.
	for (const { top } of data) {
		const misfit = top.findIndex((d) => textWidth(d.genres, `600 ${nameSize}px`) + 18 > y(d.count));
		top.forEach((d, i) => (d.outside = misfit >= 0 && i >= misfit));
	}

	// Where each decade starts and how wide it is, for every step
	const slots = d3.range(LAST + 1).map((step) => {
		const open = step >= 3 && step < LAST ? step - 3 : -1;
		const wide = width * (small ? 0.68 : 0.54);
		let x = 0;
		return decades.map((_, i) => {
			const w = open < 0 ? width / decades.length : i === open ? wide : (width - wide) / (decades.length - 1);
			x += w;
			return { x: x - w, w };
		});
	});

	const ticks = y.ticks(4).slice(1);
	const grid = svg.append("g").selectAll("g").data(ticks).join("g").attr("transform", (d) => `translate(0,${base - y(d)})`);
	grid.append("line").attr("x2", width).attr("stroke", QUIET);
	const gridLabels = grid
		.append("text")
		.attr("class", "tick")
		.attr("y", -5)
		.text((d) => d.toLocaleString("en"));

	const groups = svg.append("g").selectAll("g").data(data).join("g");
	const bars = groups.selectAll("rect").data((d) => d.top).join("rect");
	const names = groups
		.selectAll("text")
		.data((d) => d.top)
		.join("text")
		.attr("class", "genre-name")
		.attr("dy", "0.35em")
		.style("font-size", `${nameSize}px`)
		.text((d) => d.genres)
		.style("fill", (d) => (d.outside ? INK : inkOn(decadeColors[d.decade])));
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

	const title = select("#genres-scene .chart-title");
	const toggle = select("#tracks-genres-toggle");
	const compact = width / decades.length < 54;
	const format = (value) => (compact && value >= 1000 ? `${(value / 1000).toFixed(value < 9950 ? 1 : 0)}k` : Math.round(value).toLocaleString("en"));
	let geometry = [];
	let view = 0;

	svg.on("pointermove click", (event) => {
		if (view < 1.5) return;
		const [px] = d3.pointer(event, svg.node());
		const i = geometry.findIndex((slot) => px < slot.x + slot.w);
		if (i < 0) return;
		if (event.type === "click") {
			hideTooltip();
			goTo(scene, i + 3);
			return;
		}
		const bar = data[i].top[Math.min(BARS - 1, Math.max(0, Math.floor((px - geometry[i].x) / geometry[i].pitch)))];
		bars.classed("is-over", (d) => d === bar);
		showTooltip(event, `tracks of ${bar.genres}, ${bar.decade}`, bar.count.toLocaleString("en"));
	}).on("pointerleave", () => {
		bars.classed("is-over", false);
		hideTooltip();
	});

	return (position, grow) => {
		view = position;
		const from = Math.floor(position);
		const to = Math.min(LAST, from + 1);
		const t = position - from;
		const split = position < 1.5 ? 0 : 1; // 0: one bar per decade, 1: one per genre
		// Between the two the bars sink to the ground and the others rise from it
		const dip = position > 1 && position < 2 ? Math.abs(3 - 2 * position) : 1;
		const opened = data.map((_, i) => clamp(1 - Math.abs(position - 3 - i)));
		const closing = clamp(Math.min(position - 2, LAST - position)); // how far any decade is open

		geometry = data.map((_, i) => {
			const x = lerp(slots[from][i].x, slots[to][i].x, t);
			const w = lerp(slots[from][i].w, slots[to][i].w, t);
			return { x, w, pitch: (w - Math.min(8, w * 0.1)) / BARS };
		});

		groups.each(function (d, i) {
			const { x, w, pitch } = geometry[i];
			const end = x + pitch * BARS;
			const solid = (position < 1 ? lerp(d.tracks / maxTracks, d.genres / maxGenres, position) : d.genres / maxGenres) * plot;
			const color = position < 1 ? d3.interpolateRgb("#33a8c7", "#43c6ac")(position) : d3.interpolateRgb("#43c6ac", decadeColors[d.decade])(split);
			// The bars rise one decade after the other
			const rise = ease(clamp(grow * 1.8 - (i / decades.length) * 0.8)) * dip;
			// While they still are one bar, whole pixels keep the shared top edge sharp
			const tall = (bar) => (split ? lerp(solid, y(bar.count), split) * rise : Math.round(solid * rise));
			const group = d3.select(this).attr("fill", color).attr("opacity", lerp(1, lerp(0.28, 1, opened[i]), closing));
			group
				.selectAll("rect")
				.attr("x", (_, j) => x + j * pitch)
				.attr("width", (_, j) => lerp(end - x - j * pitch, pitch - Math.min(2, pitch * 0.12), split))
				.attr("height", tall)
				.attr("y", (bar) => base - tall(bar));
			const shown = clamp((pitch - nameSize) / 5) * opened[i];
			group
				.selectAll("text")
				.attr("display", shown ? null : "none")
				.attr("opacity", shown)
				.attr("transform", (bar, j) => `translate(${x + (j + 0.46) * pitch},${bar.outside ? base - y(bar.count) - 7 : base - 9}) rotate(-90)`);
			d3.select(values.nodes()[i])
				.attr("x", (x + end) / 2)
				.attr("y", base - solid * rise - 9)
				.attr("opacity", (1 - split) * rise)
				.text(format(lerp(d.tracks, d.genres, clamp(position))));
			// Where the names would touch, every second one waits
			const room = clamp((w - 35) / 3);
			const other = i % 2 ? 0 : clamp((w * 2 - 40) / 4) * (1 - closing);
			d3.select(labels.nodes()[i])
				.attr("x", (x + end) / 2)
				.attr("opacity", Math.max(room, other, opened[i]))
				.style("font-size", `${lerp(small ? 11 : 12.5, 17, opened[i])}px`)
				.style("font-weight", opened[i] > 0.5 ? 700 : 500);
		});

		grid.attr("opacity", split * dip);
		gridLabels.attr("opacity", 1 - (small ? closing : opened[0])); // the first bars stand where the labels are
		const step = Math.round(position);
		title.textContent = ["Tracks by Decade", "Genres by Decade"][step] ?? "Top Genres by Decade";
		title.style.opacity = position < 2 ? Math.abs(1 - 2 * t) : 1;
		toggle.checked = step === 1;
		toggle.parentElement.classList.toggle("is-off", position > 1.5);
		toggle.disabled = position > 1.5;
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

function createTempoChart() {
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
		const end = point[1] + (up ? -40 : 40);
		const lines = wrap(message, small ? 130 : 200, `600 ${size}px`);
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
		reveal.attr("width", lerp(0, width, grow));
		paths
			.attr("stroke", (d) => d3.interpolateRgb(QUIET, d.color)(Math.max(all, focus(d.feature))))
			.attr("stroke-width", (d) => 3 + 2 * focus(d.feature));
		names.attr("opacity", (d) => Math.max(all, focus(d.feature)) * clamp(grow * 5 - 4)).attr("font-weight", (d) => (focus(d.feature) > 0.5 ? 700 : 500));
		notes.attr("opacity", (d) => (over ? 0 : clamp(focus(d.feature) * 2 - 1) * grow));
		groups.sort((a, b) => focus(a.feature) - focus(b.feature));
	}

	/* ========== Graph interaction ========== */
	// When the pointer moves, find the closest point, update the interactive tip
	const points = series.flatMap(({ feature, color, values }) => values.map((d) => ({ ...d, feature, color })));
	svg.on("pointermove", (event) => {
		if (event.pointerType !== "mouse" || last[1] < 1) return;
		const [px, py] = d3.pointer(event, svg.node());
		const near = d3.least(points, (d) => Math.hypot(x(d.decade) - px, y(d.value) - py));
		over = near.feature;
		draw(...last);
		dot.attr("display", null).attr("transform", `translate(${x(near.decade)},${y(near.value)})`).attr("fill", near.color);
		showTooltip(event, `${near.feature}, ${near.decade}`, near.value.toFixed(3));
	}).on("pointerleave", () => {
		if (!over) return;
		over = null;
		dot.attr("display", "none");
		hideTooltip();
		draw(...last);
	});

	return draw;
}
