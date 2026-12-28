// The network of artists: first it grows by scroll, then the reader picks a decade and its playlist.
import { addScene, calm, clamp, createChart, INK, lerp, PAPER, QUIET, decades as names, ready, unit } from "./main.js";

// From blue to red as the music turns electric, and heavier as it gets louder
const decades = {
	"1920s": { playlist: "4ZgpGrQr1MXOCMr90bwd3h", ink: "rgb(49, 95, 143)", weight: 200 },
	"1930s": { playlist: "4HHjdM6zQSnEs29HHeYO03", ink: "rgb(58, 94, 140)", weight: 293 },
	"1940s": { playlist: "5xhz85DZgljkhw6hQV05gt", ink: "rgb(47, 95, 143)", weight: 383 },
	"1950s": { playlist: "00OCAGNhdjGijo6wJS7pEV", ink: "rgb(65, 93, 138)", weight: 328 },
	"1960s": { playlist: "4cxMyVhbnYE5A7HwWgMmuf", ink: "rgb(104, 89, 129)", weight: 436 },
	"1970s": { playlist: "47PjKz4Lufp2jcmws0Mlk1", ink: "rgb(141, 86, 120)", weight: 476 },
	"1980s": { playlist: "37i9dQZF1DX4UtSsGT1Sbe", ink: "rgb(164, 83, 114)", weight: 479 },
	"1990s": { playlist: "37i9dQZF1DXbTxeAdrVG2l", ink: "rgb(174, 82, 111)", weight: 554 },
	"2000s": { playlist: "37i9dQZF1DX4o1oenSJRJd", ink: "rgb(187, 81, 108)", weight: 821 },
	"2010s": { playlist: "37i9dQZF1DX5Ejj0EkURtP", ink: "rgb(193, 80, 107)", weight: 850 },
	"2020s": { playlist: "37i9dQZF1DX2M1RktxUUHG", ink: "rgb(196, 80, 106)", weight: 810 },
};

const TAU = Math.PI * 2;
const section = document.querySelector("#network-section");
const picker = section.querySelector(".picker");
const view = section.querySelector(".network canvas");

let chosen = "1950s";

/* ========== Picker and playlist ========== */
for (const [name, { ink, weight }] of Object.entries(decades)) {
	const label = document.createElement("label");
	const input = document.createElement("input");
	Object.assign(input, { type: "radio", name: "decade", value: name, checked: name === chosen });
	label.style.setProperty("--weight", weight);
	label.style.setProperty("--own", ink);
	label.append(input, name);
	picker.append(label);
}

function choose(name) {
	chosen = name;
	// On a phone the decades are one row that slides
	const label = picker.querySelector(":checked").parentElement;
	picker.scrollTo({ left: label.offsetLeft - (picker.clientWidth - label.offsetWidth) / 2, behavior: calm.matches ? "auto" : "smooth" });
	section.querySelector(".network__decade").textContent = name;
	// A fresh frame, because a new address in the old one adds a step to the Back button.
	const old = section.querySelector(".playlist");
	const list = old.cloneNode();
	list.src = `https://open.spotify.com/embed/playlist/${decades[name].playlist}?utm_source=generator&theme=0`;
	old.replaceWith(list);

	const { links, nodes, named } = explorer.show(name);
	d3.select(view).call(zoom.transform, d3.zoomIdentity);
	const busiest = named.slice(0, 3).filter((dot) => dot.near.length > 1).map((dot) => `${dot.name} (${dot.near.length})`);
	section.querySelector(".network__lead").textContent =
		`${links.length.toLocaleString("en")} collaborations between ${nodes.length} artists of the ${name}. ` +
		`The busiest: ${busiest.join(", ")}. ${nodes.length - named.length} of those artists have none here.`;
}

picker.addEventListener("change", (event) => {
	choose(event.target.value);
	document.documentElement.style.setProperty("--mood", decades[chosen].ink);
});

/* ========== Network ========== */
const [decadeArtists, nodeRows, edgeRows, { genreData, tracksByDecadeData }] = await Promise.all([
	d3.json("data/decade_artists.json"),
	d3.csv("data/network_nodes.csv"),
	d3.csv("data/network_edges.csv"),
	ready,
]);

const artists = new Map();
for (const { spotify_id: id, name, followers } of nodeRows) {
	// A few artists are in the file twice. The entry with more followers is the real one.
	if (!(artists.get(id)?.followers > +followers)) artists.set(id, { name, followers: +followers });
}

// The artists of a decade, and who worked with whom
function graphOf(decade) {
	const ids = [...new Set(decadeArtists[decade])].filter((id) => artists.has(id));
	const index = new Map(ids.map((id, i) => [id, i]));
	const nodes = ids.map((id) => ({ id, ...artists.get(id), near: [] }));
	const links = edgeRows.filter((p) => index.has(p.id_0) && index.has(p.id_1)).map((p) => [index.get(p.id_0), index.get(p.id_1)]);
	for (const [a, b] of links) {
		nodes[a].near.push(b);
		nodes[b].near.push(a);
	}
	return { nodes, links };
}

// Draws one decade at a time. In the story the artists who stay keep their place from decade to decade,
// and those without a collaboration wait in rows below the others.
function createNetwork(view, story) {
	const c = view.getContext("2d");
	const size = d3.scaleSqrt().range([1.5, 11]);
	let simulation = null;
	let dots = [];
	let alone = [];
	let lines = [];
	let named = [];
	let own = INK;
	let over = null;
	let zoomed = d3.zoomIdentity;
	let awake = false; // the network only moves once it is on screen
	let frame = {}; // what place() did last
	const room = () => [view.clientWidth / unit, view.clientHeight / unit];

	function show(name) {
		const { nodes, links } = graphOf(name);
		const known = new Map(story ? [...dots, ...alone].map((dot) => [dot.id, dot]) : []);
		simulation?.stop();
		over = null;
		own = decades[name].ink;
		const all = nodes.map((node) => {
			const { sx, sy, r, spot } = known.get(node.id) ?? {};
			if (sx === undefined) return node;
			// Also where the simulation has to put it to show it at the same place
			return { ...node, sx, sy, r, spot, x: (sx - frame.cx) / frame.fit + frame.x, y: (sy - frame.cy) / frame.fit + frame.y };
		});
		lines = links.map(([a, b]) => ({ source: all[a], target: all[b] }));
		dots = all.filter((dot) => dot.near.length);
		// Newcomers start next to someone they worked with
		for (const dot of dots) {
			const friend = dot.x === undefined && dot.near.map((i) => all[i]).find((other) => known.has(other.id));
			if (friend) [dot.x, dot.y] = [friend.x + Math.random() * 20 - 10, friend.y + Math.random() * 20 - 10];
		}
		alone = story ? d3.sort(all.filter((dot) => !dot.near.length), (dot) => dot.spot ?? Infinity) : [];
		alone.forEach((dot, i) => (dot.spot = i));
		named = d3.sort(dots, (dot) => -dot.near.length);
		size.domain([0, d3.max(named, (dot) => dot.followers)]);

		const [w, h] = room();
		const tall = h - (story ? 100 : 0) > w; // the rows below take about 100
		// Pairs and small groups are held closer, so they do not push the big network into a corner.
		const pull = (strong) => (dot) => strong * (dot.near.length < 3 ? 1.6 : 1);
		simulation = d3
			.forceSimulation(dots)
			.force("link", d3.forceLink(lines).distance(34).strength(dots.length > 400 ? 0.12 : 0.5))
			.force("charge", d3.forceManyBody().strength(-60).distanceMax(420))
			.force("x", d3.forceX().strength(pull(tall ? 0.13 : 0.06)))
			.force("y", d3.forceY().strength(pull(tall ? 0.05 : 0.13)))
			.on("tick", draw)
			.stop();
		if (awake) move();
		return { nodes, links, named };
	}

	function move() {
		if (calm.matches) {
			simulation.tick(160);
			draw();
		} else {
			simulation.restart();
		}
	}

	// Fits every artist into the frame, then adds the reader's own zoom.
	function place() {
		const [w, h] = room();
		const pitch = w < 520 ? 9 : 13;
		const across = Math.floor(w / pitch);
		const floor = h - Math.ceil(alone.length / across) * pitch; // the rows of those without a collaboration start here
		const web = alone.length ? floor - 34 : h;
		const [left, right] = d3.extent(dots, (dot) => dot.x);
		const [top, bottom] = d3.extent(dots, (dot) => dot.y);
		frame = { cx: w / 2, cy: web / 2, x: (left + right) / 2, y: (top + bottom) / 2, floor };
		frame.fit = Math.min((w - (story ? 40 : 120)) / (right - left), (web - 60) / (bottom - top), 3);
		const soft = story && !calm.matches ? 0.1 : 1; // how much of the way a dot goes in one frame
		for (const dot of dots) {
			dot.sx = zoomed.applyX(frame.cx + (dot.x - frame.x) * frame.fit);
			dot.sy = zoomed.applyY(frame.cy + (dot.y - frame.y) * frame.fit);
			dot.r = lerp(dot.r ?? 0, size(dot.followers) * Math.min(1, frame.fit * 1.1) * Math.sqrt(zoomed.k), soft);
		}
		alone.forEach((dot, i) => {
			const [x, y] = [((i % across) + 0.5) * pitch, floor + (Math.floor(i / across) + 0.5) * pitch];
			dot.sx = lerp(dot.sx ?? x, x, soft);
			dot.sy = lerp(dot.sy ?? y, y, soft);
			dot.r = lerp(dot.r ?? 0, pitch * 0.27, soft);
		});
	}

	function draw() {
		const [w, h] = room();
		const ratio = Math.min(3, devicePixelRatio) * unit;
		if (view.width !== Math.round(w * ratio)) [view.width, view.height] = [Math.round(w * ratio), Math.round(h * ratio)];
		place();
		c.setTransform(ratio, 0, 0, ratio, 0, 0);
		c.clearRect(0, 0, w, h);
		const beside = over && new Set([over, ...lines.flatMap((l) => (l.source === over ? l.target : l.target === over ? l.source : []))]);

		// One stroke per line: thousands of lines in one path are 50 times slower on a graphics card.
		const stroke = (some, colour, alpha, width) => {
			c.strokeStyle = colour;
			c.globalAlpha = alpha;
			c.lineWidth = width;
			for (const { source, target } of some) {
				c.beginPath();
				c.moveTo(source.sx, source.sy);
				c.lineTo(target.sx, target.sy);
				c.stroke();
			}
		};
		stroke(lines, own, over ? 0.05 : lines.length > 1000 ? 0.16 : 0.45, 0.8);
		if (over) stroke(lines.filter((l) => l.source === over || l.target === over), INK, 0.9, 1);

		for (const dot of [...alone, ...dots]) {
			c.globalAlpha = !over || beside.has(dot) ? 1 : 0.15;
			c.fillStyle = dot === over ? INK : dot.near.length ? own : "#a8a59d";
			c.beginPath();
			c.arc(dot.sx, dot.sy, dot.r, 0, TAU);
			c.fill();
		}

		if (alone.length) {
			c.globalAlpha = 1;
			c.fillStyle = INK;
			c.font = "600 13px Inter, sans-serif";
			c.textAlign = "left";
			c.fillText(`${alone.length} artists without a collaboration`, 2, frame.floor - 10);
		}

		// Names, busiest first. One that would cover another stays out until there is room.
		const taken = [];
		c.font = "600 13px Inter, sans-serif";
		c.textAlign = "center";
		c.globalAlpha = 1;
		c.lineJoin = "round";
		const most = Math.min(18, w / 40) * zoomed.k ** 2;
		for (const dot of over ? [over, ...named.filter((one) => one !== over && beside.has(one))] : named.slice(0, most)) {
			const half = c.measureText(dot.name).width / 2 + 4;
			const y = dot.sy - dot.r - 6;
			if (dot.sx - half < 0 || dot.sx + half > w || y < 14 || y > h) continue;
			if (taken.some((box) => Math.abs(box.x - dot.sx) < box.half + half && Math.abs(box.y - y) < 17)) continue;
			taken.push({ x: dot.sx, y, half });
			c.strokeStyle = PAPER;
			c.lineWidth = 4;
			c.strokeText(dot.name, dot.sx, y);
			c.fillStyle = INK;
			c.fillText(dot.name, dot.sx, y);
		}
	}

	// Out of sight it waits, or two networks would compute at the same time
	new IntersectionObserver(([{ isIntersecting }]) => {
		if (!isIntersecting) simulation?.stop();
		else if (awake && !calm.matches) simulation.restart();
	}).observe(view);

	return {
		show,
		wake() {
			awake = true;
			move();
		},
		redraw() {
			if (awake) draw();
		},
		zoom({ x, y, k }) {
			zoomed = d3.zoomIdentity.translate(x / unit, y / unit).scale(k);
			if (dots.length && awake) draw();
		},
		// Marks the artist at this place, or none
		point(x, y) {
			const found = x !== undefined && d3.least(dots, (dot) => Math.hypot(dot.sx - x, dot.sy - y));
			const next = found && Math.hypot(found.sx - x, found.sy - y) < Math.max(14, found.r + 4) ? found : null;
			if (next === over) return;
			over = next;
			draw();
		},
	};
}

/* ========== The network grows ========== */
const tiesStage = document.querySelector("#ties-scene .stage");
const tiesSteps = [...document.querySelectorAll("#ties-scene .step")];
const tiesDecades = tiesSteps.map((step) => step.querySelector("h3").textContent);
const grown = createNetwork(tiesStage.querySelector("canvas"), true);
let shownTies = null;

addScene({
	stage: tiesStage,
	steps: tiesSteps,
	create(scene) {
		grown.redraw();
		return (_, grow) => {
			const name = tiesDecades[scene.step];
			if (!grow || name === shownTies) return;
			grown.show(name);
			if (!shownTies) grown.wake();
			shownTies = name;
		};
	},
});

/* ========== The ending ========== */
addScene({ stage: document.querySelector("#ending-chart-container"), create: createEnding, pace: () => [1800, d3.easeCubicInOut] });

// The share of the biggest genre against the share of artists with a collaboration
function createEnding() {
	const { svg, width, height } = createChart("#ending-chart-container");
	const small = width < 520;
	const biggest = names.map((name) => {
		const { count } = tracksByDecadeData.find((d) => d.decade === name);
		return (100 * genreData.find((d) => d.decade === name).count) / count;
	});
	const tied = names.map((name) => {
		const { nodes } = graphOf(name);
		return (100 * nodes.filter((node) => node.near.length).length) / nodes.length;
	});
	const side = small ? 64 : 110;
	const base = height - 32;
	const x = d3.scalePoint().domain(names).range([side, width - side]);
	const y = d3.scaleLinear().domain([0, 100]).range([base, 24]);

	svg.append("line").attr("x1", side).attr("x2", width - side).attr("y1", base).attr("y2", base).attr("stroke", QUIET);
	svg.append("g")
		.selectAll("text")
		.data(names)
		.join("text")
		.attr("class", "decade-label")
		.attr("x", (d) => x(d))
		.attr("y", base + 22)
		.attr("opacity", (_, i) => (x.step() < 44 && i % (x.step() < 24 ? 5 : 2) ? 0 : 1))
		.text((d) => d);

	const line = d3.line().x((_, i) => x(names[i])).y((d) => y(d)).curve(d3.curveMonotoneX);
	const reveal = svg.append("clipPath").attr("id", "ending-reveal").append("rect").attr("height", height);
	const ends = [];
	for (const [values, color, name, at] of [
		[biggest, "#3f6f9b", ["Songs in the", "biggest genre"], 7],
		[tied, "#b9607a", ["Artists who share", "a song with another"], 3],
	]) {
		svg.append("path")
			.attr("clip-path", "url(#ending-reveal)")
			.attr("fill", "none")
			.attr("stroke", color)
			.attr("stroke-width", 4)
			.attr("stroke-linecap", "round")
			.attr("d", line(values));
		for (const [i, anchor, shift] of [[0, "end", -14], [names.length - 1, "start", 14]]) {
			const end = svg.append("g").attr("transform", `translate(${x(names[i])},${y(values[i])})`);
			end.append("circle").attr("r", 6).attr("fill", color);
			end.append("text").attr("class", "ending-value").attr("x", shift).attr("dy", "0.34em").attr("text-anchor", anchor).text(`${Math.round(values[i])}%`);
			ends.push([end, i]);
		}
		const words = small ? name : [name.join(" ")];
		const label = svg.append("text").attr("class", "ending-name").attr("text-anchor", "middle");
		label
			.selectAll("tspan")
			.data(words)
			.join("tspan")
			.attr("x", x(names[at]))
			.attr("dy", (_, i) => i * 18)
			.text((d) => d);
		// It stands on the highest point of the line below it
		const reach = Math.ceil(label.node().getBBox().width / 2 / x.step());
		label.attr("y", y(d3.max(values.slice(Math.max(0, at - reach), at + reach + 1))) - 18 * words.length);
	}
	return (_, grow) => {
		reveal.attr("width", width * grow);
		for (const [end, i] of ends) end.attr("opacity", i ? clamp(grow * 8 - 7) : clamp(grow * 4));
	};
}

/* ========== Explorer ========== */
const explorer = createNetwork(view);
const zoom = d3
	.zoom()
	.scaleExtent([1, 8])
	// The wheel alone and one finger keep scrolling the page.
	.filter((event) => (event.type === "wheel" ? event.ctrlKey || event.metaKey : event.touches ? event.touches.length > 1 : !event.button))
	.on("zoom", (event) => explorer.zoom(event.transform));
d3.select(view).call(zoom);
view.style.touchAction = "pan-y"; // d3 turns page scrolling off here

function point(event) {
	const box = view.getBoundingClientRect();
	explorer.point((event.clientX - box.x) / unit, (event.clientY - box.y) / unit);
}
view.addEventListener("pointermove", (event) => event.pointerType === "mouse" && point(event));
view.addEventListener("click", point);
view.addEventListener("pointerleave", (event) => event.pointerType === "mouse" && explorer.point());

const once = (element, rootMargin, act) =>
	new IntersectionObserver(
		([entry], observer) => {
			if (!entry.isIntersecting) return;
			observer.disconnect();
			act();
		},
		{ rootMargin }
	).observe(element);

addScene({ stage: section, mood: () => decades[chosen].ink, create: () => () => {} }); // for the background
once(view, "0px 0px -20% 0px", explorer.wake);
addEventListener("resize", explorer.redraw);

choose(chosen);
