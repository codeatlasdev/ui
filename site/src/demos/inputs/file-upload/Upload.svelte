<script lang="ts">
  import { FileUpload, type UploadContext } from "@codeatlasdev/ui";

  let photos = $state<{ name: string; url: string; type: string }[]>([]);

  /** Stands for a PUT to a signed URL. */
  async function upload(file: File, { onprogress, signal }: UploadContext) {
    for (let done = 1; done <= 5 && !signal.aborted; done++) {
      await new Promise((resolve) => setTimeout(resolve, 200));
      onprogress(done / 5);
    }
    return { name: file.name, url: URL.createObjectURL(file), type: file.type };
  }
</script>

<FileUpload label="Product photos" accept="image/*" multiple capture reorderable cover {upload} bind:value={photos} />
