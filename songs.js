// Plays songs of the decade being read, after the reader puts the needle down.
// The songs are the list at the end of the page, so every one that can be heard is also credited there.
const LOUD = 0.7;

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
	let settle = 0;
	let fading = 0;

	function fade(to, then) {
		clearInterval(fading);
		const from = audio.volume;
		const began = performance.now();
		fading = setInterval(() => {
			const k = Math.min(1, (performance.now() - began) / 500);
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
	}

	// Always the next song of the decade, so none is heard twice before the others had their turn
	function start() {
		const all = songs.get(wanted);
		playing = wanted;
		turn[wanted] = (turn[wanted] ?? -1) + 1;
		const song = all[turn[wanted] % all.length];
		credit(song);
		clearInterval(fading);
		audio.volume = 0;
		audio.src = song.dataset.preview;
		play();
	}

	function play() {
		audio.play().then(
			() => {
				failed = 0;
				if (on && wanted === playing) fade(LOUD); // otherwise the next song is already on its way
			},
			(error) => error.name === "NotAllowedError" && turnTo(false)
		);
	}

	function turnTo(state) {
		on = state;
		button.setAttribute("aria-pressed", on);
		player.classList.toggle("is-playing", on);
		clearTimeout(settle);
		if (on) start();
		else fade(0, () => audio.pause());
	}

	// At the top of the page the record says what it is for
	const invite = () => player.classList.toggle("is-first", scrollY < innerHeight / 2);
	addEventListener("scroll", invite, { passive: true });
	invite();

	button.addEventListener("click", () => {
		failed = 0;
		turnTo(!on);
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
		// Waits until the reader stays. A text about no decade leaves the song on.
		choose(decade) {
			if (!songs.has(decade) || decade === wanted) return;
			wanted = decade;
			clearTimeout(settle);
			settle = setTimeout(() => {
				if (!on) return;
				if (wanted === playing) fade(LOUD);
				else fade(0, start);
			}, 500);
		},
	};
}
