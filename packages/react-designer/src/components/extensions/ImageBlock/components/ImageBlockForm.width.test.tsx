import { render, screen } from "@testing-library/react";
import { Provider } from "jotai";
import { describe, expect, it } from "vitest";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { defaultImageProps } from "../ImageBlock";
import { ImageBlockForm } from "./ImageBlockForm";

const imageNode = {
  type: { name: "imageBlock" },
  attrs: { ...defaultImageProps, id: "img-1" },
} as unknown as ProseMirrorNode;

// The design has one Width row under "Block layout"; a "Width" section title
// above a "Width" row read as the setting shown twice.
describe("the image settings panel", () => {
  it("shows Width once, under Block layout", () => {
    render(
      <Provider>
        <ImageBlockForm element={imageNode} editor={null} />
      </Provider>
    );

    expect(screen.getAllByText("Width", { exact: true })).toHaveLength(1);
    expect(screen.getByText("Block layout")).toBeInTheDocument();
  });
});
