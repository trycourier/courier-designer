---
"@trycourier/react-designer": minor
---

Add a `renderLoading` prop to `TemplateProvider`. When set, the editor's loading overlay renders it instead of the spinner, so a host can show a skeleton of its own layout while a template loads. It receives `coversHeader`, which says whether the overlay also covers the toolbar. The overlay keeps its position and lifetime; without the prop nothing changes.
