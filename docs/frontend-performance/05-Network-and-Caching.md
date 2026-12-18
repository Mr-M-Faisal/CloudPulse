# Network and Caching

The navigation rail no longer prefetches every destination. Incident data now comes from one authenticated workspace provider shared by the overview and notification bell. Navigation refreshes the data and changing user remounts the provider. No persistent cross-user response cache or service worker was added. Background insight polling skips hidden and offline periods. Socket disconnects warn that displayed readings may be stale.

Overview median requests fell from 52 to 39, including 8 to 7 client API calls. One optimized load still made eight. No reduction in server-side database work is inferred. Less speculative work can slow a first visit to a new page.

The dashboard streams a loading state while waiting for authentication. The server GET deadline is 20 seconds instead of 5. An outer error boundary permits retry when the layout fails. This accommodates some Render cold starts but cannot guarantee availability. Keep protected traffic uncached and validate session expiry and cold starts on staging.
