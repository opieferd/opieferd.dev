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
            section.innerHTML = `<div class="section-heading" style="flex-flow:row wrap;align-items:center">
                <h2 style="overflow-wrap:anywhere">${escape(label)}</h2>
                <div class="download-actions-content">
                    ${href ? `<a class="text-button" href="${escape(href)}">View all</a>`
                        : '<button type="button" class="text-button" aria-expanded="false">Show all</button>'}
                    <button type="button" class="text-button" data-step="-1" aria-label="Previous titles in ${escape(label)}">←</button>
                    <button type="button" class="text-button" data-step="1" aria-label="Next titles in ${escape(label)}">→</button>
                </div></div>
                <div class="recommendation-grid" style="padding-top:.5rem">${items.map(item => card(item)).join("")}</div>`;
            const grid = section.lastElementChild;
            grid.onclick = event => {
                const button = event.target.closest(".recommendation-card");
                if (button) play(Number(button.dataset.id), button.dataset.type);
            };
            const arrows = section.querySelectorAll("[data-step]");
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
                grid.style.gridTemplateColumns = "repeat(auto-fill,minmax(min(42%, 165px),1fr))";
                arrows.forEach(arrow => { arrow.hidden = expand || items.length < 2; });
                toggle.setAttribute("aria-expanded", String(expand));
                toggle.textContent = expand ? "Show less" : "Show all";
            };
            parent.append(section);
        }

        function showFeature(items, reasonFor) {
            let index = 0;
            hero.hidden = false;
            hero.innerHTML = `<img alt="" fetchpriority="high" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:65% center">
                <div style="position:absolute;inset:0;background:linear-gradient(90deg,var(--card),transparent 105%),linear-gradient(0deg,var(--card),transparent 80%)"></div>
                <div style="position:relative;max-width:39rem;min-height:clamp(18rem,28vw,24rem);display:flex;flex-direction:column;justify-content:end">
                    <div aria-live="polite" aria-atomic="true">
                        <p class="eyebrow" id="feature-reason"></p>
                        <h1 class="home-heading" style="font-size:clamp(2.2rem,4.6vw,4.5rem);overflow-wrap:anywhere"></h1>
                        <p class="player-note" id="feature-meta"></p>
                        <p id="feature-overview" style="line-height:1.5;max-width:54ch;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden"></p>
                    </div>
                    <div class="download-actions-content">
                        <button type="button" class="primary-button" id="feature-play"><span aria-hidden="true">▶</span> Play</button>
                        <button type="button" class="secondary-button" id="feature-save">+ My List</button>
                        <button type="button" class="text-button" id="feature-next">Next pick →</button>
                    </div>
                    <span id="feature-status" role="status"></span>
                </div>`;
            const find = selector => hero.querySelector(selector);
            const save = find("#feature-save");
            const next = find("#feature-next");
            function update() {
                const item = items[index];
                const img = find("img");
                img.onerror = () => { img.hidden = true; };
                img.hidden = !item.backdrop_path;
                if (item.backdrop_path) img.src = "https://image.tmdb.org/t/p/w1280" + item.backdrop_path;
                find("#feature-reason").textContent = reasonFor(item);
                find("h1").textContent = title(item);
                find("#feature-meta").textContent = [item.media_type === "movie" ? "Movie" : "TV Show",
                    mediaDate(item).slice(0, 4), item.vote_average > 0 ? `★ ${Number(item.vote_average).toFixed(1)} on TMDB` : ""].filter(Boolean).join(" · ");
                find("#feature-overview").textContent = item.overview || "";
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
                    save.disabled = next.disabled = true;
                    try {
                        await account.saveTitle({ type: item.media_type, id: item.id, title: title(item), poster_path: item.poster_path });
                        feedback.textContent = "Added to My List.";
                    } catch {
                        feedback.textContent = "Couldn’t save this title. Try again.";
                    } finally {
                        save.disabled = next.disabled = false;
                    }
                };
            }
            next.hidden = items.length < 2;
            next.onclick = () => { index = (index + 1) % items.length; update(); };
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
