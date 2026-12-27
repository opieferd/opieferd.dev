// Resolve links from the script so both /watch/ and the watch subdomain work.
(() => {
    const nav = document.querySelector(".watch-nav");
    const root = new URL("./", document.currentScript.src);
    const page = document.body.dataset.page;
    const list = page === "home" && new URLSearchParams(location.search).get("view") === "list";
    const current = list ? "list" : page;
    const home = location.hostname.startsWith("watch.") ? "https://opieferd.dev/" : new URL("../", root);
    const links = [
        ["home", "For You", "", "M3 10L12 3 21 10V21H15V14H9V21H3Z"],
        ["movies", "Movies", "movies/", "M3 3H21V21H3Z M7 3V21 M17 3V21 M3 12H21 M3 7H7 M3 17H7 M17 7H21 M17 17H21"],
        ["tv", "TV Shows", "tv/", "M2 7H22V21H2Z M7 2L12 7 17 2"],
        ["trending", "New & Popular", "trending/", "M2 18L10 10 14 14 22 5 M15 5H22V12"],
        ["search", "Search", "search/", "M19 10.5A8.5 8.5 0 1 1 2 10.5A8.5 8.5 0 1 1 19 10.5 M17 17L22 22"],
        ["list", "My List", "?view=list", "M6 3H18V21L12 17 6 21Z"]
    ];
    const icon = d => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
    const link = ([id, label, path, d]) => `<a href="${new URL(path, root)}" data-nav="${id}" aria-label="${label}"
        ${id === current ? 'aria-current="page"' : ""}>${d ? icon(d) : ""}<span>${label}</span></a>`;

    nav.innerHTML = `<div class="nav-links">${links.map(link).join("")}</div>
        <details class="browse">
            <summary>Browse ${icon("M6 9L12 15 18 9")}</summary>
            <div class="browse-menu">
                ${link(links[3])}
                ${link(["categories", "All genres", "categories/"])}
                ${link(["anime", "Anime", "categories/?type=tv&amp;genre=Anime"])}
                ${link(["short", "Under 90 min", "movies/?filter=short"])}
                ${page === "party" ? link(["party", "Watch Parties", "party/"]) : ""}
                ${link(["upgrade", "Upgrade", "upgrade/"])}
                ${page === "party" ? "" : '<button id="sidebar-settings-btn" type="button">Settings</button>'}
                <a class="back-link" href="${home}">opieferd.dev ↗</a>
            </div>
        </details>`;
    const browse = nav.querySelector("details");
    document.addEventListener("click", event => {
        if (!browse.contains(event.target) || event.target.closest("button, a")) browse.open = false;
    });
    document.addEventListener("keydown", event => {
        if (event.key === "Escape" && browse.open) {
            browse.open = false;
            browse.querySelector("summary").focus();
        }
    });
    document.addEventListener("focusin", event => {
        if (!browse.contains(event.target)) browse.open = false;
    });
})();
