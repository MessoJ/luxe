import { beforeEach, describe, expect, it, vi } from "vitest";

const { putMock, delMock } = vi.hoisted(() => ({
  putMock: vi.fn(),
  delMock: vi.fn(),
}));

vi.mock("@vercel/blob", () => ({
  put: putMock,
  del: delMock,
}));

import { VercelBlobFileService } from "../src/modules/luxe-vercel-blob-file/service";

describe("VercelBlobFileService", () => {
  beforeEach(() => {
    putMock.mockReset();
    delMock.mockReset();
  });

  it("uploads base64 files to public Vercel Blob storage and returns url/key", async () => {
    putMock.mockResolvedValue({
      url: "https://example.public.blob.vercel-storage.com/luxe/bra-abc.jpeg",
    });

    const service = new VercelBlobFileService(
      {},
      { token: "vercel_blob_rw_test_123" },
    );

    const content = Buffer.from("hello-image").toString("base64");
    const result = await service.upload({
      filename: "/bra.jpeg",
      mimeType: "image/jpeg",
      content,
      access: "public",
    });

    expect(putMock).toHaveBeenCalledWith(
      "luxe/bra.jpeg",
      Buffer.from("hello-image"),
      {
        access: "public",
        contentType: "image/jpeg",
        token: "vercel_blob_rw_test_123",
        addRandomSuffix: true,
      },
    );
    expect(result).toEqual({
      url: "https://example.public.blob.vercel-storage.com/luxe/bra-abc.jpeg",
      key: "https://example.public.blob.vercel-storage.com/luxe/bra-abc.jpeg",
    });
  });

  it("deletes single and multiple blob keys", async () => {
    delMock.mockResolvedValue(undefined);
    const service = new VercelBlobFileService(
      {},
      { token: "vercel_blob_rw_test_123" },
    );

    await service.delete([
      { fileKey: "https://example.public.blob.vercel-storage.com/a.jpeg" },
      { fileKey: "https://example.public.blob.vercel-storage.com/b.jpeg" },
    ]);

    expect(delMock).toHaveBeenCalledWith(
      [
        "https://example.public.blob.vercel-storage.com/a.jpeg",
        "https://example.public.blob.vercel-storage.com/b.jpeg",
      ],
      { token: "vercel_blob_rw_test_123" },
    );
  });

  it("returns the blob URL from getPresignedDownloadUrl", async () => {
    const service = new VercelBlobFileService(
      {},
      { token: "vercel_blob_rw_test_123" },
    );

    const url = await service.getPresignedDownloadUrl({
      fileKey: "https://example.public.blob.vercel-storage.com/a.jpeg",
    });

    expect(url).toBe("https://example.public.blob.vercel-storage.com/a.jpeg");
  });
});
