const test = require("node:test");
const assert = require("node:assert/strict");
const { take, rank, eligible, catalogPath } = require("./discovery.js");

function movie(id) {
    return { media_type: "movie", id, title: "Movie " + id, release_date: "2020-01-01" };
}
function show(id) {
    return { media_type: "tv", id, name: "Show " + id, first_air_date: "2020-01-01" };
}

test("cold starts interleave movies and shows even when TMDB IDs overlap", () => {
    const groups = [[movie(1), movie(2)], [show(1), show(2)]];
    assert.deepEqual(rank(groups), [movie(1), show(1), movie(2), show(2)]);
});

test("agreement across seeds boosts a title, duplicates within one source do not", () => {
    const picks = rank([[movie(1), movie(1), movie(2)], [movie(3), movie(2)]]);
    assert.deepEqual(picks, [movie(2), movie(1), movie(3)]);
});

test("exclude already watched, saved and previously displayed items across collections", () => {
    const used = new Set(["movie:1", "tv:2"]);
    assert.deepEqual(take([movie(1), show(1), show(2), movie(2)], used, 1), [show(1)]);
    assert.deepEqual(take([movie(2), show(1), movie(2)], used, 8), [movie(2)]);
});

test("unavailable or unsuitable results are skipped and empty sources do not break ranking", () => {
    assert.equal(eligible(show(1)), true);
    const items = [{ ...movie(1), adult: true }, { ...show(2), first_air_date: "2999-01-01" },
        { ...movie(3), release_date: "" }, { media_type: "person", id: 1 }, movie(-1)];
    assert.deepEqual(rank([[], items, [show(3)]]), [show(3)]);
});

test("new releases have past and present bounds, and shorter movies stay under 90 minutes", () => {
    for (const [type, field] of [["movie", "primary_release_date"], ["tv", "first_air_date"]]) {
        const url = new URL(catalogPath(type, "new"), "https://example.org/");
        assert.equal(url.searchParams.get(field + ".lte"), new Date().toISOString().slice(0, 10));
        assert.ok(url.searchParams.get(field + ".gte") < url.searchParams.get(field + ".lte"));
    }
    assert.match(catalogPath("movie", "short"), /with_runtime.lte=89/);
    assert.match(catalogPath("tv", "anime"), /with_original_language=ja/);
});
