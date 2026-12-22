import { cn } from "@/lib/utils";
import type { NodeViewProps } from "@tiptap/react";
import { useSetAtom } from "jotai";
import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { templateErrorAtom } from "../../../Providers/store";
import { useImageUpload } from "../../../Providers/useImageUpload";
import { Button } from "@/components/ui-kit/Button";
import { Loader } from "../../../ui/Loader/Loader";
import { SortableItemWrapper } from "../../../ui/SortableItemWrapper";
import { setSelectedNodeAtom } from "../../../ui/TextMenu/store";
import type { ImageBlockProps } from "../ImageBlock.types";
import { safeGetPos, safeGetNodeAtPos } from "../../../utils";
import { isBlankImageSrc } from "@/lib/utils/image";
import { signalUserEdit } from "@/lib/utils/userEdit";
import { hasHandlebars } from "@/lib/utils/handlebars/segmentText";
import { useBrandColorResolver } from "@/lib/utils/brandColors";

// Allowed image types (excludes SVG for email compatibility)
const allowedImageTypes = ["image/png", "image/jpeg", "image/gif", "image/webp"];

// What Courier's image upload stores: PNG, JPEG or GIF, at most 5 MB decoded.
export const DEFAULT_IMAGE_UPLOAD_HINT = "PNG, JPG or GIF up to 5MB";

export const ImageBlockComponent: React.FC<
  ImageBlockProps & {
    nodeKey?: string;
    selected?: boolean;
    draggable?: boolean;
    onFileSelect?: (file: File) => void;
    /** The types a drop or the file picker takes; defaults to PNG, JPEG, GIF and WebP. */
    allowedTypes?: string[];
    /** A drop held files but none of an allowed type. */
    onFileRejected?: () => void;
    /** The muted types/size line under the empty state's title. */
    uploadHint?: string;
    width: number;
  }
> = ({
  sourcePath,
  alt,
  alignment,
  borderWidth,
  borderColor,
  isUploading,
  width,
  onFileSelect,
  allowedTypes = allowedImageTypes,
  onFileRejected,
  uploadHint = DEFAULT_IMAGE_UPLOAD_HINT,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  const [isImageLoading, setIsImageLoading] = useState(true);
  const [hasLoadError, setHasLoadError] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const resolveColor = useBrandColorResolver();

  // A cached image is complete as soon as its src is set, but its load event
  // lands a frame later: without this check every remount (the preview, a
  // channel switch) flashed the grey 4:3 loading box over the image.
  useLayoutEffect(() => {
    if (sourcePath) {
      const img = imgRef.current;
      setIsImageLoading(!(img?.complete && img.naturalWidth > 0));
      setHasLoadError(false);
    }
  }, [sourcePath]);

  const isAllowedImageType = useCallback(
    (type: string) => allowedTypes.includes(type),
    [allowedTypes]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.dataTransfer.types.includes("Files")) {
        const items = Array.from(e.dataTransfer.items);
        const hasImageFile = items.some((item) => isAllowedImageType(item.type));
        if (hasImageFile) {
          setIsDragging(true);
          e.dataTransfer.dropEffect = "copy";
        }
      }
    },
    [isAllowedImageType]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  }, []);

  const handleDragEnter = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();

      if (e.dataTransfer.types.includes("Files")) {
        const items = Array.from(e.dataTransfer.items);
        const hasImageFile = items.some((item) => isAllowedImageType(item.type));
        if (hasImageFile) {
          setIsDragging(true);
        }
      }
    },
    [isAllowedImageType]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setIsDragging(false);

      // Check if we have files and at least one is an allowed image type
      const files = Array.from(e.dataTransfer.files);

      const imageFile = files.find((file) => isAllowedImageType(file.type));
      if (imageFile && onFileSelect) {
        onFileSelect(imageFile);
      } else if (!imageFile && files.length) {
        onFileRejected?.();
      }
    },
    [onFileSelect, onFileRejected, isAllowedImageType]
  );

  const handleFileSelect = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file && onFileSelect) {
        onFileSelect(file);
      }
      // Reset file input so the same file can be selected again
      if (e.target) {
        e.target.value = "";
      }
    },
    [onFileSelect]
  );

  const handleBrowseClick = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  if (isBlankImageSrc(sourcePath)) {
    // Spans, not divs: the canvas draws hover borders on a node element's child divs.
    return (
      <div
        className={cn(
          "courier-w-full node-element courier-empty-image courier-min-h-[160px] courier-aspect-[16/9] courier-bg-secondary courier-text-foreground courier-rounded-xl courier-flex courier-flex-col courier-items-center courier-justify-center courier-gap-1 courier-p-6 courier-text-center courier-transition-colors",
          isDragging && "courier-empty-image-dragging"
        )}
        data-dragging={isDragging || undefined}
        onDragOver={handleDragOver}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        style={{ pointerEvents: "all" }}
      >
        {isUploading ? (
          <Loader className="courier-w-8 courier-h-8" />
        ) : (
          <>
            <span className="courier-text-sm courier-font-medium courier-pointer-events-none">
              Drag &amp; drop image here
            </span>
            <span className="courier-text-xs courier-text-muted-foreground courier-pointer-events-none">
              {uploadHint}
            </span>
            <Button
              type="button"
              variant="outline"
              className="courier-mt-3"
              onClick={handleBrowseClick}
            >
              Browse images
            </Button>
          </>
        )}
        <input
          ref={fileInputRef}
          type="file"
          accept={allowedTypes.join(", ")}
          className="courier-hidden"
          onChange={handleFileSelect}
        />
      </div>
    );
  }

  // A handlebars source only resolves at send, and a dead URL never resolves at
  // all. Either way the `<img>` collapses to nothing: the block disappears from
  // the canvas and cannot be clicked to fix or delete. Hold the space and show
  // what the source is, without touching the stored value.
  if (hasLoadError || hasHandlebars(sourcePath)) {
    return (
      <div className="courier-w-full node-element c--block c--block-image">
        <div
          data-testid="image-unresolved"
          className="courier-w-full courier-h-[160px] courier-bg-gray-100 courier-rounded-md courier-flex courier-flex-col courier-items-center courier-justify-center courier-gap-1 courier-p-4 courier-text-center"
          // The placeholder stands in for the image, so it takes the image's
          // width — drawn full width it disagreed with the sidebar and the send.
          style={{
            maxWidth: `${width}%`,
            marginLeft: alignment === "left" ? 0 : "auto",
            marginRight: alignment === "right" ? 0 : "auto",
          }}
        >
          <span className="courier-text-sm courier-text-gray-500">Image preview unavailable</span>
          <span className="courier-text-xs courier-text-gray-400 courier-break-all courier-line-clamp-2">
            {sourcePath}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="courier-w-full node-element c--block c--block-image">
      <div
        className={cn(
          "courier-relative",
          (isUploading || isImageLoading) &&
            "courier-w-full courier-aspect-[4/3] courier-bg-gray-100"
        )}
      >
        {(isUploading || isImageLoading) && (
          <div className="courier-absolute courier-inset-0 courier-flex courier-items-center courier-justify-center">
            <Loader className="courier-w-8 courier-h-8" />
          </div>
        )}
        <img
          ref={imgRef}
          src={sourcePath}
          alt={alt}
          className={cn(
            "courier-h-auto courier-inline-block courier-w-full",
            {
              left: "courier-mr-auto",
              center: "courier-mx-auto",
              right: "courier-ml-auto",
            }[alignment],
            isUploading && "courier-opacity-50",
            (isUploading || isImageLoading) && "courier-invisible"
          )}
          style={{
            maxWidth: `${width}%`,
            borderWidth: `${borderWidth}px`,
            borderColor: resolveColor(borderColor),
            borderStyle: borderWidth > 0 ? "solid" : "none",
            display: "block",
          }}
          loading="lazy"
          decoding="async"
          draggable={false}
          onLoad={() => {
            setIsImageLoading(false);
            // imageNaturalWidth is handled by ImageBlockView's useEffect which has
            // access to the correct node position via props.getPos.
          }}
          onError={() => {
            setIsImageLoading(false);
            setHasLoadError(true);
          }}
        />
      </div>
    </div>
  );
};

// Allowed image types (excludes SVG for email compatibility)
const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export const ImageBlockView = (props: NodeViewProps) => {
  const setSelectedNode = useSetAtom(setSelectedNodeAtom);
  const setTemplateError = useSetAtom(templateErrorAtom);
  const { uploadImage } = useImageUpload();

  const calculateWidthPercentage = useCallback(
    (naturalWidth: number) => {
      // Get the editor's container width
      const editorContainer = props.editor?.view?.dom?.closest(".ProseMirror");
      const containerWidth = editorContainer?.clientWidth || 1000;
      const percentage = Math.min(100, (naturalWidth / containerWidth) * 100);

      // Round to integer
      return Math.round(percentage);
    },
    [props.editor]
  );

  // Set imageNaturalWidth on initial image load without stealing focus.
  // Uses tr.setNodeMarkup instead of editor.chain().focus() to avoid
  // moving focus away from other editors (e.g., the subject VariableInput).
  useEffect(() => {
    const node = safeGetNodeAtPos(props);
    if (!node?.attrs?.sourcePath || node?.attrs?.imageNaturalWidth) return;

    const img = new Image();
    img.onload = () => {
      const pos = safeGetPos(props.getPos);
      if (pos === null) return;

      try {
        if (!props.editor.view || !props.editor.state) return;
        const currentNode = props.editor.state.doc.nodeAt(pos);
        if (!currentNode || currentNode.type.name !== "imageBlock") return;

        const widthPercentage =
          currentNode.attrs.width || calculateWidthPercentage(img.naturalWidth);

        const { tr } = props.editor.state;
        tr.setNodeMarkup(pos, undefined, {
          ...currentNode.attrs,
          width: widthPercentage,
          imageNaturalWidth: img.naturalWidth,
        });
        props.editor.view.dispatch(tr);
      } catch {
        // Editor not ready
      }
    };
    img.src = node.attrs.sourcePath;
  }, [props, calculateWidthPercentage]);

  const handleSelect = useCallback(() => {
    if (!props.editor.isEditable) {
      return;
    }

    const node = safeGetNodeAtPos(props);
    if (node) {
      props.editor.commands.blur();
      setSelectedNode(node);
    }
  }, [props, setSelectedNode]);

  const handleFileSelect = useCallback(
    async (file: File) => {
      // Show uploading state immediately and clear existing image
      const pos = safeGetPos(props.getPos);
      const node = safeGetNodeAtPos(props);
      if (node && pos !== null) {
        props.editor
          .chain()
          .focus()
          .setNodeSelection(pos)
          .updateAttributes("imageBlock", {
            isUploading: true,
            sourcePath: "", // Clear existing image to show only loading spinner
          })
          .run();
      }

      try {
        // Validate basic file properties to catch obvious issues
        if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
          throw new Error("Only PNG, JPEG, GIF, and WebP images are supported");
        }

        // First check if file can be read properly
        const reader = new FileReader();
        reader.readAsDataURL(file);

        await new Promise((resolve, reject) => {
          reader.onload = resolve;
          reader.onerror = reject;
        });

        // Now upload the image once we know the file is valid
        const uploadResult = await uploadImage({ file });
        const imageUrl = uploadResult.url;

        // Update the node with the uploaded image URL
        const pos = safeGetPos(props.getPos);
        const node = safeGetNodeAtPos(props);
        if (node && pos !== null) {
          // Get the natural width of the uploaded image
          const img = new Image();
          img.src = imageUrl;

          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = () => reject(new Error("Failed to load uploaded image"));
          });

          const widthPercentage = calculateWidthPercentage(img.naturalWidth);

          props.editor
            .chain()
            .focus()
            .setNodeSelection(pos)
            .updateAttributes("imageBlock", {
              sourcePath: imageUrl,
              isUploading: false,
              width: widthPercentage,
              imageNaturalWidth: img.naturalWidth,
            })
            .run();
          // Measuring waits on the image GET, so this write can land long after the drop.
          signalUserEdit();
        }
      } catch (error) {
        console.error("Error uploading image:", error);
        let errorMessage = "Error uploading image";

        if (error instanceof Error) {
          const errorText = error.message;

          if (errorText.includes("GraphQL error")) {
            errorMessage = "Server error: Could not process image";
          } else if (errorText.includes("network") || errorText.includes("fetch")) {
            errorMessage = "Network error: Could not upload image";
          } else {
            // Use the error message directly (e.g., from custom uploader)
            errorMessage = errorText;
          }
        }

        setTemplateError({
          message: errorMessage,
          toastProps: {
            duration: 6000,
            description: `File: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)}MB)`,
          },
        });

        // Reset uploading state on error
        const pos = safeGetPos(props.getPos);
        const node = safeGetNodeAtPos(props);
        if (node && pos !== null) {
          props.editor
            .chain()
            .focus()
            .setNodeSelection(pos)
            .updateAttributes("imageBlock", {
              isUploading: false,
            })
            .run();
        }
      }
    },
    [props, calculateWidthPercentage, uploadImage, setTemplateError]
  );

  return (
    <SortableItemWrapper
      id={props.node.attrs.id}
      className={cn(props.node.attrs.isSelected && "selected-element")}
      onClick={handleSelect}
      editor={props.editor}
    >
      <ImageBlockComponent
        {...(props.node.attrs as ImageBlockProps)}
        onFileSelect={handleFileSelect}
      />
    </SortableItemWrapper>
  );
};
