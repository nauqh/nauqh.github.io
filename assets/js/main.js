/*=============== LENIS SMOOTH SCROLL ===============*/
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const lenis = new Lenis({
	duration: 1.2,
	easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
	smoothWheel: !calm,
	touchMultiplier: 1.5,
});

function raf(time) {
	lenis.raf(time);
	requestAnimationFrame(raf);
}
requestAnimationFrame(raf);

/*=============== STATUS DECK ===============*/
const deck = document.querySelector("#deck");
// Each status starts at this Melbourne hour and lasts until the next one. Its drawing has a 64 x 64 frame.
const day = [
	[23, "sleeping", '<path d="M38 9a25 25 0 1 0 17 37A21 21 0 0 1 38 9z"/><path d="M46 13h10L46 25h10"/>'],
	[7, "coffee-ing", '<path d="M46 30h5a8 8 0 0 1 0 16h-6"/><path d="M12 25h34v22a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10z"/><path d="M23 17c-4-4 4-6 0-11M35 17c-4-4 4-6 0-11"/>'],
	[9, "working", '<rect x="12" y="13" width="40" height="30" rx="4"/><path d="M5 43h54l-4 9H9z"/><path d="m24 23-5 5 5 5m16-10 5 5-5 5m-6-12-4 14"/>'],
	[18, "off the clock", '<path d="M20 19h24c9 0 15 9 16 22 1 11-9 14-14 6l-3-5H21l-3 5c-5 8-15 5-14-6 1-13 7-22 16-22z"/><path d="M21 25v10m-5-5h10M42 27h.1M47 33h.1"/>'],
];

if (deck) {
	const until = (i) => {
		const next = day[(i + 1) % day.length][0];
		return `${next % 12 || 12} ${next < 12 ? "am" : "pm"}`;
	};
	deck.style.setProperty("--last", day.length - 1);
	deck.setAttribute("aria-description", day.map(([, doing], i) => `${doing} until ${until(i)}`).join(", "));
	deck.innerHTML = day.map(([, doing, drawing], i) => {
		return `<span class="deck__card" style="--i: ${i}"><small>til ${until(i)}</small><svg viewBox="0 0 64 64" aria-hidden="true">${drawing}</svg><b>${doing}</b></span>`;
	}).join("");
	const toggle = (open) => deck.setAttribute("aria-expanded", open);
	let from, moving;
	deck.addEventListener("click", (e) => {
		// A double click counts as one.
		if (e.detail > 1) return;
		toggle(deck.getAttribute("aria-expanded") !== "true");
		from = lenis.scroll;
		moving = lenis.isScrolling;
	});
	lenis.on("scroll", ({ scroll, isScrolling }) => {
		// The rest of a glide or a jump that began before the click must not close the cards.
		if (moving) {
			from = scroll;
			moving = isScrolling;
		} else if (Math.abs(scroll - from) > 40) toggle(false);
	});
	addEventListener("keydown", (e) => e.key === "Escape" && toggle(false));
	addEventListener("click", (e) => deck.contains(e.target) || toggle(false));
	deck.hidden = false;
}

function showStatus(hour) {
	// Sleeping comes first and runs past midnight.
	const now = hour >= day[0][0] ? 0 : Math.max(0, day.findLastIndex(([from]) => from <= hour));
	deck.querySelectorAll(".deck__card").forEach((card, i) => {
		card.classList.toggle("is-now", i === now);
		const under = (now - i + day.length) % day.length;
		card.style.setProperty("--under", under);
		card.style.setProperty("--lean", `${[0, -14, 14, 0][under]}deg`);
	});
	deck.setAttribute("aria-label", `Quan is ${day[now][1]}`);
}

const clock = document.querySelector("#melbourne-time");
if (clock) {
	const deskTime = document.querySelector(".desk__computer .desk__time");
	const melbourne = new Intl.DateTimeFormat("en-AU", {
		timeZone: "Australia/Melbourne",
		hour: "2-digit",
		minute: "2-digit",
		hourCycle: "h23",
		timeZoneName: "short",
	});
	function updateClock() {
		const now = new Date();
		clock.dateTime = now.toISOString();
		clock.textContent = melbourne.format(now);
		if (deskTime) deskTime.textContent = clock.textContent;
		if (deck) showStatus(parseInt(clock.textContent));
		setTimeout(updateClock, 60000 - Date.now() % 60000);
	}
	updateClock();
}

/*=============== POSTMARK ===============*/
document.querySelectorAll(".about__postmark tspan").forEach((line, i) => {
	const part = i ? { year: "numeric" } : { day: "numeric", month: "short" };
	line.textContent = new Date().toLocaleDateString("en-AU", { timeZone: "Australia/Melbourne", ...part }).toUpperCase();
});

/*=============== HERO COMPUTER ===============*/
const computer = document.querySelector(".desk__computer");
if (computer) {
	computer.addEventListener("click", () => {
		const showClock = computer.dataset.screen === "hello";
		computer.dataset.screen = showClock ? "clock" : "hello";
		computer.setAttribute("aria-label", showClock ? "Show Hello, World!" : "Show Melbourne time");
	});
}

/*=============== MODAL FOCUS ===============*/
// While a modal is open the rest of the page goes inert, so Tab stays inside it.
// Returns the undo, which also hands focus back to whatever opened the modal.
function holdFocus(...keep) {
	const opener = document.activeElement;
	const others = [...document.body.children].filter((el) => !keep.includes(el) && !el.inert);
	others.forEach((el) => (el.inert = true));
	keep[0].querySelector("a[href], button")?.focus({ preventScroll: true });
	return () => {
		others.forEach((el) => (el.inert = false));
		opener?.focus?.({ preventScroll: true });
	};
}

/*=============== NAV OVERLAY ===============*/
const navOverlay = document.getElementById("navOverlay");
const navBackdrop = document.getElementById("navBackdrop");
const navMenuBtn = document.getElementById("navMenuBtn");
const navClose = document.getElementById("navClose");

// clip-path only hides the closed menu visually; inert also takes its links
// out of the tab order and the accessibility tree.
navOverlay.inert = true;

let releaseNav = null;

function openNav() {
	if (releaseNav) return;
	navOverlay.classList.add("active");
	navOverlay.inert = false;
	navMenuBtn.setAttribute("aria-expanded", "true");
	releaseNav = holdFocus(navOverlay, navBackdrop);
	navBackdrop.classList.add("active");
	document.body.style.overflow = "hidden";
	lenis.stop();
}

function closeNav() {
	if (!releaseNav) return;
	releaseNav();
	releaseNav = null;
	navOverlay.classList.remove("active");
	navOverlay.inert = true;
	navMenuBtn.setAttribute("aria-expanded", "false");
	navBackdrop.classList.remove("active");
	document.body.style.overflow = "";
	lenis.start();
}

navMenuBtn.addEventListener("click", openNav);
navClose.addEventListener("click", closeNav);

document.querySelectorAll("[data-close]").forEach((link) => {
	link.addEventListener("click", (e) => {
		closeNav();
		lastScroll = Infinity;
		// The footer is the last thing on the page: go to the end.
		if (link.hash === "#contact" && link.pathname === location.pathname) {
			e.preventDefault();
			lenis.scrollTo(lenis.limit, { immediate: calm });
		}
	});
});

navBackdrop.addEventListener("click", closeNav);

document.addEventListener("keydown", (e) => {
	if (e.key === "Escape") closeNav();
});

/*=============== HIDE/SHOW HEADER ON SCROLL ===============*/
// Infinity makes the next scroll count as upward, so a jump to a section keeps the header.
let lastScroll = Infinity;
const _header = document.getElementById("header");
const _colorSections = Array.from(
	document.querySelectorAll("section[data-header-color]"),
).filter((s) => getComputedStyle(s).position !== "fixed");

function contrastColor(hex) {
	if (!hex) return "#000000";
	const full = (hex.replace("#", "").padEnd(6, "0"));
	const r = parseInt(full.slice(0, 2), 16);
	const g = parseInt(full.slice(2, 4), 16);
	const b = parseInt(full.slice(4, 6), 16);
	// Perceived luminance; light backgrounds get dark text and vice versa.
	return 0.299 * r + 0.587 * g + 0.114 * b > 150 ? "#000000" : "#ffffff";
}

// Natural document top (offset-based) rather than getBoundingClientRect().
// The sticky footer is pinned to fill the viewport (rect.top stays 0 all the
// time), so the rect would always read it as the active section. Summing
// offsetTops ignores that pinning and measures where the section really sits
// in the document, letting the footer count only once you've scrolled to it.
function headerTop(el) {
	let top = 0;
	for (let e = el; e; e = e.offsetParent) top += e.offsetTop;
	return top;
}

function syncHeaderColor() {
	const headerBottom = _header.offsetHeight;
	const scrollY = window.scrollY;
	let activeSection = _colorSections[0] ?? null;
	for (const section of _colorSections) {
		// The sticky footer is pinned to the bottom of the viewport, so both
		// offsetTop and getBoundingClientRect().top read 0 for it at every scroll
		// position (it would always "win"). Measure its natural document top
		// instead: it's the last element, so that's scrollHeight - its height.
		const position = getComputedStyle(section).position;
		const top =
			position === "sticky"
				? document.documentElement.scrollHeight -
						section.offsetHeight -
						scrollY
				: headerTop(section) - scrollY;
		if (top <= headerBottom) {
			activeSection = section;
		}
	}
	if (activeSection) {
		_header.style.backgroundColor = activeSection.dataset.headerColor;
		_header.style.setProperty(
			"--section-color",
			activeSection.dataset.headerAccent ??
				activeSection.dataset.headerColor,
		);
		_header.style.setProperty(
			"--header-fg",
			contrastColor(activeSection.dataset.headerColor),
		);
	}
}

syncHeaderColor();

lenis.on("scroll", ({ scroll, limit }) => {
	// A glide settles on a whole pixel, often a fraction backwards. That is not a turn.
	const moved = Math.abs(scroll - lastScroll) > 4;
	// Loaded or jumped into the page, so no full bar has slid away first.
	if (scroll <= 50) _header.classList.remove("header--slim");
	else if (calm || lastScroll === Infinity) _header.classList.add("header--slim");
	if (scroll <= 50) {
		_header.classList.remove("header--hidden");
	} else if (scroll >= limit - 10) {
		_header.classList.add("header--hidden");
	} else if (moved) {
		_header.classList.toggle("header--hidden", scroll > lastScroll);
	}
	if (moved) lastScroll = scroll;
	syncHeaderColor();
});
// The full bar slides away whole and turns minimal once it is out of sight.
_header.addEventListener("transitionend", (e) => {
	if (e.target === _header && e.propertyName === "transform" && _header.classList.contains("header--hidden") && scrollY > 50) _header.classList.add("header--slim");
});

/*=============== PAPER PLANE ===============*/
const flights = document.querySelectorAll(".flight");
if (flights.length) {
	const word = document.querySelector(".home__name-hand > span");
	const card = document.querySelector(".about__layout");
	const paper = document.querySelector(".stack__art");
	const notes = document.querySelectorAll(".skills .section__title, .skills .side-note");
	const main = document.querySelector(".main");

	const plot = (flight, route) => {
		flight.firstElementChild.setAttribute("d", route);
		flight.lastElementChild.style.offsetPath = `path("${route}")`;
	};

	// The card is measured at rest, not where its landing has it.
	const plotFlights = () => {
		const base = flights[0].getBoundingClientRect();
		const pen = word.getBoundingClientRect();
		const top = card.offsetTop;
		const foot = top + card.offsetHeight;
		const edge = card.offsetLeft + card.offsetWidth;

		// Out of the last letter, once round, and in behind the card.
		const x = pen.right - pen.height * 0.05 - base.x;
		const y = pen.y + pen.height * 0.72 - base.y;
		const h = top - y;
		const w = Math.min(edge - x - 12, h * 1.9);
		const p = (u, v) => `${x + u * w} ${y + v * h}`;
		plot(flights[0], `M${p(0, 0)}C${p(0.3, 0.12)} ${p(0.95, 0.1)} ${p(0.98, -0.3)}C${p(1, -0.62)} ${p(0.58, -0.66)} ${p(0.55, -0.32)}C${p(0.52, 0.05)} ${p(0.85, 0.45)} ${p(0.78, 1)}V${top + 70}`);

		// Out from under it, and round to the top edge of the sheet.
		const art = paper.getBoundingClientRect();
		const unit = Math.min(art.width / 276, art.height / 188);
		const toX = art.x + art.width / 2 + 11.7 * unit - base.x;
		const toY = art.y + art.height / 2 - 86.2 * unit - base.y;
		const drop = toY - foot;
		const fromX = Math.min(edge - card.offsetWidth * 0.1, toX + drop * 1.5);
		const clear = Math.max(...[...notes].map((note) => {
			const range = document.createRange();
			range.selectNodeContents(note);
			return range.getBoundingClientRect().right - base.x;
		})) + 30;
		const bend = Math.max(clear, toX - drop * 1.2);
		const start = `M${fromX} ${foot - 70}V${foot}`;
		plot(flights[1], bend < toX
			? `${start}C${fromX} ${foot + drop * 0.5} ${bend} ${foot + drop * 0.1} ${bend} ${foot + drop * 0.55}C${bend} ${foot + drop * 0.85} ${toX - (toX - bend) * 0.35} ${toY - drop * 0.3} ${toX} ${toY}`
			: `${start}C${fromX} ${foot + drop * 0.55} ${toX + (fromX - toX) * 0.1} ${toY - drop * 0.5} ${toX} ${toY}`);
	};

	const flightObserver = new ResizeObserver(plotFlights);
	flightObserver.observe(main);
	flightObserver.observe(word);
}

/*=============== PROJECTS ===============*/
const track = document.querySelector(".work__track");
const staged = () => getComputedStyle(track.firstElementChild).position === "sticky";
if (track) {
	const work = track.closest("section");
	const cards = [...track.querySelectorAll(".project-card")];
	const paper = work.dataset.headerColor;
	const demo = document.querySelector(".building__shots video");
	const row = track.firstElementChild;
	const step = () => (track.offsetHeight - row.offsetHeight) / (cards.length + 1);
	const position = () => -track.getBoundingClientRect().top / step();
	// The title lands at 2/3 of the first step. Aim halfway between successive changes.
	const show = (i) => lenis.scrollTo(track, { offset: (i + 5 / 6) * step(), immediate: true });
	let selected = 0;

	const selectProject = () => {
		const at = staged() ? position() : -1;
		if (at >= 2 / 3 && !demo.paused) demo.pause();
		const next = Math.max(0, Math.min(cards.length, Math.floor(at - 1 / 3)));
		if (next === selected) return;
		selected = next;
		const current = cards[selected - 1];
		for (const card of cards) card.classList.toggle("is-current", card === current);
		track.style.setProperty("--now", selected);
		work.dataset.headerColor = current?.style.getPropertyValue("--tone") ?? paper;
		row.style.backgroundColor = work.dataset.headerColor;
		syncHeaderColor();
	};
	selectProject();
	lenis.on("scroll", selectProject);
	addEventListener("resize", selectProject);

	// A wheel gesture picks a neighbour, not a fraction of the distance to it.
	let lastWheel = 0;
	let lastTurn = 0;
	let direction = 0;
	track.addEventListener("wheel", (event) => {
		if (!event.deltaY || event.ctrlKey || lenis.isStopped || !staged()) return;
		const at = position();
		if (at < 2 / 3 || at > cards.length + 1) return;
		const sign = Math.sign(event.deltaY);
		const next = selected + sign;
		// Absorb the tail of a trackpad flick, but let a held scroll keep going.
		const trailing = sign === direction && event.timeStamp - lastWheel < 150 && event.timeStamp - lastTurn < 650;
		if (!trailing && (next < 0 || next > cards.length)) return;
		event.preventDefault();
		event.stopPropagation();
		lastWheel = event.timeStamp;
		if (trailing) return;
		lastTurn = lastWheel;
		direction = sign;
		show(next);
	}, { passive: false });

	// Lazy pictures would wait until they slide in from the side, so the whole row loads as the section comes near.
	new IntersectionObserver(([entry], observer) => {
		if (!entry.isIntersecting) return;
		for (const picture of track.querySelectorAll("img")) picture.loading = "eager";
		observer.disconnect();
	}, { rootMargin: "100% 0px" }).observe(track);

	// All cards lie on top of each other, so the browser does not scroll to the one the keyboard reaches.
	track.addEventListener("focusin", ({ target }) => {
		const i = cards.indexOf(target) + 1;
		if (i && staged() && target.matches(":focus-visible")) show(i);
	});
}

// Set up job span and contact button interactions safely
document.addEventListener("DOMContentLoaded", function () {
	const jobSpan = document.getElementById("jobSpan");
	const contactButton = document.getElementById("contactButton");

	if (jobSpan && contactButton) {
		jobSpan.addEventListener("click", function (e) {
			e.preventDefault();
			e.stopPropagation();
			contactButton.classList.add("hover-effect");

			setTimeout(() => {
				contactButton.classList.remove("hover-effect");
			}, 500);
		});
	}

	if (contactButton) {
		contactButton.addEventListener("mouseenter", () => {
			contactButton.classList.add("hover-effect");
		});
		contactButton.addEventListener("mouseleave", () => {
			contactButton.classList.remove("hover-effect");
		});
	}
});

// Set current year in footer
document.addEventListener("DOMContentLoaded", function () {
	const yearEl = document.getElementById("currentYear");
	if (yearEl) {
		yearEl.textContent = new Date().getFullYear();
	}
});

document.addEventListener("DOMContentLoaded", function () {
	/*=============== SCROLL REVEAL ===============*/
	const revealEls = [
		...document.querySelectorAll(".section__title"),
		...document.querySelectorAll(".about__content p"),
		...document.querySelectorAll(".about__address > *"),
		...document.querySelectorAll(".stack__card"),
		document.querySelector(".agents__lead"),
		document.querySelector(".studied__lead"),
		...document.querySelectorAll(".degrees li"),
		...document.querySelectorAll(".agents__step h3"),
		document.querySelector(".about__portrait"),
		document.querySelector(".archive__table"),
		document.querySelector(".error__card"),
	].filter(Boolean);

	revealEls.forEach((el) => el.setAttribute("data-reveal", ""));

	// Titles rise word by word, each from behind its own line. Leads ink in as you would read them.
	const spoken = calm ? [] : document.querySelectorAll(".section__title, .agents__step h3, .about__address p, .agents__lead, .studied__lead");
	for (const title of spoken) {
		title.dataset.reveal = title.matches("p") ? "ink" : "words";
		const texts = [];
		const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
		while (walker.nextNode()) texts.push(walker.currentNode);
		let i = 0;
		for (const text of texts) {
			text.replaceWith(...text.data.split(/(\s+)/).map((part) => {
				if (!part.trim()) return part;
				const word = document.createElement("span");
				word.className = "word";
				word.style.setProperty("--i", i++);
				word.append(document.createElement("span"));
				word.firstChild.textContent = part;
				return word;
			}));
		}
	}
	for (const paper of document.querySelectorAll(".about__portrait, .error__card")) {
		paper.dataset.reveal = "paper";
	}

	[
		".about__content p",
		".about__address a",
		".degrees li",
	].forEach((sel) => {
		document.querySelectorAll(sel).forEach((el, i) => {
			el.style.transitionDelay = `${i * 0.1}s`;
		});
	});

	const revealObserver = new IntersectionObserver(
		(entries) => {
			entries.forEach((entry) => {
				if (entry.isIntersecting) {
					entry.target.classList.add("revealed");
					if (entry.target.classList.contains("section__title")) {
						entry.target.classList.add("is-visible");
					}
					revealObserver.unobserve(entry.target);
				}
			});
		},
		{ threshold: 0.08, rootMargin: "0px 0px -20px 0px" },
	);

	revealEls.forEach((el) => revealObserver.observe(el));

	// Drawings that play once, as their top rises past the lower third.
	const playObserver = new IntersectionObserver(
		(entries) => {
			entries.forEach((entry) => {
				if (!entry.isIntersecting) return;
				entry.target.dataset.play = "on";
				playObserver.unobserve(entry.target);
			});
		},
		{ rootMargin: "0px 0px -35% 0px" },
	);
	document.querySelectorAll(".about__postmark, .github__year, .stack__art, .roles > li").forEach((el) => {
		el.dataset.play = "";
		playObserver.observe(el);
	});

	/*=============== STUDY NOTES ===============*/
	// A project is stuck on while you scroll down, and comes off again on the way back up.
	const studied = document.querySelector(".studied");
	if (studied && !calm && CSS.supports("animation-timeline: view()")) {
		const degrees = studied.querySelector(".degrees");
		const notes = studied.querySelectorAll(".note");
		// The same line is in styles.css.
		const scene = matchMedia("(prefers-reduced-motion: no-preference) and (width >= 992px) and (height >= 36rem)");
		const number = (el, name) => Number(getComputedStyle(el).getPropertyValue(name));
		let room = 0;
		const stick = () => {
			// How much of the timeline has run. 23 and 5 are --hold and --lead in styles.css.
			const run = (innerHeight * 0.23 - studied.getBoundingClientRect().top) / (room + innerHeight * 0.05);
			// Give the paper a tenth of the ruler's travel to settle before the degree ends.
			const month = (run + 0.1) * number(studied, "--tracks");
			notes.forEach((note) => {
				const li = note.parentElement;
				const ready = scene.matches
					? month >= number(li, "--from") - 1 + number(li, "--months")
					: note.getBoundingClientRect().top < innerHeight * 0.85;
				note.dataset.play = ready ? "on" : "";
			});
		};
		new ResizeObserver(() => {
			const text = Math.max(...Array.from(degrees.children, (li) => {
				return li.querySelector(".degrees__dates + p").getBoundingClientRect().bottom - li.getBoundingClientRect().top;
			}));
			// What the notes need beyond the text they cover.
			room = degrees.offsetHeight - text;
			studied.style.setProperty("--text", `${text}px`);
			studied.style.setProperty("--room", `${room}px`);
			stick();
		}).observe(degrees);
		lenis.on("scroll", stick);
	}

	/*=============== SCROLL PROGRESS BAR ===============*/
	const scrollProgress = document.getElementById("scroll-progress");
	if (scrollProgress) {
		lenis.on("scroll", ({ progress }) => {
			scrollProgress.style.width = progress * 100 + "%";
		});
	}

	/*=============== PROJECT DRAWER ===============*/
	const projectDrawer = document.getElementById("project-drawer");
	const drawerClose = document.getElementById("drawerClose");
	const drawerTag = document.getElementById("drawerTag");
	const drawerTitle = document.getElementById("drawerTitle");
	const drawerYear = document.getElementById("drawerYear");
	const drawerImg = document.getElementById("drawerImg");
	const drawerThumbs = document.getElementById("drawerThumbs");
	if (!projectDrawer) return;
	projectDrawer.inert = true;
	let releaseDrawer = null;
	// Autoplay: one full progress ring per image, then advance to the next.
	const AUTOPLAY_MS = 4000; // keep in sync with .drawer-ring-fill duration
	let galleryTimer = null;

	function stopGalleryAuto() {
		if (galleryTimer) {
			clearTimeout(galleryTimer);
			galleryTimer = null;
		}
	}

	function restartRing(btn) {
		btn.style.animation = "none";
		void btn.offsetWidth;
		btn.style.animation = "";
	}
	const drawerQuestion = document.getElementById("drawerQuestion");
	const drawerUrl = document.getElementById("drawerUrl");
	const drawerDesc = document.getElementById("drawerDesc");
	const drawerLink = document.getElementById("drawerLink");
	const drawerGithub = document.getElementById("drawerGithub");

	// The card on screen grows into the sheet and shrinks back into its place.
	// Without motion, support or a card in view, the sheet just appears.
	let openCard = null;
	let turning = null;
	function morph(card, update, closing) {
		const root = document.documentElement;
		const box = card.querySelector(".project-card__window").getBoundingClientRect();
		const inView = box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
		if (calm || !document.startViewTransition || !inView) return update();
		document.querySelector(".project-card.is-open")?.classList.remove("is-open");
		root.classList.add("is-turning");
		card.classList.toggle("is-open", !closing);
		const turn = document.startViewTransition(() => {
			update();
			card.classList.toggle("is-open", closing);
			// The panel passes over the header, which would jump back on top at the end.
			_header.classList.add("header--hidden");
		});
		turning = turn;
		// Rejects when a newer turn cuts this one short, which is fine.
		turn.ready.catch(() => {});
		turn.finished.finally(() => {
			if (turning !== turn) return;
			card.classList.remove("is-open");
			root.classList.remove("is-turning");
		});
	}

	function openDrawer(card) {
		if (openCard) return;
		openCard = card;
		const opener = document.activeElement;
		morph(card, () => {
			// The second press of a double click can take the focus first.
			opener.focus({ preventScroll: true });
			showDrawer(card);
		}, false);
	}

	function closeDrawer() {
		if (openCard) morph(openCard, hideDrawer, true);
		openCard = null;
	}

	function showDrawer(card) {
		drawerTag.textContent =
			card.querySelector(".project-card__tag")?.textContent || "";
		drawerTitle.textContent =
			card.querySelector(".project-card__title")?.textContent || "";
		drawerYear.textContent =
			card.querySelector(".project-card__year")?.textContent || "";
		drawerQuestion.textContent = card.querySelector(".project-card__question").textContent;
		drawerUrl.textContent = card.dataset.url;
	const cover = card.querySelector(".project-card__shot");
	const shot = cover.getAttribute("src");
	// A card can carry data-images="a.png,b.png" for more shots with thumbnails.
	drawerImg.src = shot;
	drawerImg.alt = cover.alt;
	const images = card.dataset.images ? [shot, ...card.dataset.images.split(",")] : [];
	if (images.length > 0) {
		drawerImg.onerror = () => {
			// Gallery files may not exist yet - fall back to the card shot.
			if (drawerImg.getAttribute("src") !== shot) drawerImg.src = shot;
			drawerThumbs.hidden = true;
		};
		drawerThumbs.hidden = false;
		const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
		drawerThumbs.classList.remove("is-paused");
		drawerThumbs.innerHTML =
			(reduceMotion || images.length < 2
				? ""
				: '<button type="button" class="project-drawer__pause" aria-pressed="false">pause</button>') +
			images
				.map(
					(src, i) =>
						`<button type="button" class="project-drawer__thumb${i === 0 ? " active" : ""}" data-src="${src}" aria-label="view image ${i + 1}"><img src="${src}" alt="" loading="lazy"></button>`,
				)
				.join("");
		const thumbs = drawerThumbs.querySelectorAll(".project-drawer__thumb");
		const pauseBtn = drawerThumbs.querySelector(".project-drawer__pause");
		const paused = () => drawerThumbs.classList.contains("is-paused");

		const activate = (btn) => {
			// restart the subtle fade-in on every switch
			drawerImg.classList.remove("is-switching");
			void drawerImg.offsetWidth;
			drawerImg.src = btn.dataset.src;
			drawerImg.classList.add("is-switching");
			thumbs.forEach((b) => b.classList.toggle("active", b === btn));
			restartRing(btn);
		};

		function startAuto() {
			stopGalleryAuto();
			if (reduceMotion || thumbs.length < 2 || paused()) return;
			galleryTimer = setTimeout(() => {
				const cur = Array.from(thumbs).findIndex((b) =>
					b.classList.contains("active"),
				);
				activate(thumbs[(cur + 1) % thumbs.length]);
				startAuto();
			}, AUTOPLAY_MS);
		}

		pauseBtn?.addEventListener("click", () => {
			const pause = !paused();
			drawerThumbs.classList.toggle("is-paused", pause);
			pauseBtn.setAttribute("aria-pressed", String(pause));
			pauseBtn.textContent = pause ? "play" : "pause";
			if (pause) stopGalleryAuto();
			else {
				activate(drawerThumbs.querySelector(".project-drawer__thumb.active") || thumbs[0]);
				startAuto();
			}
		});

		thumbs.forEach((btn) => {
			const thumbImg = btn.querySelector("img");
			if (thumbImg) {
				thumbImg.onerror = () => btn.remove();
			}
			btn.addEventListener("click", () => {
				activate(btn);
				startAuto();
			});
		});
		startAuto();
	} else {
		drawerImg.onerror = null;
		drawerThumbs.hidden = true;
		drawerThumbs.innerHTML = "";
		stopGalleryAuto();
	}
		drawerDesc.textContent = card.querySelector(".project-card__desc").textContent;
		for (const fact of projectDrawer.querySelectorAll("[data-fact]")) {
			fact.textContent = card.dataset[fact.dataset.fact] || "";
			fact.parentElement.hidden = !fact.textContent;
		}
		drawerLink.href = card.href;
		drawerLink.textContent = card.dataset.link;
		drawerGithub.href = card.dataset.github || "";
		drawerGithub.hidden = !card.dataset.github;
		projectDrawer.classList.add("active");
		projectDrawer.setAttribute("aria-hidden", "false");
		projectDrawer.inert = false;
		releaseDrawer = holdFocus(projectDrawer);
		document.querySelector(".cursor-tag")?.classList.remove("is-on");
		lenis.stop();
		document.body.style.overflow = "hidden";
	}

	function hideDrawer() {
		releaseDrawer?.();
		releaseDrawer = null;
		projectDrawer.classList.remove("active");
		projectDrawer.setAttribute("aria-hidden", "true");
		projectDrawer.inert = true;
		lenis.start();
		document.body.style.overflow = "";
		stopGalleryAuto();
	}

	const projects = document.querySelectorAll(".project-card");
	const stack = document.querySelector(".stack");
	if (stack) setupStack(stack, projects, openDrawer);

	projects.forEach((card) => {
		card.addEventListener("click", (e) => {
			e.preventDefault();
			openDrawer(card);
		});
	});

	drawerClose.addEventListener("click", closeDrawer);
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape") closeDrawer();
	});
});

/*=============== TECH STACK ===============*/
function setupStack(stack, projects, openDrawer) {
	const template = document.getElementById("stack-projects");
	const building = document.getElementById("building");
	const buildingTools = [...building.querySelectorAll(".building__tech span")];

	for (const card of stack.querySelectorAll(".stack__card")) {
		const panel = template.content.firstElementChild.cloneNode(true);
		const back = panel.querySelector("button");

		card.onkeydown = (event) => {
			if (event.key === "Escape" && panel.isConnected) back.click();
		};

		for (const item of card.querySelectorAll("li")) {
			const tool = item.textContent.trim();
			const matches = [...projects].filter((project) =>
				project.dataset.tech?.split(", ").includes(tool),
			);
			const inProgress = buildingTools.some((el) => el.textContent === tool.toLowerCase());
			if (!matches.length && !inProgress) continue;

			const trigger = document.createElement("button");
			trigger.type = "button";
			trigger.setAttribute("aria-expanded", "false");
			trigger.append(...item.childNodes);
			item.append(trigger);
			trigger.onclick = () => {
				const heading = panel.querySelector("h4");
				heading.textContent = `${tool} projects`;
				panel.replaceChildren(back, heading);
				for (const project of matches) {
					const link = document.createElement("button");
					link.type = "button";
					link.textContent = project.querySelector(".project-card__title").textContent;
					link.onclick = () => openDrawer(project);
					panel.append(link);
				}
				if (inProgress) {
					const link = document.createElement("a");
					link.href = "#building";
					link.textContent = building.querySelector(".building__name").textContent;
					panel.append(link);
				}
				back.onclick = () => {
					panel.remove();
					trigger.setAttribute("aria-expanded", "false");
					trigger.focus({ preventScroll: true });
				};
				trigger.setAttribute("aria-expanded", "true");
				card.append(panel);
				heading.nextElementSibling.focus({ preventScroll: true });
			};
		}
	}
}

/*=============== HELD SECTIONS ===============*/
const held = matchMedia("(prefers-reduced-motion: no-preference) and (min-height: 34rem)");

// Which step the scroll has reached in a section that holds still: 0 until it is nearly there, then 1 to count.
// Each step lasts for 0.45 stage heights of scrolling.
const heldStep = (section, count) => {
	// In stage heights: the section shows from 0 and holds still from 1.
	const shown = 1 - section.getBoundingClientRect().top / section.firstElementChild.offsetHeight;
	return shown < 0.4 ? 0 : Math.min(count, Math.max(1, Math.floor((shown - 0.8) / 0.45 + 1)));
};

/*=============== AGENT SCENE ===============*/
// Three threads draw every step: a tangle, a loop each, handwriting, then one line they join in turn, with a larger loop after each join.
// The scroll only picks the step. The change then plays to its end, so the scene never rests halfway.
const team = document.getElementById("agents");
if (team) {
	// The scene only holds still in a window tall enough for it. Otherwise it is one finished drawing.
	const phone = matchMedia("(width < 768px)");
	const TURN = Math.PI * 2;
	const STITCHES = 640;
	const BLEED = [12, 24];
	const stage = team.querySelector(".agents__stage");
	const steps = [...team.querySelectorAll(".agents__step")];
	const art = team.querySelector(".agents__art");
	const canvas = art.querySelector("canvas");
	const ink = canvas.getContext("2d");
	const links = [...art.querySelectorAll("a")];
	// Everything written on a thread, in the order of the steps.
	const written = [...team.querySelectorAll(".agents__lead > span, .agents__art b"), ...links];

	const ramp = (from, to, x) => {
		const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
		return t * t * (3 - 2 * t);
	};
	// A plain loop, because the ending draws its threads anew in every frame.
	const trace = (count, at) => {
		const points = [];
		for (let i = 0; i <= count; i++) points.push(at(i / count));
		return points;
	};
	// Points at equal distances along a line, so any drawing can turn into any other.
	const even = (line) => {
		const far = [0];
		for (let i = 1; i < line.length; i++) far.push(far[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
		let j = 1;
		return trace(STITCHES, (t) => {
			const at = t * far.at(-1);
			while (j < line.length - 1 && far[j] < at) j++;
			const k = Math.min(1, (at - far[j - 1]) / (far[j] - far[j - 1] || 1));
			const from = line[j - 1];
			const to = line[j];
			const weight = from[3] ?? 1;
			return [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, to[2], weight + ((to[3] ?? 1) - weight) * k];
		});
	};

	// Each point is [x, y, lies on top, weight]. s is the thread: 0, 1 or 2 from the top.
	const draw = (W, H, tall, nib, type, say, links) => {
		const R = tall ? Math.min(H * 0.19, W * 0.2) : Math.min(H * 0.4, W * 0.17);
		const halo = R * 1.12;
		const lane = (s) => H * (0.5 + (s - 1) * 0.31);
		const sway = (x, s) => H * 0.014 * Math.sin((x / H) * 1.6 + s * 2);

		// On a phone the ball sits at the top right, and its threads turn back under it.
		const ball = tall ? [W - halo, halo] : [halo, H / 2];
		const row = tall ? (s) => H * (0.54 + s * 0.2) : lane;
		const indent = W - say * 16.6;
		const loose = (s, away) => {
			if (!tall) return [halo + (W - halo) * away, H / 2 + (lane(s) - H / 2) * ramp(0.06, 0.45, away)];
			const from = halo + (1 - s) * R * 0.22;
			if (away < 0.2) return [ball[0] + (indent - ball[0]) * (away / 0.2), from];
			if (away > 0.55) return [indent + (W - indent) * ((away - 0.55) / 0.45), row(s)];
			const turn = (Math.PI * (away - 0.2)) / 0.35;
			return [indent - (indent - (2 - s) * R * 0.2) * Math.sin(turn), from + ((row(s) - from) * (1 - Math.cos(turn))) / 2];
		};
		// The odd numbers keep the tangle from looking planned, and its loose ends from crossing.
		const tangle = (s) =>
			trace(1400, (t) => {
				const u = t / 0.74;
				const a = TURN * (3 * u + [0, 0.5, 0.25][s]);
				const tilt = s * 1.05 + u * 3.3;
				const r = R * (0.86 + 0.14 * Math.sin(u * 11 + s * 2));
				const x = r * Math.cos(a);
				const y = r * Math.sin(a) * (0.25 + 0.7 * Math.abs(Math.sin(u * 3.7 + s * 1.3)));
				const [x1, y1] = loose(s, Math.max(0, (t - 0.67) / 0.33));
				const [x0, y0] = [ball[0] + x * Math.cos(tilt) - y * Math.sin(tilt), ball[1] + x * Math.sin(tilt) + y * Math.cos(tilt)];
				const out = ramp(0.67, tall ? 0.75 : 0.84, t);
				return [x0 + (x1 - x0) * out, y0 + (y1 - y0) * out, false, ramp(-0.03, 0.1, t)];
			});

		const curl = (x, y, high, step, swing, lean, over, count = 40) =>
			trace(count, (u) => {
				const up = (1 - Math.cos(TURN * u)) / 2;
				return [x + step * u + swing * Math.sin(TURN * u) + lean * up, y - high * up, u > over];
			});

		const hoop = Math.min(H * 0.27, W * 0.16);
		const room = hoop * 1.1 + type * 6.4;
		const spot = (s) => (W - room) * [0.06, 0.36, 0.66][s];
		const loop = (s) => {
			const x = spot(s);
			const y = lane(s) + hoop / 2;
			const flat = (from, to) => trace(60, (t) => [from + (to - from) * t, y]);
			const points = [...flat(0, x), ...curl(x, y, hoop, hoop * 1.1, hoop * 0.68, hoop * 0.06, 0.82), ...flat(x + hoop * 1.1, W)];
			return points.map(([px, py, lies]) => [px, py + sway(px, s), lies]);
		};

		const letter = Math.min(H * 0.1, W * 0.052);
		const line = (s) => lane(s) + letter * 1.15;
		// done takes the letters to the joined line, from 0 to 1. First their loops are pulled into the line, from the right.
		const writing = (done) => (s) => {
			const points = [[0, line(s)]];
			let x = type * 3;
			for (const word of [["1121", "21112", "111", "2112"], ["2111", "112", "1211"], ["1112", "121", "21111", "211"]][s]) {
				if (x + word.length * letter > W * [0.9, 0.7, 0.8][s]) break;
				for (const c of word) {
					const size = letter * (1 - ramp(0, 0.16, done - 0.1 * (1 - x / W)));
					const high = size * (c === "2" ? 2.2 : 1);
					points.push(...curl(x + (letter - size) * 0.46, line(s), high, size * 0.92, size * 0.5, high * 0.32));
					x += letter * 0.92;
				}
				x += letter * 0.92;
			}
			return [...points, [W, line(s)]];
		};

		// Then each thread joins the lowest one, and the line loops after every join. It never gets heavier.
		const last = [W - halo, H * (tall ? 0.4 : 0.5)];
		const merge = (done) => (s) => {
			const near = last[0] - halo;
			const [leaves, meets] = [[0.48, 1], [0.27, 0.62], [0.1, 0.3]][s].map((at) => at * near);
			const from = tall ? leaves : Math.max(leaves, links[s] + say || 0);
			const own = tall ? last[1] + (s - 1) * H * 0.2 : lane(s);
			const drop = (last[1] + R * 0.98 - own) * ramp(0.1, 0.55, done);
			const points = trace(200, (t) => [meets * t, own + drop * ramp(from, meets, meets * t)]);
			// The first two stay clear of the thread that joins after them. The last is the size of the sun behind it.
			const loops = [[near * 0.38, Math.min(R * 0.43, near * 0.11), 0.3], [near * 0.72, Math.min(R * 0.62, near * 0.16), 0.4], [last[0], R * 1.85, 0.5]];
			for (const [middle, size, opens] of loops.slice(2 - s)) {
				const high = size * ramp(opens, opens + 0.45, done);
				points.push(...curl(middle - high * 0.565, own + drop, high, high * 1.1, high * 0.68, high * 0.06, high > 40 ? 0.82 : 1, 120));
			}
			return [...points, [W, own + drop]];
		};

		const each = (at) => [0, 1, 2].map(at);
		const all = (line) => each((s) => even(line(s)));
		// One takes over from the other while both are straight, so it does not show.
		const pull = (done) => {
			const share = ramp(0.1, 0.32, done);
			if (share === 1) return all(merge(done));
			const letters = all(writing(done));
			if (!share) return letters;
			return all(merge(done)).map((line, s) =>
				line.map(([x, y, lies, weight], i) => {
					const [x0, y0, , w0] = letters[s][i];
					return [x0 + (x - x0) * share, y0 + (y - y0) * share, lies, w0 + (weight - w0) * share];
				}),
			);
		};
		return {
			nib,
			halo,
			lines: [null, all(tangle), all(loop), pull(0), pull(1)],
			pull,
			suns: [ball, ball, [spot(1) + room / 2, H / 2], [W * 0.56, H / 2], last],
			spots: [
				...each((s) => [indent, row(s)]),
				...each((s) => [spot(s) + hoop * 1.1 + type * 0.3, lane(s) + hoop / 2 + sway(spot(s) + room / 2, s)]),
				...each((s) => [0, line(s)]),
				...(tall ? [[0, H * 0.86], [links[0] + say * 1.4, H * 0.86]] : [[0, lane(0)], [0, lane(1)]]),
			],
		};
	};

	let plan;
	let lines;
	let pen = 0;
	let glow;
	let done = 0;
	let pulled;
	let goal = 0;
	let frame;
	// Inked like a pen stroke, heavy on the way down and light on the way up.
	const stroke = (path, line) => {
		const sides = line.map(([x, y, , weight], i) => {
			const [x0, y0] = line[Math.max(0, i - 1)];
			const [x1, y1] = line[Math.min(line.length - 1, i + 1)];
			const far = Math.hypot(x1 - x0, y1 - y0) || 1;
			const half = (plan.nib * weight * (0.85 + (0.4 * (y1 - y0)) / far)) / 2;
			return [x, y, ((y1 - y0) / far) * half, ((x0 - x1) / far) * half];
		});
		sides.forEach(([x, y, dx, dy], i) => path[i ? "lineTo" : "moveTo"](x + dx, y + dy));
		sides.reverse().forEach(([x, y, dx, dy]) => path.lineTo(x - dx, y - dy));
		path.closePath();
	};
	const paint = () => {
		const all = new Path2D();
		const gaps = new Path2D();
		const top = new Path2D();
		for (const line of lines) {
			const drawn = line.slice(0, Math.round(STITCHES * pen) + 1);
			stroke(all, drawn);
			let from = -1;
			drawn.forEach(([x, y, lies], i) => {
				if (lies) gaps[from < 0 ? "moveTo" : "lineTo"](x, y);
				if (lies && from < 0) from = i;
				if (from >= 0 && (!lies || i === drawn.length - 1)) {
					stroke(top, drawn.slice(Math.max(0, from - 2), i + 2));
					from = -1;
				}
			});
		}
		ink.clearRect(-BLEED[0], -BLEED[1], canvas.width, canvas.height);
		ink.fillStyle = plan.color;
		ink.globalCompositeOperation = "source-over";
		ink.fill(all);
		// A thread that lies on top cuts the ones below it. The sun goes in last, behind them all.
		ink.globalCompositeOperation = "destination-out";
		ink.stroke(gaps);
		ink.globalCompositeOperation = "source-over";
		ink.fill(top);
		ink.globalCompositeOperation = "destination-over";
		ink.fillStyle = "#fdba74";
		ink.beginPath();
		ink.arc(...glow, plan.halo, 0, TURN);
		ink.fill();
	};
	const rest = () => {
		cancelAnimationFrame(frame);
		const step = held.matches ? goal : 4;
		lines = plan.lines[step || 1];
		pen = step ? 1 : 0;
		glow = plan.suns[step];
		done = step === 4 ? 1 : 0;
		pulled = plan.lines[3 + done];
		paint();
	};
	// A change runs along each thread from its left end, like a hand drawing it again.
	const play = (step) => {
		cancelAnimationFrame(frame);
		// Letters that are not written yet do not need to be pulled out again.
		if (step === 4 && !done && lines !== pulled) pulled = plan.pull((done = 0.26));
		const from = { lines, pen, glow, done, pulled };
		const began = performance.now();
		const move = (now) => {
			const t = Math.max(0, now - began) / 1000;
			if (t > 2.1) return rest();
			done = step === 4 ? Math.min(1, from.done + t / 1.9) : Math.max(0, from.done - t / 1.4);
			// Between the letters and the joined line the drawing moves by itself. Any other change blends the old one into the new one.
			if (done !== from.done) pulled = plan.pull(done);
			lines = step > 2 ? pulled : plan.lines[step || 1];
			if (from.pen && (step < 3 || from.lines !== from.pulled))
				lines = lines.map((line, s) =>
					line.map(([x, y, lies, weight], i) => {
						// The old drawing goes on moving while the new one takes over.
						const [is, was, old] = [pulled[s][i], from.pulled[s][i], from.lines[s][i]];
						const [x0, y0, , w0] = old.map((at, k) => at + is[k] - was[k]);
						const lay = old[2] === was[2] ? is[2] : old[2];
						const u = step === 4 ? t : Math.max(0, t - s * 0.06 - (i / STITCHES) * 0.6);
						const slide = 1 - (1 + 9 * u) * Math.exp(-9 * u);
						const spring = 1 - Math.exp(-7 * u) * (Math.cos(8 * u) + 0.875 * Math.sin(8 * u));
						return [x0 + (x - x0) * slide, y0 + (y - y0) * spring, slide < 0.5 ? lay : lies, w0 + (weight - w0) * slide];
					}),
				);
			pen = from.pen + ((step ? 1 : 0) - from.pen) * ramp(0, 1.4, t);
			glow = from.glow.map((at, i) => at + (plan.suns[step][i] - at) * ramp(step < 4 ? from.done * 0.4 : 0, 1.2, t));
			paint();
			frame = requestAnimationFrame(move);
		};
		frame = requestAnimationFrame(move);
	};

	const fit = new ResizeObserver(() => {
		const { clientWidth: W, clientHeight: H } = art;
		const { color, fontSize: type } = getComputedStyle(written[3]);
		plan = draw(W, H, phone.matches, Math.min(3.6, 2.2 + W / 750), parseFloat(type), parseFloat(getComputedStyle(art).fontSize), links.map((link) => link.offsetWidth));
		// The backdrop and drawing share a centre line, not a top left corner.
		const sun = ([x, y]) => `calc(50% + ${x - W / 2}px) calc(50% + ${art.offsetTop + y - stage.offsetHeight / 2}px)`;
		stage.style.setProperty("--sunrise", sun(plan.suns[1]));
		stage.style.setProperty("--sunset", sun(plan.suns[4]));
		canvas.width = (W + BLEED[0] * 2) * devicePixelRatio;
		canvas.height = (H + BLEED[1] * 2) * devicePixelRatio;
		ink.scale(devicePixelRatio, devicePixelRatio);
		ink.translate(...BLEED);
		ink.lineWidth = plan.nib + 7;
		plan.color = color;
		written.forEach((el, i) => ["--x", "--y"].forEach((side, j) => el.style.setProperty(side, `${plan.spots[i][j]}px`)));
		rest();
	});
	// The links too: they change width when their font arrives.
	for (const el of [stage, art, ...links]) fit.observe(el);

	if (!calm) {
		const turn = () => {
			const step = heldStep(team, 4);
			if (plan && held.matches && step !== goal) play(step);
			goal = step;
			team.dataset.step = step;
			steps.forEach((el, i) => el.classList.toggle("is-now", i === step - 1));
		};
		team.classList.add("is-live");
		turn();
		addEventListener("scroll", turn, { passive: true });
		addEventListener("resize", turn);
		// The links wait on the last drawing, so the keyboard goes there with them.
		art.addEventListener("focusin", () => {
			if (held.matches && goal < 4) lenis.scrollTo(scrollY + team.getBoundingClientRect().bottom - innerHeight);
		});
	}
}

/*=============== STAFF PASSES ===============*/
// A mouse that brushes past a pass makes it swing, away from the side it came in on.
for (const pass of calm ? [] : document.querySelectorAll(".pass")) {
	pass.addEventListener("pointerenter", ({ clientX, pointerType }) => {
		if (pointerType !== "mouse" || pass.getAnimations().length) return;
		const { left, width } = pass.getBoundingClientRect();
		const push = ((clientX - left) / width - 0.5) * (900 / width);
		const rotate = [0, 1, -0.6, 0.28, 0].map((part) => `${part * push}deg`);
		pass.animate({ rotate, easing: "ease-in-out" }, 1500);
	});
}

/*=============== OPENED JOBS ===============*/
// The colour of the clicked pass wipes across the row, over the other passes, and back when it closes.
for (const job of document.querySelectorAll(".roles > li")) {
	const pass = job.querySelector(".pass");
	const panel = job.querySelector(".job-panel");
	const opener = job.querySelector(".job-open");
	const closer = job.querySelector(".job-close");
	const others = [pass, ...[...job.parentElement.children].filter((el) => el !== job)];
	let wipe;
	const toggle = (open) => {
		if (wipe?.playState === "running") wipe.reverse();
		else {
			panel.hidden = false;
			const top = pass.offsetTop - panel.offsetTop;
			const left = pass.offsetLeft - panel.offsetLeft;
			const right = panel.offsetWidth - left - pass.offsetWidth;
			const bottom = panel.offsetHeight - top - pass.offsetHeight;
			const clipPath = [`inset(${top}px ${right}px ${bottom}px ${left}px round 1rem)`, "inset(0 -10px -10px 0 round 0)"];
			wipe = panel.animate({ clipPath }, { duration: calm ? 0 : 650, easing: "cubic-bezier(0.76, 0, 0.24, 1)", direction: open ? "normal" : "reverse", fill: "both" });
		}
		wipe.onfinish = () => {
			panel.hidden = !open;
			wipe.cancel();
		};
		for (const el of others) el.inert = open;
		opener.setAttribute("aria-expanded", open);
		(open ? closer : opener).focus({ preventScroll: true });
		if (open) closer.scrollIntoView({ block: "nearest", behavior: calm ? "instant" : "smooth" });
	};
	opener.addEventListener("click", () => toggle(true));
	closer.addEventListener("click", () => toggle(false));
	panel.addEventListener("keydown", (e) => e.key === "Escape" && toggle(false));
}

/*=============== GREYFALL SCREENSHOTS ===============*/
const shots = document.getElementById("greyfall-shots");
if (shots) {
	// The keyboard finds the words and the gallery while the opening picture still covers them, or after the projects have covered them, so the page goes to where they are open.
	// Only for visible focus: a clicked arrow gets its focus back with the browser tab, and that must not move the page.
	const section = shots.closest("section");
	section.addEventListener("focusin", ({ target }) => {
		const passed = -section.getBoundingClientRect().top / innerHeight;
		if (staged() && target.matches(":focus-visible") && (passed < 1.15 || passed > 1.5)) lenis.scrollTo(scrollY + (1.25 - passed) * innerHeight);
	});

	const gallery = shots.closest(".building__gallery");
	const mount = gallery.parentElement;
	const viewer = document.querySelector(".building__viewer");
	const controls = gallery.querySelector(".building__controls");
	const [previous, next, expand] = controls.querySelectorAll("button");
	const caption = controls.querySelector('[role="status"]');
	const strip = gallery.querySelector(".building__thumbs");
	const slides = [...shots.children];
	const greyfallCopy = document.querySelector(".work__greyfall");
	let active = 0;

	const select = (index) => {
		if (index !== active) slides[active].querySelector("video")?.pause();
		active = index;
		caption.textContent = slides[index].querySelector("strong").textContent;
		const media = slides[index].querySelector("[data-full]");
		viewer.querySelector("a").href = media.dataset.full;
		// The row of projects begins with the same picture.
		greyfallCopy.src = media.poster || media.src;
		for (const thumb of strip.children) {
			thumb.setAttribute("aria-current", String(thumb === strip.children[index]));
		}
	};

	const show = (index, animate = true) => {
		const target = (index + slides.length) % slides.length;
		const adjacent = Math.abs(target - active) === 1;
		shots.scrollTo({
			left: target * shots.clientWidth,
			behavior: !calm && animate && adjacent ? "smooth" : "instant",
		});
		select(target);
	};

	slides.forEach((slide, index) => {
		const thumb = document.createElement("button");
		thumb.type = "button";
		thumb.setAttribute("aria-label", slide.querySelector("strong").textContent);
		const media = slide.querySelector("[data-full]");
		const image = new Image();
		image.loading = "lazy";
		image.draggable = false;
		image.alt = "";
		image.src = media.poster || media.src;
		thumb.append(image);
		thumb.onclick = () => show(index);
		strip.append(thumb);
	});

	controls.hidden = false;
	select(0);

	// The browser's player bar darkens the poster, so it waits for the first play or keyboard focus.
	const demo = shots.querySelector("video");
	const watch = shots.querySelector(".building__play");
	const showBar = (on) => {
		demo.controls = on;
		watch.hidden = on;
	};
	const start = () => {
		if (demo.controls) return;
		// Changing the slide before it loads rejects the play.
		demo.play().catch(() => {});
		demo.focus();
	};
	showBar(false);
	demo.tabIndex = 0;
	demo.onplay = () => showBar(true);
	demo.onfocus = () => demo.matches(":focus-visible") && showBar(true);
	demo.onclick = watch.onclick = start;

	previous.onclick = () => show(active - 1);
	next.onclick = () => show(active + 1);
	const navigate = (event) => {
		if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
		event.preventDefault();
		show(active + (event.key === "ArrowLeft" ? -1 : 1));
	};
	mount.onkeydown = viewer.onkeydown = navigate;

	// Keep the same swipe track and reserve its place while enlarged.
	expand.onclick = () => {
		mount.style.height = `${mount.offsetHeight}px`;
		viewer.append(gallery);
		viewer.showModal();
		lenis.stop();
		show(active, false);
	};
	// Let the gallery fade out before moving it back into the page.
	const closeViewer = async (event) => {
		event.preventDefault();
		if (viewer.classList.contains("is-closing")) return;
		viewer.classList.add("is-closing");
		await Promise.allSettled(viewer.getAnimations().map((animation) => animation.finished));
		viewer.close();
	};
	viewer.oncancel = closeViewer;
	viewer.onsubmit = closeViewer;
	viewer.onclose = () => {
		viewer.classList.remove("is-closing");
		mount.append(gallery);
		mount.style.height = "";
		show(active, false);
		lenis.start();
		expand.focus({ preventScroll: true });
	};

	let settled;
	shots.onscroll = () => {
		clearTimeout(settled);
		settled = setTimeout(() => {
			const index = Math.round(shots.scrollLeft / shots.clientWidth);
			if (slides[index] && index !== active) select(index);
		}, 100);
	};

	// Touch and trackpads already scroll natively. Only a mouse needs drag handling.
	shots.onpointerdown = (event) => {
		if (event.pointerType !== "mouse" || event.button !== 0 || event.target.tagName !== "IMG") return;
		const start = event.clientX + shots.scrollLeft;
		shots.setPointerCapture(event.pointerId);
		shots.classList.add("is-dragging");
		shots.onpointermove = (move) => {
			shots.scrollLeft = start - move.clientX;
		};
	};
	shots.onlostpointercapture = () => {
		shots.onpointermove = null;
		shots.classList.remove("is-dragging");
	};
}

/*=============== FOOTER SIGNATURE DRAW-IN ===============*/
// Plays the hand-drawn write-in on the footer “nauqh.” once the footer
// starts rising into view (so it draws as it slides up).
(function footerSignatureDraw() {
	const contact = document.getElementById("contact");
	const sign = contact && contact.querySelector(".contact__signature");
	if (!contact || !sign) return;

	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		sign.classList.add("is-written");
		return;
	}

	// The footer is the last element, so its document top is the page height
	// minus its own.
	const footerTop = () =>
		document.documentElement.scrollHeight - contact.offsetHeight;
	let done = false;

	function onScroll() {
		if (done) return;
		// fire once the footer’s top reaches the viewport bottom, i.e. as soon
		// as it starts rising out from under the closing section. (A viewport-
		// fraction threshold fails when the footer is shorter than that
		// fraction of the screen - it would never be reached on mobile.)
		if (window.scrollY + window.innerHeight >= footerTop()) {
			done = true;
			sign.classList.add("is-written");
			if (lenis && lenis.off) lenis.off("scroll", onScroll);
			window.removeEventListener("scroll", onScroll);
			window.removeEventListener("resize", onScroll);
		}
	}

	if (lenis && lenis.on) lenis.on("scroll", onScroll);
	window.addEventListener("scroll", onScroll, { passive: true });
	window.addEventListener("resize", onScroll);
	onScroll(); // already at the bottom on load
})();

/*=============== FOOTER PARALLAX ===============*/
// Feeds --footer-reveal (0..1) to the CSS as the footer scrolls into view, so
// its content trails the scroll and the dim overlay fades out.
(function footerParallax() {
	const contact = document.getElementById("contact");
	if (!contact) return;
	if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

	// Staggered fade-up of the footer content (the signature has its own
	// write-in). Driven by the footer's own progress, not the shared
	// IntersectionObserver: that fires while the content is still under the
	// dark overlay, so the reveal finished before anyone could see it.
	// The strip's children reveal, not the strip: it already moves here.
	const revealGroups = [
		".contact__header > :not(.contact__signature)",
		".contact__links > *",
		".contact__footer > *",
	].map((sel) => [...contact.querySelectorAll(sel)]);
	revealGroups.forEach((els, g) =>
		els.forEach((el, i) => {
			el.setAttribute("data-reveal", "");
			el.classList.add("contact__reveal");
			el.style.transitionDelay = `${g * 0.15 + i * 0.1}s`;
		}),
	);
	let revealed = false;

	function update() {
		const shown = window.innerHeight - contact.getBoundingClientRect().top;
		const p = Math.min(Math.max(shown / contact.offsetHeight, 0), 1);
		contact.style.setProperty("--footer-reveal", p.toFixed(3));
		if (!revealed && p >= 0.5) {
			revealed = true;
			revealGroups.flat().forEach((el) => el.classList.add("revealed"));
		}
	}

	if (lenis && lenis.on) lenis.on("scroll", update);
	window.addEventListener("resize", update);
	update();
})();

/*=============== GITHUB PROJECTS & STATS ===============*/
document.addEventListener("DOMContentLoaded", function () {
	const USERNAME = "nauqh";
	const GITHUB_URL = `https://github.com/${USERNAME}`;
	const statsEl = document.getElementById("githubStats");
	const edgeEl = document.getElementById("githubEdge");
	const yearEl = document.getElementById("githubYear");
	const reposEl = document.getElementById("githubRepos");
	if (!statsEl || !yearEl || !reposEl) return;

	// The portfolio and profile repos are left out, and so are forks: they are not Quan's work.
	const EXCLUDED = new Set([USERNAME, "nauqh.github.io"]);
	// For repos without a description on GitHub, and the list to show when GitHub refuses the request.
	const SUMMARIES = new Map([
		["greyfall", "An action RPG built with Phaser."],
		["fb-agent", "Drafts Facebook posts for an editor to review and schedule."],
		["alfred", "A Discord bot for sharing a music queue with friends."],
		["pixel-knight", "A pixel island in the VS Code sidebar that reacts to errors in your code."],
	]);
	const count = (n) => `${n.toLocaleString("en")} contribution${n === 1 ? "" : "s"}`;
	// Dates arrive as YYYY-MM-DD, which JavaScript reads as UTC.
	const monthOf = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });
	const dayOf = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

	function escapeHtml(str) {
		return String(str).replace(
			/[&<>"']/g,
			(c) =>
				({
					"&": "&amp;",
					"<": "&lt;",
					">": "&gt;",
					'"': "&quot;",
					"'": "&#39;",
				})[c],
		);
	}

	function pushedAgo(iso) {
		const days = Math.floor((Date.now() - new Date(iso)) / 86400000);
		const [n, unit] = days < 30 ? [days, "day"] : days < 365 ? [Math.floor(days / 30), "month"] : [Math.floor(days / 365), "year"];
		return new Intl.RelativeTimeFormat("en", { numeric: unit === "day" ? "auto" : "always" }).format(-n, unit);
	}

	// One row of 53 weeks is too fine to see on a phone, so there the year stands in two.
	const phone = matchMedia("(width < 600px)");

	// The year as blocks on a slab: weeks run right, days run towards the reader, height is the count.
	function renderYear({ contributions }) {
		const rowOf = (date) => (date.getUTCDay() + 6) % 7; // Monday is 0
		const early = rowOf(new Date(contributions[0].date));
		const end = Math.ceil((contributions.length + early) / 7);
		const active = contributions.filter((day) => day.count);
		const total = active.reduce((sum, day) => sum + day.count, 0);
		const busiest = active.reduce((best, day) => (day.count > best.count ? day : best), { count: 0 });
		const [width, height, tallest, rim] = phone.matches ? [600, 690, 150, 42] : [1400, 406, 195, 38];
		const faceWidth = width - 104;
		const half = Math.ceil(end / 2);
		const weekOf = i => Math.floor((i + early) / 7);
		const rise = (weeksBack, day) => (weeksBack + 0.4) * 2.6 + (7.4 - day) * 10.5;
		// An early peak has less headroom. Scale the whole year, not just that block.
		const unit = contributions.reduce((scale, day, i) => {
			if (!day.count) return scale;
			const week = weekOf(i);
			const last = phone.matches && week < half ? half : end;
			const room = (phone.matches ? height / 2 : height) - rim - rise(last - week, (i + early) % 7);
			return Math.min(scale, (room - (day === busiest ? 48 : 8)) / day.count);
		}, tallest / (busiest.count || 1));
		const weekly = Array(end).fill(0);
		contributions.forEach((day, i) => { weekly[weekOf(i)] += day.count; });
		const most = Math.max(...weekly, 1);
		edgeEl.innerHTML = weekly.map((n, i) => `<i style="--n: ${n / most}; --i: ${i}"></i>`).join("");

		function slab(from, to, bottom) {
			const step = faceWidth / (to - from + 0.8);
			const at = (week, day, h = 0) => [
				97.5 + (week - from + 0.4) * step - day * 13,
				bottom - rim - rise(to - week, day) - h,
			];
			const face = (fill, ...points) => `<path fill="${fill}" d="M${points.map((p) => p.map((n) => n.toFixed(1)).join(" ")).join("L")}Z"/>`;
			const block = (w1, w2, d1, d2, base, top, [lid, front, side]) =>
				face(front, at(w1, d2, base), at(w2, d2, base), at(w2, d2, top), at(w1, d2, top)) +
				face(side, at(w2, d2, base), at(w2, d1, base), at(w2, d1, top), at(w2, d2, top)) +
				face(lid, at(w1, d1, top), at(w2, d1, top), at(w2, d2, top), at(w1, d2, top));

			const weeks = Array(to - from).fill("");
			const months = [];
			let note = "";
			contributions.forEach((day, i) => {
				const week = weekOf(i);
				if (week < from || week >= to) return;
				const date = new Date(day.date);
				const row = rowOf(date);
				const label = `${dayOf.format(date)}: ${count(day.count)}`;
				const barHeight = unit * day.count;
				const colors = !day.count ? ["#f5f2ff"] : day === busiest ? ["#fff1b8", "#ffd24a", "#d9a514"] : ["#c4b5fd", "#8b5cf6", "#5b21b6"];
				const [w1, w2, d1, d2] = [week + 0.1, week + 0.9, row + 0.1, row + 0.9];
				weeks[week - from] += `<g class="github__day" data-cursor="${label}">${day.count
					? block(w1, w2, d1, d2, 0, barHeight, colors)
					: face(colors[0], at(w1, d1), at(w2, d1), at(w2, d2), at(w1, d2))}</g>`;
				if (date.getUTCDate() === 1 && week < end - 2) {
					const x = (week - from + 0.4) * step;
					months.push(`<text x="${Math.min(x, faceWidth - 60)}" y="${rim / 2 + 2}" dy=".35em">${monthOf.format(date)}</text>`);
				}
				if (day === busiest) {
					const [x, y] = at(week + 0.5, row + 0.5, barHeight + 16);
					// It runs over its block towards the middle, and starts early enough to end on the slab.
					const [side, start] = x > width / 2 ? ["end", Math.max(x, 420)] : ["start", Math.min(x, width - 420)];
					note = `<text class="github__note" x="${start}" y="${y}" text-anchor="${side}">${day.count} on ${dayOf.format(date).replace(/ \d+$/, "")}, my busiest day</text>`;
				}
			});
			const [left, front] = at(from - 0.4, 7.4);
			return `${block(from - 0.4, to + 0.4, -0.4, 7.4, -rim, 0, ["white", "white", "#181520"])}
			<g transform="matrix(1 ${2.6 / step} 0 1 ${left} ${front})">
				<rect y="4" width="${faceWidth}" height="${rim - 4}" fill="#181520"/>
				${months.join("")}
			</g>
			${weeks.map((days, i) => `<g class="github__week" style="--i: ${from + i}">${days}</g>`).join("")}
			${note}`;
		}

		statsEl.textContent = `${count(total)} in the past year, on ${active.length} different days. Every block is one day.`;
		yearEl.innerHTML = `<svg viewBox="0 0 ${width} ${height}" role="img" aria-label="Contributions per day over the past year.${busiest.count ? ` The busiest day was ${dayOf.format(new Date(busiest.date))}, with ${count(busiest.count)}.` : ""}">
			${phone.matches ? slab(0, half, height / 2) + slab(half, end, height) : slab(0, end, height)}
		</svg>`;
		yearEl.parentElement.style.setProperty("--depth", `${104 / width * 100}%`);
	}

	function renderRepos(all) {
		reposEl.innerHTML = all
			.filter((repo) => !repo.fork && !EXCLUDED.has(repo.name))
			.sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
			.slice(0, 4)
			.map((repo) => {
				const description = repo.description || SUMMARIES.get(repo.name);
				return `
				<li><a class="github__repo" href="${GITHUB_URL}/${encodeURIComponent(repo.name)}" target="_blank" rel="noopener">
					<svg class="github__cube" width="1" height="1" aria-hidden="true">
						<path fill="#8b5cf6" d="M-12 -3 4 -1V15L-12 13Z"/>
						<path fill="#5b21b6" d="M4 -1 14 -9V7L4 15Z"/>
						<path fill="#c4b5fd" d="M-12 -3 -2 -11 14 -9 4 -1Z"/>
					</svg>
					${repo.pushed_at ? `<time datetime="${escapeHtml(repo.pushed_at)}">${pushedAgo(repo.pushed_at)}</time>` : ""}
					<strong>${escapeHtml(repo.name)}</strong>
					${description ? `<p>${escapeHtml(description)}</p>` : ""}
					${repo.language ? `<small>${escapeHtml(repo.language)}</small>` : ""}
				</a></li>`;
			}).join("");
	}

	const CACHE_TTL = 60 * 60 * 1000; // 1h - avoids re-hitting the GitHub API on every page load

	function readCache(key) {
		try {
			return JSON.parse(localStorage.getItem(key));
		} catch {
			return null;
		}
	}

	// Each source loads alone: GitHub limits repo requests per network, and that must not hide the drawing.
	async function load(key, url, render, fail) {
		const cached = readCache(key);
		if (cached && Date.now() - cached.savedAt < CACHE_TTL) {
			render(cached.data);
			return;
		}
		try {
			const response = await fetch(url);
			if (!response.ok) throw new Error("GitHub API error");
			const data = await response.json();
			render(data);
			try {
				localStorage.setItem(key, JSON.stringify({ data, savedAt: Date.now() }));
			} catch {
				// storage unavailable/full - caching is a nice-to-have, skip silently
			}
		} catch {
			if (cached) render(cached.data);
			else fail();
		}
	}

	load("gh-year-v2", `https://github-contributions-api.jogruber.de/v4/${USERNAME}?y=last`, (year) => {
		renderYear(year);
		phone.addEventListener("change", () => renderYear(year));
	}, () => {
		yearEl.remove();
		statsEl.textContent = "The activity drawing didn’t load. My code is still on GitHub.";
	});
	load("gh-repos-v2", `https://api.github.com/users/${USERNAME}/repos?sort=pushed&per_page=100&type=public`, renderRepos, () => {
		// Without dates the list cannot claim to be the latest.
		document.getElementById("githubReposTitle").textContent = "some of my repos";
		renderRepos([...SUMMARIES.keys()].map((name) => ({ name })));
	});
});

/*=============== CURSOR TAG ===============*/
// a label beside the native cursor over elements with data-cursor, in the
// colours of the section underneath. Mouse only: touch never hovers
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
	const tagEl = document.createElement("div");
	tagEl.className = "cursor-tag";
	tagEl.setAttribute("aria-hidden", "true");
	tagEl.innerHTML = "<span><span></span></span>";
	const label = tagEl.firstChild;
	const words = label.firstChild;
	document.body.appendChild(tagEl);
	const spring = "cubic-bezier(0.34, 1.4, 0.64, 1)";
	let x = 0, y = 0, lastHost = null, hiddenAt = -Infinity, tilted = false;

	const update = (target) => {
		const host = target?.closest?.("[data-cursor]");
		if (!host) {
			if (tagEl.classList.contains("is-on")) hiddenAt = performance.now();
			return void tagEl.classList.remove("is-on");
		}
		// Hide at once, but a host reached within 150ms (the gap between cards) still morphs.
		const showing = tagEl.classList.contains("is-on") || performance.now() - hiddenAt < 150;
		tagEl.classList.add("is-on");
		if (host === lastHost) return;
		lastHost = host;
		const style = getComputedStyle(host);
		tagEl.style.setProperty("--tag-bg", style.getPropertyValue("--cursor-tag").trim() || null);
		tagEl.style.setProperty("--tag-ink", style.getPropertyValue("--cursor-tag-ink").trim() || null);
		if (!showing || calm) return void (words.textContent = host.dataset.cursor);

		// Split-flap swap: the old words roll up and out, the new ones spring up from below,
		// the note stretches to fit them and lands at a new tilt.
		const from = label.offsetWidth;
		const old = words.cloneNode(true);
		words.textContent = host.dataset.cursor;
		const to = label.offsetWidth;
		label.append(old);
		old.animate({ transform: ["none", "translateY(-150%)"], opacity: [1, 0] }, { duration: 160, easing: "ease-in" }).finished.then(() => old.remove());
		words.animate({ transform: ["translateY(150%)", "none"], opacity: [0, 1] }, { duration: 380, delay: 50, fill: "backwards", easing: spring });
		label.animate({ width: [`${from}px`, `${to}px`] }, { duration: 380, easing: spring });
		tagEl.style.setProperty("--tag-tilt", (tilted = !tilted) ? "2deg" : "-3deg");
	};

	addEventListener("pointermove", (e) => {
		x = e.clientX;
		y = e.clientY;
		tagEl.style.transform = `translate(${x}px, ${y}px)`;
		update(e.target);
		// flip above / left when the tag would run off the bottom or right edge
		tagEl.classList.toggle("is-up", y + 22 + label.offsetHeight > innerHeight);
		tagEl.classList.toggle("is-left", x + 14 + label.offsetWidth > innerWidth);
	}, { passive: true });
	// scrolling slides new elements under a still mouse without a pointermove
	addEventListener("scroll", () => update(document.elementFromPoint(x, y)), { passive: true });
	document.documentElement.addEventListener("pointerleave", () => tagEl.classList.remove("is-on"));
}
