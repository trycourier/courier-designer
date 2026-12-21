---
"@trycourier/react-designer": patch
---

Preview dates the way they are sent. The preview's copy of `datetime-format` (and `swu_datetimeformat`) now matches the renderer: `%z` and `%Z` print the time zone, a repeated token such as `%H:%M - %H:%M` is replaced each time, Sydney and other southern zones show the right summer and winter abbreviation, and the editor no longer flags `%z`, or a `z` with no time zone, as an error.
