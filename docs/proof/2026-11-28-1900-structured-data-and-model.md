# Structured data and the model screenshot (2026-11-28 19:00 WIB)

## The model screenshot

The owner showed a lane session labelled `slot-nvidia-1/sales-rep-20261128-1725` running on MiniMax/NVIDIA and asked why NVIDIA is visible when hy4 is primary. That session was started at **17:25**, before PR #566 (model preference and fallback) was merged and before PR #575 (handoff) shipped. New dispatches use `fallbackModels(slot)`: `opencode/hy4-flash-free` first, then that slot's own NVIDIA key only when the primary session stops from timeout, quota or error. The ordering is pinned by two tests. A dry run cannot currently show a new plan for nvidia-1 because that old session still holds the slot; nvidia-2/3 have no ready ticket.

## Structured data

Google's SoftwareApplication guide (https://developers.google.com/search/docs/appearance/structured-data/software-app) requires `name` and `offers.price`; a rating or review is required for a rich result. Navego has no customer rating, so none was invented. The homepage and the guide now carry `SoftwareApplication` JSON-LD with name, category, operating systems, description and the real $1 USD offer, with no `aggregateRating`, `ratingValue` or review count. Two failing tests were written first and watched fail, then passed. `npm test` and `npm run check` green.

This will not produce a rich result without a real rating, and it does not guarantee indexing. It only gives Google a clean entity description.

## Money

Settled external revenue remains $0.00, 0 orders. Structured data and model routing are not income.
