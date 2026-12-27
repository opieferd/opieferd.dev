(function (root) {
    "use strict";

    const key = item => `${item.media_type || item.type}:${item.id}`;
    const iso = date => date.toISOString().slice(0, 10);
    const today = iso(new Date());
    const mediaDate = item => item.release_date || item.first_air_date;

    function recent(type) {
        const field = type === "tv" ? "first_air_date" : "primary_release_date";
        const since = iso(new Date(Date.now() - 90 * 86400000));
        return `discover/${type}?${field}.gte=${since}&${field}.lte=${today}&sort_by=popularity.desc`;
    }

    function catalogPath(type, filter) {
        if (filter === "new") return recent(type);
        if (filter === "short") return `discover/movie?with_runtime.gte=40&with_runtime.lte=89&primary_release_date.lte=${today}&vote_count.gte=50`;
        if (filter === "anime") return "discover/tv?with_genres=16&with_original_language=ja";
        if (filter.startsWith("genre:")) return `discover/${type}?with_genres=${filter.slice(6)}`;
        if (filter === "trending") return `trending/${type}/week`;
        return `${type}/${filter === "top_rated" ? "top_rated" : "popular"}`;
    }

    function eligible(item) {
        return ["movie", "tv"].includes(item.media_type) && Number.isSafeInteger(item.id) && item.id > 0
            && !item.adult && (item.title || item.name) && mediaDate(item) && mediaDate(item) <= today;
    }

    function take(items, used, limit) {
        const picks = [];
        for (const item of items) {
            if (!eligible(item) || used.has(key(item))) continue;
            used.add(key(item));
            picks.push(item);
            if (picks.length === limit) break;
        }
        return picks;
    }

    // Give multiple sources a turn near the front. Agreement across recent
    // titles boosts a pick, while a long list from one title can't fill the row.
    function rank(groups) {
        const scores = new Map();
        groups.forEach((items, source) => {
            const unique = take(items, new Set(), 20);
            unique.forEach((item, index) => {
                const entry = scores.get(key(item)) || { item, score: 0 };
                entry.score += 1 / (5 + index + source * 0.75);
                scores.set(key(item), entry);
            });
        });
        return [...scores.values()].sort((a, b) => b.score - a.score).map(entry => entry.item);
    }

    function collections(type) {
        const movies = [
            ["Movies under 90 minutes", "movie", "short"],
            ["Top-rated movies", "movie", "top_rated"],
            ["Action movies", "movie", "genre:28"]
        ];
        const shows = [
            ["Anime series", "tv", "anime"],
            ["Top-rated TV shows", "tv", "top_rated"],
            ["TV comedies", "tv", "genre:35"]
        ];
        if (type) return [
            ["New releases", type, "new"],
            ["Popular right now", type, "popular"],
            ...(type === "tv" ? shows : movies)
        ];
        return [
            ["New movies", "movie", "new"],
            ["New TV shows", "tv", "new"],
            movies[0], shows[0], movies[1], shows[2]
        ];
    }

    function create({ page, request, filter, card, play, escape, title }) {
        const top = document.getElementById("top-picks");
        const more = document.getElementById("more-picks");
        const hero = document.getElementById("spotlight");
        const status = document.getElementById("feed-message");
        const type = page === "movies" ? "movie" : page === "tv" ? "tv" : null;
        const types = type ? [type] : ["movie", "tv"];
        const cache = new Map();
        let version = 0;
        let signature;
        let observer;

        async function source(path, kind) {
            if (!cache.has(path)) {
                const promise = request(path, kind).catch(() => {
                    cache.delete(path);
                    return [];
                });
                cache.set(path, promise);
            }
            return (await cache.get(path)).filter(item => eligible(item) && item.poster_path);
        }

        function addRow(parent, label, items, href) {
            if (!items.length) return;
            const section = document.createElement("section");
            section.className = "recommendation-section";
            section.setAttribute("aria-label", label);
            section.innerHTML = `<div class="section-heading">
                <h2>${escape(label)}</h2>
                <div class="download-actions-content">
                    ${href ? `<a class="text-button" href="${escape(href)}">View all</a>`
                        : '<button type="button" class="text-button" aria-expanded="false">Show all</button>'}
                    <button type="button" class="arrow" data-step="-1" aria-label="Previous titles in ${escape(label)}"></button>
                    <button type="button" class="arrow" data-step="1" aria-label="Next titles in ${escape(label)}"></button>
                </div></div>
                <div class="recommendation-grid">${items.map(item => card(item)).join("")}</div>`;
            const grid = section.lastElementChild;
            grid.onclick = event => {
                const button = event.target.closest(".recommendation-card");
                if (button) play(Number(button.dataset.id), button.dataset.type);
            };
            const arrows = section.querySelectorAll("[data-step]");
            const syncArrows = () => {
                const fits = grid.scrollWidth <= grid.clientWidth + 1;
                arrows.forEach(arrow => { arrow.hidden = fits; });
            };
            if ("ResizeObserver" in root) new ResizeObserver(syncArrows).observe(grid);
            arrows.forEach(arrow => {
                arrow.hidden = items.length < 2;
                arrow.onclick = () => {
                    const step = Number(arrow.dataset.step);
                    const end = grid.scrollWidth - grid.clientWidth;
                    const offset = grid.scrollLeft + step * grid.clientWidth * 0.9;
                    const left = step > 0 && grid.scrollLeft >= end - 1 ? 0
                        : step < 0 && grid.scrollLeft < 1 ? end : offset;
                    grid.scrollTo({ left, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
                };
            });
            const toggle = section.querySelector("[aria-expanded]");
            if (toggle) toggle.onclick = () => {
                const expand = grid.classList.contains("recommendation-grid");
                grid.className = expand ? "media-display-grid" : "recommendation-grid";
                syncArrows();
                toggle.setAttribute("aria-expanded", String(expand));
                toggle.textContent = expand ? "Show less" : "Show all";
            };
            parent.append(section);
        }

        function showFeature(items, reasonFor) {
            let index = 0;
            let artVersion = 0;
            hero.hidden = false;
            hero.innerHTML = `<div class="feature-art"></div>
                <div class="feature-content">
                    <div class="feature-copy" aria-live="polite" aria-atomic="true">
                        <p class="feature-kicker">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M2 18L10 10 14 14 22 5 M15 5H22V12"/></svg>
                            <span id="feature-reason"></span>
                        </p>
                        <h1></h1>
                        <p id="feature-meta"></p>
                        <p id="feature-overview"></p>
                    </div>
                    <div class="feature-actions">
                        <button type="button" class="primary-button" id="feature-play">
                            <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3.8Q5 1.4 7.2 2.7L21 11q1.7 1 0 2L7.2 21.3Q5 22.6 5 20.2Z"/></svg>Play
                        </button>
                        <button type="button" class="secondary-button" id="feature-save">
                            <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 4V20M4 12H20"/></svg>My List
                        </button>
                    </div>
                    <span id="feature-status" role="status"></span>
                </div>
                <div class="feature-controls" role="group" aria-label="Featured titles">
                    <button type="button" class="arrow" id="feature-prev" aria-label="Previous pick"></button>
                    ${items.map((item, i) => `<button type="button" class="feature-dot" aria-label="Show ${escape(title(item))}" data-pick="${i}"></button>`).join("")}
                    <button type="button" class="arrow" id="feature-next" aria-label="Next pick"></button>
                </div>`;
            const find = selector => hero.querySelector(selector);
            const save = find("#feature-save");
            const controls = find(".feature-controls");
            const dots = controls.querySelectorAll("[data-pick]");
            controls.hidden = items.length < 2;

            // Keep the existing frame while the next one decodes. A late
            // image must never replace a newer selection.
            async function changeArt(item) {
                const frame = find(".feature-art");
                const run = ++artVersion;
                const image = new Image();
                image.alt = "";
                image.fetchPriority = "high";
                let path = item.backdrop_path || item.poster_path;
                if (!item.backdrop_path) image.className = "is-poster";
                if (path) {
                    const size = item.backdrop_path ? "w1280" : "w500";
                    image.src = "https://image.tmdb.org/t/p/" + size + path;
                    try { await image.decode(); } catch { path = null; }
                }
                if (run !== artVersion || !frame.isConnected) return;
                if (!path) return frame.replaceChildren();
                const previous = frame.lastElementChild;
                frame.append(image);
                if (previous) setTimeout(() => previous.remove(), 300);
            }

            function update() {
                const item = items[index];
                changeArt(item);
                dots.forEach((dot, i) => dot.setAttribute("aria-pressed", String(i === index)));
                find("#feature-reason").textContent = reasonFor(item);
                find("h1").textContent = title(item);
                find("h1").classList.toggle("long-title", title(item).length > 26);
                const meta = find("#feature-meta");
                meta.textContent = [mediaDate(item).slice(0, 4), item.media_type === "movie" ? "Movie" : "TV Show"].join("  ·  ");
                if (item.vote_average > 0) {
                    const rating = document.createElement("span");
                    rating.textContent = `★ ${Number(item.vote_average).toFixed(1)} TMDB`;
                    meta.prepend(rating);
                }
                find("#feature-overview").textContent = item.overview || "";
                const copy = find(".feature-copy");
                if (copy.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
                    copy.getAnimations().forEach(animation => animation.cancel());
                    copy.animate([{ opacity: .4, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }],
                        { duration: 210, easing: "cubic-bezier(.2,.75,.25,1)" });
                }
                find("#feature-play").onclick = () => play(item.id, item.media_type);
                find("#feature-status").textContent = "";
                save.onclick = async () => {
                    const account = window.OpieAccount;
                    const feedback = find("#feature-status");
                    if (!account?.saveTitle) {
                        feedback.textContent = "Accounts are unavailable. Try again shortly.";
                        return;
                    }
                    if (!account.isSignedIn()) return account.openAuth("signin");
                    save.disabled = controls.inert = true;
                    try {
                        await account.saveTitle({ type: item.media_type, id: item.id, title: title(item), poster_path: item.poster_path });
                        feedback.textContent = "Added to My List.";
                    } catch {
                        feedback.textContent = "Couldn’t save this title. Try again.";
                    } finally {
                        save.disabled = controls.inert = false;
                    }
                };
            }
            controls.onclick = event => {
                const button = event.target.closest("button");
                if (!button) return;
                const step = button.id === "feature-prev" ? -1 : 1;
                const target = button.hasAttribute("data-pick") ? Number(button.dataset.pick)
                    : (index + step + items.length) % items.length;
                if (target === index) return;
                index = target;
                update();
            };
            update();
        }

        async function refresh(history, saved, settings, force = false) {
            if (!top) return;
            const watched = history.filter(item => types.includes(item.type));
            const queued = saved.filter(item => types.includes(item.type));
            const state = JSON.stringify([settings, watched.map(key), queued.map(key)]);
            if (!force && signature === state) return;
            signature = state;
            const run = ++version;
            observer?.disconnect();
            top.replaceChildren();
            more?.replaceChildren();
            if (hero) { hero.hidden = true; hero.replaceChildren(); }
            status.dataset.loading = "";
            status.textContent = "Finding picks for you…";
            const used = new Set([...watched, ...queued].map(key));
            const candidates = watched.slice(0, 3);
            const extra = queued.find(item => !watched.some(other => key(item) === key(other)));
            if (extra) candidates.push(extra);
            const seeds = await filter(candidates);
            if (run !== version) return;

            const [related, trending] = await Promise.all([
                Promise.all(seeds.map(item => source(`${item.type}/${Number(item.id)}/recommendations`, item.type))),
                Promise.all(types.map(kind => source(catalogPath(kind, "trending"), kind)))
            ]);
            if (run !== version) return;
            const personal = rank(related);
            const general = rank(trending);
            // Reserve space for discovery beyond a viewer's last few genres.
            const pool = [...personal.slice(0, 8), ...general.slice(0, 5), ...personal.slice(8), ...general.slice(5)];
            if (take(pool, new Set(used), 14).length < 14) {
                pool.push(...rank(await Promise.all(types.map(kind => source(catalogPath(kind, "popular"), kind)))));
            }
            if (run !== version) return;
            const filtered = await filter(take(pool, new Set(used), 24));
            if (run !== version) return;
            const picks = take(filtered, used, hero ? 13 : 12);
            const personalized = picks.some(item => personal.includes(item));
            const reason = personalized ? "Picked for you" : "Top picks this week";
            delete status.dataset.loading;
            status.textContent = "";
            if (hero && picks.length) {
                const featured = picks.shift();
                showFeature([featured, ...picks.slice(0, 5)], item => {
                    const seedIndex = related.findIndex(group => group.some(candidate => key(item) === key(candidate)));
                    const seed = seeds[seedIndex];
                    if (seed) return `Because you ${watched.includes(seed) ? "watched" : "saved"} ${seed.title}`;
                    return general.includes(item) ? "Trending this week" : "Popular right now";
                });
            }
            addRow(top, reason, picks);
            if (more) {
                for (const [i, group] of related.entries()) {
                    const candidates = take(group, new Set(used), 12);
                    if (!candidates.length) continue;
                    const matches = await filter(candidates);
                    if (run !== version) return;
                    if (!matches.length) continue;
                    addRow(more, `More like ${seeds[i].title}`, take(matches, used, 12));
                    break;
                }
                const rows = collections(type);
                // Delay lower rows until someone browses down, particularly
                // when rating preferences require per-title lookups.
                async function loadRows() {
                    for (const [name, kind, mode] of rows) {
                        if (run !== version) return;
                        const group = await source(catalogPath(kind, mode), kind);
                        if (run !== version) return;
                        const matches = await filter(take(group, new Set(used), 14));
                        if (run !== version) return;
                        const href = (page === "home" ? "" : "../") + (kind === "movie" ? "movies/" : "tv/") + "?filter=" + encodeURIComponent(mode);
                        addRow(more, name, take(matches, used, 12), href);
                    }
                }
                if ("IntersectionObserver" in root && top.childElementCount) {
                    observer = new IntersectionObserver(entries => {
                        if (!entries.some(entry => entry.isIntersecting) || run !== version) return;
                        observer.disconnect();
                        loadRows();
                    }, { rootMargin: "500px" });
                    observer.observe(more);
                } else await loadRows();
            }
            if (run !== version || top.childElementCount || more?.childElementCount || (hero && !hero.hidden)) return;
            status.textContent = "No picks available right now. Try search or check your rating settings. ";
            const retry = document.createElement("button");
            retry.className = "text-button";
            retry.textContent = "Retry";
            retry.onclick = () => { cache.clear(); refresh(history, saved, settings, true); };
            status.append(retry);
        }
        return { refresh };
    }

    const api = { catalogPath, eligible, rank, take, create };
    if (typeof module !== "undefined") module.exports = api;
    else root.WatchDiscovery = api;
})(globalThis);
