// Title previews: resting the pointer on a title card shows a panel with the
// backdrop, runtime, rating, genres and overview. Play opens the title the same
// way clicking the card does. Mouse only; touch and keyboard use the card.
(() => {
    "use strict";
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    // The same public TMDB key the rest of OPwatch uses.
    const TMDB = "https://api.themoviedb.org/3";
    const KEY = "54e00466a09676df57ba51c4ca30b1a6";
    const cache = new Map();
    const panel = document.createElement("div");
    panel.className = "title-preview";
    panel.inert = true;
    document.body.append(panel);
    let card = null, showTimer = 0, hideTimer = 0, version = 0;

    const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
    const runtime = minutes => [Math.floor(minutes / 60) && `${Math.floor(minutes / 60)}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(" ");

    function details(type, id) {
        const key = `${type}:${id}`;
        if (!cache.has(key)) {
            cache.set(key, fetch(`${TMDB}/${type}/${id}?api_key=${KEY}&language=en-US`)
                .then(r => r.ok ? r.json() : Promise.reject(r.status))
                .catch(() => { cache.delete(key); return null; }));
        }
        return cache.get(key);
    }

    // Resolve once the image can paint, or give up after a short wait.
    function ready(src) {
        if (!src) return Promise.resolve();
        const img = new Image();
        img.src = src;
        return Promise.race([img.decode().catch(() => {}), new Promise(r => setTimeout(r, 900))]);
    }

    const artFor = (target, media) => media?.backdrop_path ? `https://image.tmdb.org/t/p/w780${media.backdrop_path}`
        : target.querySelector("img")?.src || "";

    function place(target) {
        const r = target.getBoundingClientRect();
        const width = panel.offsetWidth || 340, height = panel.offsetHeight || 360;
        const left = Math.min(Math.max(12, r.left + r.width / 2 - width / 2), innerWidth - width - 12);
        let top = r.top - 24;
        if (top + height > innerHeight - 12) top = innerHeight - height - 12;
        panel.style.left = `${left}px`;
        panel.style.top = `${Math.max(12, top)}px`;
    }

    function render(target, media) {
        const type = target.dataset.type;
        const title = media?.title || media?.name || target.title || target.querySelector("strong")?.textContent || "";
        const date = media?.release_date || media?.first_air_date || "";
        const length = type === "tv"
            ? (media?.number_of_seasons ? `${media.number_of_seasons} season${media.number_of_seasons === 1 ? "" : "s"}` : "")
            : runtime(media?.runtime);
        const rating = media?.vote_average > 0 ? `★ ${media.vote_average.toFixed(1)}` : "";
        const art = artFor(target, media);
        panel.innerHTML = `
            <div class="title-preview-art">${art ? `<img src="${escape(art)}" alt="">` : ""}</div>
            <div class="title-preview-body">
                <h3>${escape(title)}</h3>
                <div class="title-preview-meta">
                    ${rating ? `<b>${escape(rating)}</b>` : ""}
                    <span>${type === "tv" ? "TV Show" : "Movie"}</span>
                    ${date ? `<span>${escape(date.slice(0, 4))}</span>` : ""}
                    ${length ? `<span>${escape(length)}</span>` : ""}
                </div>
                ${media?.genres?.length ? `<div class="title-preview-genres">${media.genres.slice(0, 3).map(g => `<span>${escape(g.name)}</span>`).join("")}</div>` : ""}
                <p class="title-preview-overview">${escape(media?.overview || "No description available.")}</p>
                <div class="title-preview-actions"><button type="button" class="primary-button" data-preview-play><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3L21 12 5 21Z"/></svg>Play</button></div>
            </div>`;
    }

    // Open only when the details and backdrop are ready, so nothing swaps
    // after the panel appears. Position changes use transform, never top/left.
    async function show(target) {
        const run = ++version;
        const media = await details(target.dataset.type, target.dataset.id);
        await ready(artFor(target, media));
        if (run !== version || !target.isConnected) return;
        card = target;
        panel.inert = false;
        const before = panel.classList.contains("is-open") ? panel.getBoundingClientRect() : null;
        render(target, media);
        place(target);
        panel.classList.add("is-open");
        if (before && panel.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
            panel.getAnimations().forEach(animation => animation.cancel());
            const after = panel.getBoundingClientRect();
            const offset = `translate(${before.left - after.left}px, ${before.top - after.top}px)`;
            panel.animate([{ transform: offset }, { transform: "none" }], { duration: 160, easing: "ease-out" });
        }
    }

    function hide() {
        clearTimeout(showTimer);
        clearTimeout(hideTimer);
        version++;
        card = null;
        panel.inert = true;
        panel.classList.remove("is-open");
    }

    document.addEventListener("mouseover", event => {
        const target = event.target.closest(".recommendation-card");
        if (target && target.contains(event.relatedTarget)) return;
        version++;
        if (panel.contains(event.target) || (target && target === card)) {
            clearTimeout(showTimer);
            clearTimeout(hideTimer);
            return;
        }
        if (!target || !target.dataset.id) return;
        // The custom preview replaces the delayed native tooltip.
        target.removeAttribute("title");
        clearTimeout(showTimer);
        clearTimeout(hideTimer);
        showTimer = setTimeout(() => show(target), panel.classList.contains("is-open") ? 90 : 320);
    });
    document.addEventListener("mouseout", event => {
        const from = event.target.closest(".recommendation-card, .title-preview");
        if (!from || from.contains(event.relatedTarget)) return;
        if (event.relatedTarget?.closest?.(".title-preview") || (card && event.relatedTarget?.closest?.(".recommendation-card") === card)) return;
        version++;
        clearTimeout(showTimer);
        hideTimer = setTimeout(hide, 160);
    });
    panel.addEventListener("click", event => {
        if (!event.target.closest("[data-preview-play]") || !card) return;
        const target = card;
        hide();
        target.click();
    });
    addEventListener("resize", hide);
    addEventListener("scroll", event => {
        if (event.target !== panel) hide();
    }, { passive: true, capture: true });
    addEventListener("keydown", event => { if (event.key === "Escape") hide(); });
})();
