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
// Each status starts at this Melbourne hour and lasts until the next one.
const day = [
	[23, "sleeping", "bx-moon"],
	[7, "coffee-ing", "bx-coffee"],
	[9, "working", "bx-laptop"],
	[18, "off the clock", "bx-time-five"],
];
function untilTime(i) {
	const until = day[(i + 1) % day.length][0];
	return `${until % 12 || 12} ${until < 12 ? "am" : "pm"}`;
}

function labelDeck() {
	const current = deck.querySelector(".is-now b")?.textContent;
	const expanded = deck.getAttribute("aria-expanded") === "true";
	const action = expanded ? "Hide the whole day." : "Show the whole day.";
	deck.setAttribute("aria-label", `Quan is ${current}. ${action}`);
}

if (deck) {
	deck.style.setProperty("--last", day.length - 1);
	deck.innerHTML = day.map(([, doing, icon], i) => {
		return `<span class="deck__card" style="--i: ${i}"><i class="bx ${icon}"></i><span class="deck__words">Quan is <b>${doing}</b><small>til ${untilTime(i)}</small></span></span>`;
	}).join("");
	const schedule = day.map(([, doing], i) => `${doing} until ${untilTime(i)}`).join(", ");
	const toggle = (open) => {
		if (deck.getAttribute("aria-expanded") === String(open)) return;
		deck.setAttribute("aria-expanded", open);
		if (open) deck.setAttribute("aria-description", `Melbourne time: ${schedule}.`);
		else deck.removeAttribute("aria-description");
		labelDeck();
	};
	deck.addEventListener("click", () => toggle(deck.getAttribute("aria-expanded") !== "true"));
	addEventListener("scroll", () => toggle(false), { passive: true });
	addEventListener("keydown", (e) => e.key === "Escape" && toggle(false));
	addEventListener("click", (e) => deck.contains(e.target) || toggle(false));
	const projects = document.getElementById("work");
	if (projects) {
		new IntersectionObserver(([entry]) => {
			deck.hidden = entry.isIntersecting;
			if (deck.hidden) toggle(false);
		}).observe(projects);
	} else {
		deck.hidden = false;
	}
	// Past the hero it leaves with the nav on scroll-down and comes back with it on scroll-up.
	const header = document.getElementById("header");
	const hero = document.getElementById("home");
	let pastHero = false;
	const syncAway = () => {
		const away = pastHero && header.classList.contains("header--hidden");
		deck.classList.toggle("is-away", away);
		deck.inert = away;
	};
	if (header && hero) {
		new IntersectionObserver(([entry]) => {
			pastHero = !entry.isIntersecting;
			syncAway();
		}).observe(hero);
		new MutationObserver(syncAway).observe(header, { attributeFilter: ["class"] });
	}
}

function showStatus(hour) {
	// The slot holding this hour, wrapping past midnight.
	const now = day.findIndex(([from], i) => {
		const until = day[(i + 1) % day.length][0];
		return from < until ? from <= hour && hour < until : from <= hour || hour < until;
	});
	deck.style.setProperty("--p", now);
	deck.querySelectorAll(".deck__card").forEach((card, i) => card.classList.toggle("is-now", i === now));
	labelDeck();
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

/*=============== HERO COMPUTER ===============*/
const computer = document.querySelector(".desk__computer");
if (computer) {
	const screens = [
		["face", "Show Hello, World!"],
		["hello", "Show Melbourne time"],
		["clock", "Show smiling face"],
	];
	let current = 0;
	computer.addEventListener("click", () => {
		current = (current + 1) % screens.length;
		const [screen, nextAction] = screens[current];
		computer.dataset.screen = screen;
		computer.setAttribute("aria-label", nextAction);
		wake();
	});

	const hero = computer.closest(".home");
	const face = computer.querySelector(".desk__face");
	const pupils = computer.querySelector(".desk__pupils");
	const eyes = pupils.getBBox();
	const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
	let frame;
	let pointer;
	let idleTimer;

	function wake() {
		clearTimeout(idleTimer);
		face.classList.remove("is-sleeping");
		if (reducedMotion.matches || computer.dataset.screen !== "face") return;
		idleTimer = setTimeout(() => face.classList.add("is-sleeping"), 12000);
	}

	function lookAtPointer() {
		frame = null;
		const point = pointer.matrixTransform(face.getScreenCTM().inverse());
		const x = point.x - eyes.x - eyes.width / 2;
		const y = point.y - eyes.y - eyes.height / 2;
		// Ease into the travel limit without delaying or snapping near the centre.
		const distance = Math.hypot(x, y, eyes.width / 2);
		pupils.setAttribute("transform", `translate(${7 * x / distance} ${10 * y / distance})`);
	}

	function resetGaze() {
		cancelAnimationFrame(frame);
		frame = null;
		pupils.removeAttribute("transform");
	}

	hero.addEventListener("pointermove", (event) => {
		if (event.pointerType === "touch" || reducedMotion.matches) return;
		pointer = new DOMPoint(event.clientX, event.clientY);
		frame ??= requestAnimationFrame(lookAtPointer);
	});
	hero.addEventListener("pointerleave", resetGaze);
	for (const event of ["pointermove", "pointerdown", "keydown", "scroll"]) {
		document.addEventListener(event, wake, { passive: true });
	}
	reducedMotion.addEventListener("change", () => {
		resetGaze();
		wake();
	});
	wake();
}

/*=============== SEAM NOTE LINKS ===============*/
// In-page links on the seam notes glide to their section through Lenis
// instead of the browser's instant jump.
document.querySelectorAll('a.seam-note[href^="#"]').forEach((link) => {
	link.addEventListener("click", (e) => {
		e.preventDefault();
		lenis.scrollTo(link.hash, { immediate: calm });
	});
});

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
let lastScroll = 0;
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
	if (scroll <= 50) {
		_header.classList.remove("header--hidden");
	} else if (scroll >= limit - 10) {
		_header.classList.add("header--hidden");
	} else if (scroll > lastScroll) {
		_header.classList.add("header--hidden");
	} else {
		_header.classList.remove("header--hidden");
	}
	lastScroll = scroll;
	syncHeaderColor();
});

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

// Experience tab functionality with sliding highlight
document.addEventListener("DOMContentLoaded", function () {
	const companyTabs = document.querySelectorAll(".company-tab");
	const jobContents = document.querySelectorAll(".job-content");
	const companyList = document.querySelector(".company-list");

	if (companyTabs.length > 0 && companyList) {
		const tabs = [...companyTabs];
		companyList.setAttribute("aria-orientation", "vertical");

		companyList.addEventListener("keydown", (e) => {
			const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
			if (!step) return;
			e.preventDefault();
			const next = tabs[(tabs.indexOf(document.activeElement) + step + tabs.length) % tabs.length];
			next.focus();
			next.click();
		});

		companyTabs.forEach((tab) => {
			tab.addEventListener("click", () => {
				// Remove active class from all tabs and contents
				companyTabs.forEach((t) => {
					t.classList.remove("active");
					t.setAttribute("aria-selected", "false");
					t.tabIndex = -1;
				});
				jobContents.forEach((content) =>
					content.classList.remove("active"),
				);

				// Add active class to clicked tab
				tab.classList.add("active");
				tab.setAttribute("aria-selected", "true");
				tab.tabIndex = 0;

				// Update the data-active attribute to move the highlight bar
				const companyId = tab.getAttribute("data-company");
				companyList.setAttribute("data-active", companyId);

				// Show corresponding content
				const content = document.getElementById(companyId);
				if (content) {
					content.classList.add("active");
				}
			});
		});
	}

	/*=============== RESUME NOTE PEEL ===============*/
	// The Automation Engineer card is a pad of two notes. Pressing the arrow
	// peels the top note off from its bottom-right corner toward the top-left:
	// the sheet is clipped along a moving crease and the peeled part is drawn
	// folded back over it, then the note lifts away and the other page is on
	// top. A press mid-peel sticks the note back down.
	document.querySelectorAll(".job-flip").forEach((pad) => {
		const faces = [pad.querySelector(".job-face--front"), pad.querySelector(".job-face--back")];
		const flipBtns = pad.querySelectorAll(".job-flip__btn");
		const svg = pad.querySelector(".job-peel");
		const fade = svg.querySelector(".job-peel__fade");
		const lift = svg.querySelector(".job-peel__lift");
		const shade = svg.querySelector(".job-peel__shade");
		const cast = svg.querySelector(".job-peel__cast");
		const flap = svg.querySelector(".job-peel__flap");
		const [shadeGrad, paperGrad] = svg.querySelectorAll("linearGradient");
		const Motion = window.Motion;
		const t = Motion?.motionValue(0);
		let flipped = false;
		let target = 0;
		let W = 0;
		let H = 0;

		const sync = () => {
			const handOff = pad.contains(document.activeElement);
			faces.forEach((face, i) => {
				const hidden = i !== Number(flipped);
				face.setAttribute("aria-hidden", String(hidden));
				face.inert = hidden;
			});
			flipBtns.forEach((b) => b.setAttribute("aria-pressed", String(flipped)));
			if (handOff) flipBtns[Number(flipped)].focus({ preventScroll: true });
		};

		// Keeps the part of a convex polygon where f(p) >= 0.
		const cut = (pts, f) => {
			const out = [];
			pts.forEach((a, i) => {
				const b = pts[(i + 1) % pts.length];
				const fa = f(a);
				const fb = f(b);
				if (fa >= 0) out.push(a);
				if (fa >= 0 !== fb >= 0) {
					const k = fa / (fa - fb);
					out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]);
				}
			});
			return out;
		};
		const pts = (poly) => poly.map((p) => p.join(",")).join(" ");
		const setLine = (grad, a, b) => {
			grad.setAttribute("x1", a[0]);
			grad.setAttribute("y1", a[1]);
			grad.setAttribute("x2", b[0]);
			grad.setAttribute("y2", b[1]);
		};

		const render = (v) => {
			const top = faces[Number(flipped)];
			if (v <= 0) {
				faces.forEach((face) => (face.style.clipPath = ""));
				svg.style.visibility = "hidden";
				return;
			}
			svg.style.visibility = "visible";
			// Crease runs perpendicular to the bottom-right to top-left diagonal,
			// s pixels along it from the bottom-right corner.
			const L = Math.hypot(W, H);
			const u = [-W / L, -H / L];
			const s = v * L;
			const f = (p) => (p[0] - W) * u[0] + (p[1] - H) * u[1] - s;
			const rect = [[0, 0], [W, 0], [W, H], [0, H]];
			const stuck = cut(rect, f);
			const peeled = cut(rect, (p) => -f(p));
			const folded = peeled.map((p) => {
				const d = 2 * f(p);
				return [p[0] - d * u[0], p[1] - d * u[1]];
			});
			const crease = [W + s * u[0], H + s * u[1]];

			top.style.clipPath = stuck.length
				? `polygon(${stuck.map((p) => `${p[0]}px ${p[1]}px`).join(",")})`
				: "polygon(0 0, 0 0, 0 0)";
			shade.setAttribute("points", pts(peeled));
			flap.setAttribute("points", pts(folded));
			cast.setAttribute("points", pts(folded));
			const reach = Math.min(s, 70);
			setLine(shadeGrad, crease, [crease[0] - reach * u[0], crease[1] - reach * u[1]]);
			setLine(paperGrad, crease, [crease[0] + Math.max(s, 1) * u[0], crease[1] + Math.max(s, 1) * u[1]]);

			// Past 60% the note lets go: it drifts off up-left and fades.
			const away = Math.max(0, (v - 0.6) / 0.4);
			lift.setAttribute("transform", `translate(${away * 90 * u[0]} ${away * 90 * u[1] - away * 30})`);
			fade.setAttribute("opacity", String(1 - away));
		};

		if (t) t.on("change", render);

		const flip = () => {
			if (!t || matchMedia("(prefers-reduced-motion: reduce)").matches) {
				flipped = !flipped;
				sync();
				return;
			}
			if (target === 1) {
				target = 0;
				Motion.animate(t, 0, { duration: 0.45, ease: [0.2, 0.8, 0.3, 1] });
				return;
			}
			W = pad.offsetWidth;
			H = pad.offsetHeight;
			target = 1;
			Motion.animate(t, 1, {
				duration: 1.1,
				ease: [0.55, 0.05, 0.35, 1],
				onComplete: () => {
					if (target !== 1 || t.get() < 0.999) return;
					target = 0;
					flipped = !flipped;
					t.set(0);
					sync();
				},
			});
		};
		flipBtns.forEach((b) => b.addEventListener("click", flip));
	});

	/*=============== SCROLL REVEAL ===============*/
	const revealEls = [
		...document.querySelectorAll(".section__title"),
		...document.querySelectorAll(".about__content p"),
		...document.querySelectorAll(".about__content a"),
		document.querySelector(".stack"),
		document.querySelector(".agents__lead"),
		document.querySelector(".agents__flow"),
		document.querySelector(".agents__foot"),
		...document.querySelectorAll(".timeline-container"),
		document.querySelector(".experience-container"),
		document.querySelector(".github__grid"),
		document.querySelector(".building__card"),
		document.querySelector(".archive__table"),
		document.querySelector(".error__card"),
	].filter(Boolean);

	revealEls.forEach((el) => el.setAttribute("data-reveal", ""));

	[
		".about__content p",
		".about__content a",
		".timeline-container",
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

	/*=============== SCROLL PROGRESS BAR ===============*/
	const scrollProgress = document.getElementById("scroll-progress");
	if (scrollProgress) {
		lenis.on("scroll", ({ progress }) => {
			scrollProgress.style.width = progress * 100 + "%";
		});
	}

	/*=============== PROJECT DRAWER ===============*/
	const projectDrawer = document.getElementById("project-drawer");
	const drawerBackdrop = document.getElementById("drawerBackdrop");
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
	const drawerDesc = document.getElementById("drawerDesc");
	const drawerTech = document.getElementById("drawerTech");
	const drawerLink = document.getElementById("drawerLink");
	const drawerGithub = document.getElementById("drawerGithub");
	const drawerGithubWrapper = document.getElementById("drawerGithubWrapper");

	function openDrawer(card) {
		drawerTag.textContent =
			card.querySelector(".project-card__tag")?.textContent || "";
		drawerTitle.textContent =
			card.querySelector(".project-card__title")?.textContent || "";
		drawerYear.textContent =
			card.querySelector(".project-card__year")?.textContent || "";
	const cardImg = card.querySelector(".project-card__img img");
	// Multi-image gallery: a card can carry data-images="a.png,b.png" and the
	// drawer shows a main shot plus clickable thumbnails. Without it, the
	// single card thumbnail is used as before.
	const images = (card.dataset.images || "")
		.split(",")
		.map((s) => s.trim())
		.filter(Boolean);
	if (images.length > 0) {
		drawerImg.src = images[0];
		drawerImg.alt = cardImg?.alt || drawerTitle.textContent;
		drawerImg.onerror = () => {
			// Gallery files may not exist yet - fall back to the card shot.
			if (cardImg?.src) drawerImg.src = cardImg.src;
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
		drawerImg.src = cardImg?.src || "";
		drawerImg.alt = cardImg?.alt || "";
		drawerImg.onerror = null;
		drawerThumbs.hidden = true;
		drawerThumbs.innerHTML = "";
		stopGalleryAuto();
	}
		drawerDesc.textContent =
			card.dataset.description ||
			card.querySelector(".project-card__desc")?.textContent ||
			"";
		drawerTech.innerHTML = (card.dataset.tech || "")
			.split(",")
			.filter(Boolean)
			.map((t) => `<span class="project-drawer__chip">${t.trim()}</span>`)
			.join("");
		drawerLink.href = card.href;
		const github = card.dataset.github;
		if (github) {
			drawerGithub.href = github;
			drawerGithubWrapper.style.display = "";
		} else {
			drawerGithubWrapper.style.display = "none";
		}
		projectDrawer.classList.add("active");
		projectDrawer.setAttribute("aria-hidden", "false");
		projectDrawer.inert = false;
		releaseDrawer = holdFocus(projectDrawer);
		lenis.stop();
		document.body.style.overflow = "hidden";
	}

	function closeDrawer() {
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

	// Hovering a tab pulls its card out of the stack until the pointer leaves it or the page scrolls.
	// A tab scrolling under a resting cursor also fires pointerenter, so ignore those.
	let lastScroll = 0;
	const unpeek = () =>
		document.querySelector(".project-card.is-peek")?.classList.remove("is-peek");
	window.addEventListener(
		"scroll",
		() => {
			lastScroll = performance.now();
			unpeek();
		},
		{ passive: true },
	);

	projects.forEach((card) => {
		card.querySelector(".project-card__tab")?.addEventListener("pointerenter", () => {
			if (performance.now() - lastScroll < 200) return;
			unpeek();
			card.classList.add("is-peek");
		});
		card.addEventListener("pointerleave", () => card.classList.remove("is-peek"));
		const tech = card.querySelector(".project-card__tech");
		if (tech && card.dataset.tech) {
			tech.innerHTML = card.dataset.tech
				.split(", ")
				.map((t) => `<li>${t}</li>`)
				.join("");
		}
		card.addEventListener("click", (e) => {
			e.preventDefault();
			openDrawer(card);
		});
	});

	drawerBackdrop.addEventListener("click", closeDrawer);
	drawerClose.addEventListener("click", closeDrawer);
	document.addEventListener("keydown", (e) => {
		if (e.key === "Escape" && projectDrawer.classList.contains("active"))
			closeDrawer();
	});
});

/*=============== TECH STACK ===============*/
function setupStack(stack, projects, openDrawer) {
	const template = document.getElementById("stack-projects");
	const cards = [...stack.children];
	const building = document.getElementById("building");
	const buildingTools = [...building.querySelectorAll(".building__tech span")];

	const rows = document.createElement("div");
	rows.setAttribute("role", "tablist");
	rows.setAttribute("aria-label", "Technology categories");
	rows.setAttribute("aria-orientation", "vertical");
	rows.style.setProperty("--count", cards.length);
	const preview = document.createElement("div");
	preview.className = "stack__preview";
	stack.append(rows, preview);
	let hoverTimer;

	for (const [index, card] of cards.entries()) {
		const tab = document.createElement("button");
		tab.type = "button";
		tab.id = `category-${index}`;
		tab.className = "stack__card";
		tab.setAttribute("role", "tab");
		const headline = card.querySelector(".stack__headline");
		for (const source of [card.querySelector(".stack__label"), headline]) {
			const span = document.createElement("span");
			span.className = source.className;
			span.textContent = source.textContent;
			tab.append(span);
		}
		headline.remove();
		rows.append(tab);

		card.id = `tools-${index}`;
		card.setAttribute("role", "tabpanel");
		card.setAttribute("aria-labelledby", tab.id);
		tab.setAttribute("aria-controls", card.id);
		card.className = "stack__tools";
		preview.append(card);
		const panel = template.content.firstElementChild.cloneNode(true);
		const back = panel.querySelector("button");

		function select() {
			clearTimeout(hoverTimer);
			if (panel.isConnected) {
				panel.remove();
				card.querySelector('[aria-expanded="true"]').setAttribute("aria-expanded", "false");
			}
			rows.style.setProperty("--position", index);
			for (const button of rows.children) {
				button.setAttribute("aria-selected", String(button === tab));
				button.tabIndex = button === tab ? 0 : -1;
			}
			for (const list of cards) list.inert = list !== card;
		}

		tab.onclick = select;
		tab.onfocus = select;
		tab.onpointerenter = (event) => {
			if (event.pointerType === "mouse" && !preview.querySelector(":focus-visible")) {
				hoverTimer = setTimeout(select, 55);
			}
		};
		tab.onpointerleave = () => clearTimeout(hoverTimer);
		tab.onkeydown = (event) => {
			const tabs = [...rows.children];
			const i = tabs.indexOf(tab);
			const next = {
				ArrowDown: (i + 1) % tabs.length,
				ArrowUp: (i + tabs.length - 1) % tabs.length,
				Home: 0,
				End: tabs.length - 1,
			};
			if (!Object.hasOwn(next, event.key)) return;
			event.preventDefault();
			tabs[next[event.key]].focus();
		};
		card.onkeydown = (event) => {
			if (event.key === "Escape" && panel.isConnected) back.click();
		};

		for (const item of card.querySelectorAll(".stack__chips li")) {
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

	rows.firstElementChild.click();
}

/*=============== GREYFALL SCREENSHOTS ===============*/
const shots = document.getElementById("greyfall-shots");
if (shots) {
	const gallery = shots.closest(".building__gallery");
	const mount = gallery.parentElement;
	const viewer = document.querySelector(".building__viewer");
	const controls = gallery.querySelector(".building__controls");
	const [previous, next, expand] = controls.querySelectorAll("button");
	const caption = controls.querySelector('[role="status"]');
	const strip = gallery.querySelector(".building__thumbs");
	const slides = [...shots.children];
	let active = 0;

	const select = (index) => {
		active = index;
		caption.textContent = slides[index].querySelector("strong").textContent;
		viewer.querySelector("a").href = slides[index].querySelector("img").dataset.full;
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
		const image = slide.querySelector("img").cloneNode();
		image.alt = "";
		thumb.append(image);
		thumb.onclick = () => show(index);
		strip.append(thumb);
	});

	controls.hidden = false;
	select(0);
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
	const reposEl = document.getElementById("githubRepos");
	if (!statsEl || !reposEl) return;

	const cat = document.querySelector(".github__cat");
	const image = cat.querySelector("img");
	const speech = document.createElement("output");
	speech.className = "github__speech";
	cat.after(speech);

	const book = cat.closest(".github__grid");
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	let frame;
	let speaking;
	let pointer;
	function climb() {
		frame = null;
		const rect = book.getBoundingClientRect();
		const progress = reduced.matches ? 0 : Math.max(0, Math.min(1, (210 - rect.top) / 140));
		// Round the corner before descending, so the cat never crosses the page.
		const turn = Math.min(1, progress * 2);
		const width = cat.offsetWidth;
		const room = Math.max(18, document.documentElement.clientWidth - rect.right - 4);
		const scale = Math.min(1, room / (width * 0.32));
		const follow = pointer && !reduced.matches;
		const inset = width / 2 + 8;
		const x = follow ? rect.right - pointer.x : width * 0.85;
		const perch = Math.max(inset, Math.min(rect.width - inset, x));
		let target = follow ? pointer.y : innerHeight * 0.32;
		if (speaking?.matches(".github__repo")) {
			const row = speaking.getBoundingClientRect();
			target = row.top > innerHeight / 2 ? row.top - 70 : row.bottom + 70;
			if (follow) target += (pointer.y - row.top - row.height / 2) * 0.4;
		}
		const height = Math.min(rect.height - 60, Math.max(70, target - rect.top));
		book.style.setProperty("--perch", `${perch}px`);
		book.classList.toggle("cat-left", perch > rect.width / 2);
		book.style.setProperty("--turn", turn);
		book.style.setProperty("--climb", `${Math.max(0, progress * 2 - 1) * height}px`);
		book.style.setProperty("--scale", 1 - turn * (1 - scale));
		book.classList.toggle("on-side", turn === 1);
	}

	function scheduleClimb() {
		frame ??= requestAnimationFrame(climb);
	}

	book.addEventListener("pointermove", event => {
		if (event.pointerType === "touch" || reduced.matches || cat.contains(event.target) || image.src.endsWith("#nap")) return;
		pointer = { x: event.clientX, y: event.clientY };
		scheduleClimb();
	});
	book.addEventListener("pointerleave", () => {
		pointer = null;
	});
	statsEl.addEventListener("pointerover", event => {
		if (event.pointerType === "touch") return;
		const day = event.target.closest(".gh-cell");
		if (day || (!event.target.closest(".gh-heat") && speaking?.matches(".gh-cell"))) speak(day);
	});
	statsEl.addEventListener("pointerleave", () => {
		if (speaking?.matches(".gh-cell")) speak(null);
	});

	new IntersectionObserver(([entry]) => {
		if (entry.isIntersecting) {
			window.addEventListener("scroll", scheduleClimb);
			scheduleClimb();
		} else {
			window.removeEventListener("scroll", scheduleClimb);
		}
	}).observe(book);
	new ResizeObserver(scheduleClimb).observe(book);
	window.addEventListener("resize", scheduleClimb);
	reduced.addEventListener("change", scheduleClimb);

	let reaction;
	function speak(link) {
		if (image.src.endsWith("#nap") || speaking === link) return;
		speaking = link;
		speech.textContent = link?.dataset.comment || "";
		const look = link?.dataset.look;
		const src = new URL(image.src);
		if (look || src.hash) {
			src.hash = look || "";
			image.src = src.href;
			reaction?.cancel();
			if (look && !reduced.matches) {
				reaction = image.animate([
					{ transform: "translateY(0)" },
					{ transform: "translateY(18%) scaleY(0.68)", offset: 0.3 },
					{ transform: "translateY(-3%) scaleY(1.05)", offset: 0.72 },
					{ transform: "translateY(0)" },
				], { duration: 340, easing: "ease-in-out" });
			}
		}
		scheduleClimb();
	}

	document.addEventListener("keydown", event => {
		if (event.key === "Escape") speak(null);
	});

	cat.addEventListener("click", () => {
		speak(null);
		const src = new URL(image.src);
		src.hash = src.hash ? "" : "nap";
		image.src = src.href;
		cat.title = src.hash ? "Wake the cat" : "Let the cat nap";
	});

	// The portfolio repo + auto-generated profile repo are excluded. Everything
	// rendered here comes from PUBLIC GitHub data only - no private work leaks in.
	const EXCLUDED = new Set(["nauqh", "nauqh.github.io"]);
	const MONTHS = [
		"Jan",
		"Feb",
		"Mar",
		"Apr",
		"May",
		"Jun",
		"Jul",
		"Aug",
		"Sep",
		"Oct",
		"Nov",
		"Dec",
	];
	const LEVEL_COLORS = [
		"#EDE9FE",
		"#C4B5FD",
		"#A78BFA",
		"#8B5CF6",
		"#6D28D9",
	];
	const LANG_COLORS = {
		Python: "#3572A5",
		TypeScript: "#3178c6",
		JavaScript: "#f1e05a",
		CSS: "#563d7c",
		HTML: "#e34c26",
		Java: "#b07219",
		"C++": "#f34b7d",
		C: "#555555",
		Shell: "#89e051",
		Dockerfile: "#384d54",
		"Jupyter Notebook": "#DA5B0B",
		R: "#198CE7",
		Go: "#00ADD8",
		Rust: "#dea584",
		Swift: "#F05138",
		Kotlin: "#A97BFF",
		Vue: "#41b883",
		Svelte: "#ff3e00",
	};

	statsEl.innerHTML = '<p class="github__loading">Pulling GitHub data…</p>';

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
	function langColor(lang) {
		return LANG_COLORS[lang] || "#8B5CF6";
	}
	function parseDate(s) {
		const [y, m, d] = s.split("-").map(Number);
		return new Date(y, m - 1, d);
	}
	function dayCol(d) {
		return (d.getDay() + 6) % 7;
	} // Mon = 0 … Sun = 6
	function formatDate(iso) {
		if (!iso) return "";
		const diff = Date.now() - new Date(iso).getTime();
		const days = Math.floor(diff / 86400000);
		if (days < 1) return "today";
		if (days < 30) return `${days}d ago`;
		if (days < 365) return `${Math.floor(days / 30)}mo ago`;
		return `${Math.floor(days / 365)}y ago`;
	}

	function buildHeatmap(contributions) {
		const weeks = [];
		for (const day of contributions) {
			const date = parseDate(day.date);
			const row = dayCol(date);
			if (!weeks.length || row === 0) weeks.push([]);
			weeks.at(-1).push({ date, row, day });
		}

		const half = Math.ceil(weeks.length / 2);
		const columns = weeks.map((week, i) => {
			const first = week[0].date;
			const month = first.getDate() <= 7 && week[0].row === 0
				? MONTHS[first.getMonth()] : "";
			const cells = week.map(({ date, row, day }) => {
				const label = `${date.getDate()} ${MONTHS[date.getMonth()]} ${date.getFullYear()}: ${day.count} contribution${day.count === 1 ? "" : "s"}`;
				return `<span class="gh-cell" data-comment="${escapeHtml(label)}" style="grid-row:${row + 2};background:${LEVEL_COLORS[day.level]}"></span>`;
			}).join("");
			return `<div class="gh-week${i < half && i >= half - 2 ? " gh-week--edge" : ""}">
				<span class="gh-month">${month}</span>${cells}
			</div>`;
		}).join("");
		const axis = `<div class="gh-axis"><span>Mon</span><span>Wed</span><span>Fri</span></div>`;
		return `<div class="gh-heat" aria-hidden="true" style="--half:${half}">
			${axis}${columns}${axis}
		</div>`;
	}

	function computeStats(contributions) {
		let total = 0,
			active = 0,
			longest = 0,
			run = 0;
		for (const c of contributions) {
			if (c.count > 0) {
				active++;
				total += c.count;
				run++;
				if (run > longest) longest = run;
			} else run = 0;
		}
		let current = 0;
		for (let i = contributions.length - 1; i >= 0; i--) {
			if (contributions[i].count > 0) current++;
			else break;
		}
		return { total, active, longest, current };
	}

	function renderStats(contributions) {
		const s = computeStats(contributions);
		statsEl.innerHTML = `
			<div class="gh-stats">
				<div><strong>${s.total.toLocaleString()}</strong> contributions in the past year</div>
				<a href="${GITHUB_URL}" target="_blank" rel="noopener">@${USERNAME} <span aria-hidden="true">↗</span></a>
			</div>
			${buildHeatmap(contributions)}
			<div class="gh-legend">
				less
				${LEVEL_COLORS.map(c => `<span style="background:${c}"></span>`).join("")}
				more
			</div>
			<div class="gh-streaks">
				<div><strong>${s.active}</strong> active days</div>
				<div><strong>${s.longest}d</strong> longest streak</div>
				<div><strong>${s.current}d</strong> current streak</div>
			</div>`;
	}

	function renderRepos(repos) {
		const summaries = new Map([
			["greyfall", "An action RPG built with Phaser."],
			["fb-agent", "Drafts Facebook posts for an editor to review and schedule."],
			["alfred", "A Discord bot for sharing a music queue with friends."],
		]);
		const comments = new Map([
			["greyfall", "I’d rest at the bonfire before exploring Aurum."],
			["fb-agent", "I draft Facebook posts. An editor checks them before they go live."],
			["alfred", "My turn to pick a song for the Discord queue."],
			["developer-portfolios", "Looking for portfolio ideas? I’d start here."],
			["ti", "Stuck on a lesson? Ask T.i. in Discord."],
		]);
		reposEl.innerHTML = repos.map(r => {
			const description = r.description || summaries.get(r.name);
			return `
			<a class="github__repo" href="${GITHUB_URL}/${encodeURIComponent(r.name)}" target="_blank" rel="noopener"
				data-look="${comments.has(r.name) ? r.name : "curious"}"
				data-comment="${escapeHtml(comments.get(r.name) || `Let’s peek inside ${r.name}. Last push: ${formatDate(r.pushed_at)}.`)}">
				<svg class="github__folder" viewBox="0 0 44 36" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
					<path fill="var(--folder)" d="M3 32V4q0-2 2-2h11l5 5h17q2 0 2 2v23z"/>
					<path class="github__paper" fill="white" d="M7 30V10h28v20z"/>
					<path fill="var(--folder)" d="M3 33 1 15h42l-3 18z"/>
				</svg>
				<div class="github__repo-info">
					<strong>${escapeHtml(r.name)}</strong>
					${r.stargazers_count ? `<span>★ ${Number(r.stargazers_count)}</span>` : ""}
					${r.forks_count ? `<span>${Number(r.forks_count)} ${r.forks_count === 1 ? "fork" : "forks"}</span>` : ""}
					${description ? `<p>${escapeHtml(description)}</p>` : ""}
				</div>
				<span class="github__language">${r.language ? `<span style="background:${langColor(r.language)}"></span>${escapeHtml(r.language)}` : ""}</span>
				<span class="github__updated">${formatDate(r.pushed_at)}</span>
				<span class="github__repo-arrow" aria-hidden="true">↗</span>
			</a>`;
		}).join("");

		for (const link of reposEl.querySelectorAll("a")) {
			link.addEventListener("pointerenter", event => {
				if (event.pointerType !== "touch") speak(link);
			});
			link.addEventListener("pointerleave", event => {
				if (!reposEl.contains(event.relatedTarget)) speak(reposEl.querySelector(":focus-visible"));
			});
			link.addEventListener("focus", () => {
				if (link.matches(":focus-visible")) speak(link);
			});
			link.addEventListener("blur", () => speak(null));
		}
	}

	const CACHE_KEY = "gh-panel-cache-v1";
	const CACHE_TTL = 60 * 60 * 1000; // 1h - avoids re-hitting the GitHub API on every page load

	function readCache() {
		try {
			const parsed = JSON.parse(localStorage.getItem(CACHE_KEY));
			if (!parsed || !parsed.contributions || !parsed.repos) return null;
			return parsed;
		} catch {
			return null;
		}
	}

	function writeCache(contributions, repos) {
		try {
			localStorage.setItem(
				CACHE_KEY,
				JSON.stringify({ contributions, repos, savedAt: Date.now() }),
			);
		} catch {
			// storage unavailable/full - caching is a nice-to-have, skip silently
		}
	}

	function renderFrom(contributions, repos) {
		renderStats(contributions);
		renderRepos(
			[...repos]
				.sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
				.slice(0, 4),
		);
	}

	async function load() {
		const cached = readCache();
		if (cached && Date.now() - cached.savedAt < CACHE_TTL) {
			renderFrom(cached.contributions, cached.repos);
			return;
		}

		try {
			const [contribRes, reposRes] = await Promise.all([
				fetch(
					`https://github-contributions-api.jogruber.de/v4/${USERNAME}?y=last`,
				),
				fetch(
					`https://api.github.com/users/${USERNAME}/repos?sort=pushed&per_page=100&type=public`,
				),
			]);
			if (!contribRes.ok || !reposRes.ok)
				throw new Error("GitHub API error");
			const contrib = await contribRes.json();
			const repos = (await reposRes.json()).filter(
				(r) => r && !EXCLUDED.has(r.name),
			);
			if (!contrib.contributions || !contrib.contributions.length)
				throw new Error("no contributions");

			writeCache(contrib.contributions, repos);
			renderFrom(contrib.contributions, repos);
		} catch (err) {
			if (cached) {
				renderFrom(cached.contributions, cached.repos);
				return;
			}
			statsEl.textContent = "GitHub activity is unavailable right now.";
			reposEl.innerHTML = "";
		}
	}

	load();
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
