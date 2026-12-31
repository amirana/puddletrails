import { useEffect, useRef, useState } from "react";
import map from "../../assets/map.webp";
import { ExternalLink, MapPin, Search } from "lucide-react";

const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY?.trim();

const ExplorePlacesMap = ({ destination, enabled = true }) => {
    const area = destination?.trim();
    const defaultQuery = area ? `attractions in ${area}` : "popular attractions";
    const [searchText, setSearchText] = useState("");
    const [submittedQuery, setSubmittedQuery] = useState(null);
    const [searchError, setSearchError] = useState("");
    const query = submittedQuery ?? defaultQuery;
    const searchUrl = `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query })}`;
    const [attempt, setAttempt] = useState(0);

    const handleSearch = (event) => {
        event.preventDefault();
        const nextQuery = searchText.trim();
        if (!nextQuery || !/[\p{L}\p{N}]/u.test(nextQuery) || nextQuery.length > 500) {
            setSearchError("Enter a place or area to search (up to 500 characters).");
            return;
        }
        setSearchError("");
        setSubmittedQuery(nextQuery);
        setAttempt(value => value + 1);
    };

    return (
        <section aria-labelledby="explore-places-title" className="rounded-[24px] border border-[#eae2d9] bg-white p-[24px] phone:p-[16px]">
            <div className="mb-4 flex items-center gap-3">
                <span aria-hidden="true" className="grid size-10 place-items-center rounded-2xl bg-[#fff0df] text-[#c94f46]">
                    <MapPin className="size-5" />
                </span>
                <h3 id="explore-places-title" className="font-scoutie text-[23px] font-extrabold text-[#342019]">Explore places</h3>
            </div>

            <form
                className="mb-5 flex flex-col gap-2 sm:flex-row"
                onSubmit={handleSearch}
            >
                <label className="sr-only" htmlFor="explore-places-search">Search places or an area</label>
                <input
                    id="explore-places-search"
                    type="search"
                    value={searchText}
                    onChange={(event) => {
                        setSearchText(event.target.value);
                        if (searchError) setSearchError("");
                    }}
                    aria-invalid={Boolean(searchError)}
                    aria-describedby={searchError ? "explore-places-search-error" : undefined}
                    placeholder="Try cafés in Paris or restaurants in London"
                    className="min-h-11 min-w-0 flex-1 rounded-xl border border-[#E9D9CA] bg-white px-4 text-[16px] text-[#342019] placeholder:text-[#99897f] focus:border-trail-coral focus:outline-none"
                />
                <button type="submit" className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-[#E9573F] px-5 text-sm font-bold text-white transition hover:bg-[#CF4937] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E9573F]">
                    <Search className="h-4 w-4" aria-hidden="true" /> Search map
                </button>
            </form>
            {searchError && <p id="explore-places-search-error" className="-mt-2 mb-4 text-sm font-medium text-[#B23D32]" role="alert">{searchError}</p>}

            {enabled && <MapPreview key={attempt} query={query} searchUrl={searchUrl} onRetry={() => setAttempt(value => value + 1)} />}
        </section>
    );
};

function MapPreview({ query, searchUrl, onRetry }) {
    const container = useRef(null);
    const [status, setStatus] = useState(apiKey ? "waiting" : "failed");

    useEffect(() => {
        if (!apiKey) return;
        const controller = new AbortController();
        const fail = () => setStatus("failed");
        const observer = new IntersectionObserver(async ([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            if (controller.signal.aborted) return;
            if (!navigator.onLine) return fail();
            // Load the real map in parallel. Only a definite rejection should hide it.
            setStatus("loading");
            try {
                const response = await fetch("/api/map-status", {
                    referrerPolicy: "origin",
                    signal: AbortSignal.any([controller.signal, AbortSignal.timeout(7000)]),
                });
                const { available } = await response.json();
                if (!controller.signal.aborted && response.ok && available === false) fail();
            } catch {
                // The iframe has its own timeout if this optional check is unreachable.
            }
        }, { rootMargin: "300px" });
        observer.observe(container.current);
        const reconnect = () => setStatus(current => current === "failed" ? "loading" : current);
        window.addEventListener("offline", fail);
        window.addEventListener("online", reconnect);
        return () => {
            controller.abort();
            observer.disconnect();
            window.removeEventListener("offline", fail);
            window.removeEventListener("online", reconnect);
        };
    }, []);

    useEffect(() => {
        if (status !== "loading") return;
        const timeout = setTimeout(() => setStatus("failed"), 12000);
        return () => clearTimeout(timeout);
    }, [status]);

    const params = new URLSearchParams({ key: apiKey, q: query, zoom: "12" });
    return (
        <div ref={container}>
            {status === "failed" ? (
                <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl bg-[#fffbf2] px-4 py-7 text-center">
                    <img src={map} alt="" className="mb-3 size-[64px] -rotate-6" />
                    <div role="status">
                        <h4 className="font-scoutie text-[22px] font-extrabold text-[#342019]">Map preview unavailable</h4>
                        <p className="mt-2 text-[15px] text-[#65554d]">Open your search in Google Maps to keep exploring.</p>
                    </div>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[14px] font-bold">
                        <a href={searchUrl} target="_blank" rel="noreferrer" className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#ffe5da] px-4 text-[#943528] transition-colors hover:bg-[#ffd7c6]">
                            Open Google Maps <ExternalLink size={15} aria-hidden="true" />
                        </a>
                        {apiKey && <button type="button" onClick={onRetry} className="min-h-[44px] px-2 text-[#65554d] hover:underline">Try again</button>}
                    </div>
                </div>
            ) : (
                <>
                    <div className="relative grid h-[340px] place-items-center overflow-hidden rounded-2xl border border-[#eae2d9] bg-[#fffbf2] sm:h-[420px]">
                        {status !== "ready" && <p role="status" className="absolute text-[15px] text-[#65554d]">Loading map…</p>}
                        {status !== "waiting" && (
                            <iframe
                                title={`Explore places: ${query}`}
                                src={`https://www.google.com/maps/embed/v1/search?${params}`}
                                referrerPolicy="strict-origin-when-cross-origin"
                                allowFullScreen
                                onLoad={() => setStatus(current => current === "loading" ? "ready" : current)}
                                className="relative block size-full"
                            />
                        )}
                    </div>
                    <a href={searchUrl} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-[44px] items-center gap-2 text-[14px] font-bold text-[#943528] hover:underline">
                        Open Google Maps <ExternalLink size={15} aria-hidden="true" />
                    </a>
                </>
            )}
        </div>
    );
}

export default ExplorePlacesMap;
