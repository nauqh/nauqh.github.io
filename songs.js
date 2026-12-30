// Plays songs of the decade being read, after the reader presses play.
// The songs are the list at the end of the page, so every one that can be heard is also credited there.
const LOUD = 0.7;
const HEARD = 10; // the seconds a song gets at least, because a reader passes a decade in fewer
const NAMED = 7000; // the milliseconds a new song shows its name
const AWAY = 2; // the seconds a song takes to fade out

export function createPlayer(player, list) {
	const button = player.querySelector(".record");
	const songs = new Map();
	for (const item of list.querySelectorAll("[data-preview]")) {
		const { decade } = item.dataset;
		songs.set(decade, [...(songs.get(decade) ?? []), item]);
	}
	const turn = {}; // how many songs of each decade have had their turn
	const audio = new Audio();
	let on = false;
	let wanted = songs.keys().next().value;
	let playing = null;
	let failed = 0;
	let leaving = false;
	let fading = 0;

	function fade(to, seconds, then) {
		clearInterval(fading);
		const from = audio.volume;
		const began = performance.now();
		fading = setInterval(() => {
			const k = Math.min(1, (performance.now() - began) / 1000 / seconds);
			audio.volume = from + (to - from) * k;
			if (k < 1) return;
			clearInterval(fading);
			then?.();
		}, 30);
	}

	function credit(song) {
		const link = song.querySelector("a");
		player.querySelector(".credits-title").textContent = link.textContent;
		player.querySelector(".credits-artist").textContent = `${song.dataset.artist}, ${song.dataset.year}`;
		player.querySelector(".record img").src = song.dataset.cover;
		const credits = player.querySelector(".credits");
		credits.setAttribute("href", link.href);
		credits.setAttribute("aria-label", `${link.textContent}, ${song.dataset.artist}, on Apple Music`);
		// A long title is set smaller, so that it goes around only once
		const text = credits.querySelector("text");
		text.style.fontSize = "";
		const { fontSize } = getComputedStyle(text);
		text.style.fontSize = `${parseFloat(fontSize) * Math.min(1, 285 / text.getComputedTextLength())}px`;
		const shown = { opacity: 1, visibility: "visible" };
		credits.animate([{ opacity: 0, visibility: "visible" }, { ...shown, offset: 0.08 }, { ...shown, offset: 0.92 }, { opacity: 0, visibility: "visible" }], NAMED);
	}

	// Always the next song of the decade, so none is heard twice before the others had their turn
	function start() {
		const all = songs.get(wanted);
		playing = wanted;
		leaving = false;
		turn[wanted] = (turn[wanted] ?? -1) + 1;
		const song = all[turn[wanted] % all.length];
		credit(song);
		clearInterval(fading);
		audio.volume = 0;
		audio.src = song.dataset.preview;
		play();
	}

	// The next song is of the decade that is being read when this one is gone
	function leave(seconds) {
		if (!on || leaving) return;
		leaving = true;
		fade(0, seconds, start);
	}

	function play() {
		if (document.hidden) return; // it plays when the reader is back
		audio.play().then(
			() => {
				failed = 0;
				if (on && !leaving) fade(LOUD, 1);
			},
			(error) => error.name === "NotAllowedError" && turnTo(false)
		);
	}

	function turnTo(state) {
		on = state;
		button.setAttribute("aria-pressed", on);
		player.classList.toggle("is-playing", on);
		if (on) start();
		else fade(0, 0.5, () => audio.pause());
	}

	const invite = () => player.classList.toggle("is-first", scrollY < innerHeight / 20);
	addEventListener("scroll", invite, { passive: true });
	invite();

	button.addEventListener("click", () => {
		failed = 0;
		turnTo(!on);
	});
	// The previews stop at full volume, so a song also leaves before its own end
	audio.addEventListener("timeupdate", () => {
		if (audio.currentTime > (wanted === playing ? audio.duration - AWAY : HEARD)) leave(AWAY);
	});
	audio.addEventListener("ended", () => on && start());
	audio.addEventListener("error", () => {
		if (!on) return;
		if (++failed < 5) start();
		else turnTo(false);
	});
	document.addEventListener("visibilitychange", () => {
		if (!on) return;
		if (document.hidden) audio.pause();
		else play();
	});
	// A click into the Spotify playlist: two songs at once is noise
	addEventListener("blur", () => setTimeout(() => on && document.activeElement?.matches("iframe") && turnTo(false)));

	return {
		// A text about no decade leaves the song on. Scrolling waits for the song, a click does not.
		choose(decade, atOnce) {
			if (!songs.has(decade)) return;
			wanted = decade;
			if (atOnce && wanted !== playing) leave(0.5);
		},
	};
}
