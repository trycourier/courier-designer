import { fireEvent, render, waitFor } from "@testing-library/react";
import { Editor } from "@tiptap/react";
import type { NodeViewProps } from "@tiptap/react";
import { Document } from "@tiptap/extension-document";
import { Paragraph } from "@tiptap/extension-paragraph";
import { Text } from "@tiptap/extension-text";
import { Provider } from "jotai";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { USER_EDIT_EVENT } from "@/lib/utils/userEdit";
import { ImageBlock, defaultImageProps } from "../ImageBlock";
import { ImageBlockForm } from "./ImageBlockForm";
import { ImageBlockView } from "./ImageBlockView";

const URL_UPLOADED = "https://cdn.example.com/uploaded.png";
const uploadImage = vi.fn(async () => ({ url: URL_UPLOADED }));

vi.mock("../../../Providers/useImageUpload", () => ({
  useImageUpload: () => ({ uploadImage }),
}));
vi.mock("@/lib/utils/brandColors", async (importActual) => ({
  ...(await importActual<object>()),
  useBrandColorResolver: () => (color?: string) => color,
}));
vi.mock("../../../ui/SortableItemWrapper", () => ({
  SortableItemWrapper: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

// An image whose load the test releases, standing in for a slow GET of the uploaded file.
const images: Array<{ src: string; naturalWidth: number; onload?: () => void }> = [];
class SlowImage {
  naturalWidth = 0;
  onload?: () => void;
  onerror?: () => void;
  private value = "";
  get src() {
    return this.value;
  }
  set src(next: string) {
    this.value = next;
    images.push(this);
  }
}

let editor: Editor;
const sourceNow = () => editor.state.doc.nodeAt(0)?.attrs.sourcePath;
let seenAtSignal: string[];
const onSignal = () => seenAtSignal.push(sourceNow());

beforeEach(() => {
  images.length = 0;
  seenAtSignal = [];
  vi.stubGlobal("Image", SlowImage);
  editor = new Editor({
    extensions: [
      Document,
      Paragraph,
      Text,
      // A plain node view: the test renders the React views itself.
      ImageBlock.extend({ addNodeView: () => () => ({ dom: document.createElement("div") }) }),
    ],
    content: {
      type: "doc",
      content: [{ type: "imageBlock", attrs: { ...defaultImageProps, id: "img-1" } }],
    },
  });
  document.addEventListener(USER_EDIT_EVENT, onSignal);
});

afterEach(() => {
  document.removeEventListener(USER_EDIT_EVENT, onSignal);
  vi.unstubAllGlobals();
  editor.destroy();
});

const png = new File(["x"], "photo.png", { type: "image/png" });

const loadUploadedImage = async () => {
  await waitFor(() => expect(images.some((img) => img.src === URL_UPLOADED)).toBe(true));
  // Nothing is written, or signalled, until the uploaded image has been measured.
  expect(seenAtSignal).toEqual([]);
  const img = images.find((i) => i.src === URL_UPLOADED)!;
  img.naturalWidth = 200;
  img.onload?.();
};

// A host that saves only edits following a user action must hear about the
// upload once it is in the content, however long the image took to load.
describe("an uploaded image signals the edit once it is written", () => {
  it("from the image panel's upload button", async () => {
    const element = editor.state.doc.nodeAt(0)!;
    const { container } = render(
      <Provider>
        <ImageBlockForm element={element} editor={editor} />
      </Provider>
    );

    fireEvent.change(container.querySelector("input[type=file]")!, { target: { files: [png] } });
    await loadUploadedImage();

    await waitFor(() => expect(seenAtSignal).toEqual([URL_UPLOADED]));
  });

  it("from the block's own drop zone", async () => {
    const props = {
      editor,
      getPos: () => 0,
      node: editor.state.doc.nodeAt(0)!,
    } as unknown as NodeViewProps;
    const { container } = render(
      <Provider>
        <ImageBlockView {...props} />
      </Provider>
    );

    fireEvent.change(container.querySelector("input[type=file]")!, { target: { files: [png] } });
    await loadUploadedImage();

    await waitFor(() => expect(seenAtSignal).toEqual([URL_UPLOADED]));
  });
});
