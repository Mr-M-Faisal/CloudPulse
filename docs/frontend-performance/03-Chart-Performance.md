# Chart Performance

Frequent resizes and the freshness clock caused unnecessary work. The chart container now debounces resize by 48 ms, permits a zero minimum width and uses measured space for labels. Tick spacing preserves endpoints. Tooltips and expanded views stay bounded. Series and markers are memoized independently of the clock. CSV construction runs on demand.

The dashboard and AWS charts load on demand. The empty dashboard saved 121,451 transferred JS bytes. The populated overview cost 11,327 extra bytes. The overview median LCP increased from 224 to 264 ms in the small sample. Splitting reduces unused code but can add a request before charts appear. No chart-specific CPU or long-history frame rate improvement has been established.

Existing time buckets, range cancellation and live updates remain authoritative. No samples were removed for visual speed. The Chrome fixture checks populated CPU expansion, rotation, responsive bounds and keyboard dismissal. Recheck the largest supported history with production-like volumes before release.
