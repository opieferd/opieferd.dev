// Shared by the /watch/ routes and the watch subdomain.
(function () {
    const nav = document.querySelector(".sidebar-nav");
    const page = document.body.dataset.page;
    const list = page === "home" && new URLSearchParams(location.search).get("view") === "list";
    const root = new URL("./", document.currentScript.src);
    const links = [
        ["home", "For You", "", "M3 10L12 3 21 10V21H15V14H9V21H3Z"],
        ["movies", "Movies", "movies/", "M3 3H21V21H3Z M7 3V21 M17 3V21 M3 12H21 M3 7H7 M3 17H7 M17 7H21 M17 17H21"],
        ["tv", "TV Shows", "tv/", "M2 7H22V21H2Z M7 2L12 7 17 2"],
        ["trending", "New & Popular", "trending/", "M2 18L10 10 14 14 22 5 M15 5H22V12"],
        ["categories", "Genres", "categories/", "M3 3H10V10H3Z M14 3H21V10H14Z M3 14H10V21H3Z M14 14H21V21H14Z"],
        ["list", "My List", "?view=list", "M6 3H18V21L12 17 6 21Z"],
        ["search", "Search", "search/", "M19 10.5A8.5 8.5 0 1 1 2 10.5A8.5 8.5 0 1 1 19 10.5 M17 17L22 22"],
        ["upgrade", "Upgrade", "upgrade/", "M12 2L15 9 22 9 17 14 18 21 12 17 6 21 7 14 2 9 9 9Z"]
    ];
    if (page === "party") links.push(["party", "Watch Parties", "party/", "M5 3L20 12 5 21Z"]);
    const mobile = matchMedia("(max-width: 768px)");
    function render() {
        nav.style.overflowY = mobile.matches ? "" : "auto";
        nav.style.minHeight = "0";
        const current = list ? "list" : page;
        nav.innerHTML = '<span class="sidebar-section-label">Discover</span>' + links.map(([id, label, path, icon]) => {
            if (mobile.matches && ["trending", "categories", "upgrade", "party"].includes(id)) return "";
            const active = id === current;
            return `<a href="${new URL(path, root).href}" class="sidebar-nav-item${active ? " active" : ""}"
                data-nav="${id}" aria-label="${label}" title="${label}" ${active ? 'aria-current="page"' : ""}>
                <svg class="sidebar-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"></path></svg>
                <span class="sidebar-label">${label}</span></a>`;
        }).join("");
    }
    render();
    mobile.addEventListener("change", render);
    if (location.hostname.startsWith("watch.")) document.querySelector(".sidebar-back-link").href = "https://opieferd.dev/";
})();
