<script lang="ts">
  import { BlockEditor, defineBlocks, type Block } from "@codeatlasdev/ui/content";

  // A shape another renderer already reads: nothing about it changes.
  const set = defineBlocks({
    image: {
      label: "Picture",
      fields: {
        image: {
          kind: "object",
          label: "Picture",
          fields: {
            src: {
              kind: "image",
              label: "Picture address",
              upload: async (file, progress) => {
                for (const done of [0.3, 0.7, 1]) {
                  await new Promise((r) => setTimeout(r, 300));
                  progress?.(done);
                }
                return `/uploads/${encodeURIComponent(file.name)}`;
              },
            },
            alt: { kind: "short", label: "Alternative text" },
          },
        },
      },
    },
    download: {
      label: "Download",
      fields: {
        fileId: {
          kind: "select",
          label: "Attachment",
          options: [
            { value: 7, label: "Terms of use.pdf" },
            { value: 9, label: "Price list.pdf" },
          ],
        },
      },
    },
  });

  let blocks = $state<Block[]>([
    { id: "a", type: "image", image: { src: "", alt: "Shop front", focal: 0.4 } },
    { id: "b", type: "download", fileId: 9 },
  ]);
</script>

<BlockEditor bind:blocks {set} label="Content" />
