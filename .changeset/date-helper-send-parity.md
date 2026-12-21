---
"@trycourier/react-designer": patch
---

Preview dates the way they are sent. The preview's copy of `datetime-format` (and `swu_datetimeformat`) now matches the renderer: `%z` and `%Z` print the time zone, a repeated token such as `%H:%M - %H:%M` is replaced each time, Sydney and other southern zones show the right summer and winter abbreviation, and the editor no longer flags `%z`, or a `z` with no time zone, as an error. A date with no time zone in it, such as `2024-07-15T08:59:59`, is now previewed as UTC rather than in the author's own time zone.
