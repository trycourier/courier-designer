---
"@trycourier/react-designer": patch
---

Smoother block drag and drop. The "Release here" slot opens and closes its height (a Teams button ghost its width), so the blocks around it slide instead of jumping, and its edge only flips once the pointer is clearly past a block's middle. After a drop the moved blocks slide into place and the dropped block shows a short ring. A picked-up block dims gently, and the canvas scrolls when a drag nears its top or bottom edge. With `prefers-reduced-motion: reduce` everything is instant, as before; auto-scroll stays.

While a block is dragged, every block on the canvas shows a faint dashed frame, so you can see where one block ends and the next begins, and the block the drop lands on turns solid. The "Release here" slot lines up with those frames, and a Teams button ghost matches a button's frame.
