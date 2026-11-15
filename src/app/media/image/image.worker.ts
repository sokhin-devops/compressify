/// <reference lib="webworker" />
import { EncodeError, createThumbnail, encodeImage, offscreenHost } from './image-encoder';
import { ImageWorkerRequest, ImageWorkerResponse } from './image-worker.protocol';

/**
 * Image worker: decodes, resizes and encodes one image per message, off the
 * main thread. Blobs arrive by reference, so large files are not copied.
 */
addEventListener('message', async ({ data }: MessageEvent<ImageWorkerRequest>) => {
  let response: ImageWorkerResponse;
  try {
    const image =
      data.type === 'encode'
        ? await encodeImage(offscreenHost, data.file, data.options)
        : await createThumbnail(offscreenHost, data.file, data.size);
    response = { id: data.id, ok: true, image };
  } catch (error) {
    response =
      error instanceof EncodeError
        ? { id: data.id, ok: false, error: error.message, params: error.params }
        : { id: data.id, ok: false, error: 'job.error.encode', params: { detail: String(error) } };
  }
  postMessage(response);
});
