// One decade at a time: the network of its artists and a playlist.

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

const INK = "#1b1b1b";
const PAPER = "#f5f4f0";
const section = document.querySelector("#network-section");
const picker = section.querySelector(".picker");
const view = section.querySelector(".network canvas");
const calm = matchMedia("(prefers-reduced-motion: reduce)");

let chosen = "1950s";
let seen = false; // the network only moves once it is on screen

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
	section.querySelector(".network__decade").textContent = name;
	// A fresh frame, because a new address in the old one adds a step to the Back button.
	const old = section.querySelector(".playlist");
	const list = old.cloneNode();
	list.src = `https://open.spotify.com/embed/playlist/${decades[name].playlist}?utm_source=generator`;
	old.replaceWith(list);
	weave();
}

picker.addEventListener("change", (event) => choose(event.target.value));

/* ========== Network ========== */
const c = view.getContext("2d");
const size = d3.scaleSqrt().range([1.5, 11]);
let simulation = null;
let dots = [];
let lines = [];
let named = [];
let over = null;
let zoomed = d3.zoomIdentity;

const [decadeArtists, nodeRows, edgeRows] = await Promise.all([
	d3.json("data/decade_artists.json"),
	d3.csv("data/network_nodes.csv"),
	d3.csv("data/network_edges.csv"),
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
	const nodes = ids.map((id) => ({ ...artists.get(id), near: [] }));
	const links = edgeRows.filter((p) => index.has(p.id_0) && index.has(p.id_1)).map((p) => [index.get(p.id_0), index.get(p.id_1)]);
	for (const [a, b] of links) {
		nodes[a].near.push(b);
		nodes[b].near.push(a);
	}
	return { nodes, links };
}

function weave() {
	const { nodes, links } = graphOf(chosen);
	const own = decades[chosen].ink;
	simulation?.stop();
	over = null;
	dots = nodes.map((node) => ({ ...node, own }));
	lines = links.map(([a, b]) => ({ source: dots[a], target: dots[b] }));
	const alone = dots.filter((dot) => !dot.near.length).length;
	dots = dots.filter((dot) => dot.near.length);
	size.domain([0, d3.max(dots, (dot) => dot.followers)]);
	named = d3.sort(dots, (dot) => -dot.near.length);

	const busiest = named.slice(0, 3).filter((dot) => dot.near.length > 1).map((dot) => `${dot.name} (${dot.near.length})`);
	section.querySelector(".network__lead").textContent =
		`${links.length.toLocaleString("en")} collaborations between ${nodes.length} artists of the ${chosen}. ` +
		`The busiest: ${busiest.join(", ")}. ${alone} of those artists have none here.`;

	d3.select(view).call(zoom.transform, d3.zoomIdentity);
	const tall = view.clientHeight > view.clientWidth;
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
	if (!seen) return;
	if (calm.matches) {
		simulation.tick(160);
		draw();
	} else {
		simulation.restart();
	}
}

// Fits every artist into the frame, then adds the reader's own zoom.
function place() {
	const [w, h] = [view.clientWidth, view.clientHeight];
	const [left, right] = d3.extent(dots, (dot) => dot.x);
	const [top, bottom] = d3.extent(dots, (dot) => dot.y);
	const fit = Math.min((w - 120) / (right - left), (h - 60) / (bottom - top), 3);
	for (const dot of dots) {
		dot.sx = zoomed.applyX(w / 2 + (dot.x - (left + right) / 2) * fit);
		dot.sy = zoomed.applyY(h / 2 + (dot.y - (top + bottom) / 2) * fit);
		dot.r = size(dot.followers) * Math.min(1, fit * 1.1) * Math.sqrt(zoomed.k);
	}
}

function draw() {
	const [w, h] = [view.clientWidth, view.clientHeight];
	const ratio = Math.min(3, devicePixelRatio);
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
	stroke(lines, dots[0].own, over ? 0.05 : lines.length > 1000 ? 0.16 : 0.45, 0.8);
	if (over) stroke(lines.filter((l) => l.source === over || l.target === over), INK, 0.9, 1);

	for (const dot of dots) {
		c.globalAlpha = !over || beside.has(dot) ? 1 : 0.15;
		c.fillStyle = dot === over ? INK : dot.own;
		c.beginPath();
		c.arc(dot.sx, dot.sy, dot.r, 0, TAU);
		c.fill();
	}

	// Names, busiest first. One that would cover another stays out until there is room.
	const taken = [];
	c.font = "600 13px Inter, sans-serif";
	c.textAlign = "center";
	c.globalAlpha = 1;
	c.lineJoin = "round";
	for (const dot of over ? [over, ...named.filter((one) => one !== over && beside.has(one))] : named.slice(0, 18 * zoomed.k ** 2)) {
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

const TAU = Math.PI * 2;

const zoom = d3
	.zoom()
	.scaleExtent([1, 8])
	// The wheel alone and one finger keep scrolling the page.
	.filter((event) => (event.type === "wheel" ? event.ctrlKey || event.metaKey : event.touches ? event.touches.length > 1 : !event.button))
	.on("zoom", (event) => {
		zoomed = event.transform;
		if (dots.length) draw();
	});
d3.select(view).call(zoom);
view.style.touchAction = "pan-y"; // d3 turns page scrolling off here

function point(event) {
	const box = view.getBoundingClientRect();
	const [x, y] = [event.clientX - box.x, event.clientY - box.y];
	const found = d3.least(dots, (dot) => Math.hypot(dot.sx - x, dot.sy - y));
	const next = found && Math.hypot(found.sx - x, found.sy - y) < Math.max(14, found.r + 4) ? found : null;
	if (next === over) return;
	over = next;
	draw();
}
view.addEventListener("pointermove", (event) => event.pointerType === "mouse" && point(event));
view.addEventListener("click", point);
view.addEventListener("pointerleave", (event) => {
	if (event.pointerType !== "mouse" || !over) return;
	over = null;
	draw();
});

const once = (element, rootMargin, act) =>
	new IntersectionObserver(
		([entry], observer) => {
			if (!entry.isIntersecting) return;
			observer.disconnect();
			act();
		},
		{ rootMargin }
	).observe(element);

once(view, "0px 0px -20% 0px", () => {
	seen = true;
	weave();
});
addEventListener("resize", () => {
	if (seen) draw();
});

choose(chosen);
