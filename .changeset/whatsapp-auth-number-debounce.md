---
"@trycourier/react-designer": patch
---

WhatsApp authentication options: the code expiry and message lifetime fields save a valid value one second after typing stops, or as soon as the field loses focus or is removed, instead of on every keystroke. Out-of-range values are still never saved; the field keeps them with its error.
