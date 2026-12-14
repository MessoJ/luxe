import { del, put } from "@vercel/blob";
import type { FileTypes } from "@medusajs/framework/types";
import {
  AbstractFileProviderService,
  MedusaError,
} from "@medusajs/framework/utils";
import { PassThrough, Readable, type Writable } from "node:stream";

export type VercelBlobFileServiceOptions = {
  token?: string;
  access?: "public";
  prefix?: string;
};

/**
 * Medusa File Module provider backed by Vercel Blob so uploaded catalog,
 * review, and lookbook assets persist across ephemeral container deployments.
 */
export class VercelBlobFileService extends AbstractFileProviderService {
  static identifier = "luxe-vercel-blob";

  private readonly token_?: string;
  private readonly prefix_: string;

  constructor(_: unknown, options: VercelBlobFileServiceOptions = {}) {
    super();
    this.token_ = options.token || process.env.BLOB_READ_WRITE_TOKEN;
    this.prefix_ = (options.prefix || "luxe").replace(/^\/+|\/+$/g, "");
  }

  private getTokenOrThrow(): string {
    const token = this.token_ || process.env.BLOB_READ_WRITE_TOKEN;
    if (!token) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "BLOB_READ_WRITE_TOKEN is required to upload files to Vercel Blob.",
      );
    }
    return token;
  }

  private buildPathname(filename: string): string {
    const clean = filename.replace(/^\/+/, "");
    return this.prefix_ ? `${this.prefix_}/${clean}` : clean;
  }

  async upload(
    file: FileTypes.ProviderUploadFileDTO,
  ): Promise<FileTypes.ProviderFileResultDTO> {
    if (!file?.filename) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "A filename is required to upload a file.",
      );
    }

    const token = this.getTokenOrThrow();
    const rawContent = file.content as string | Buffer;
    const buffer = Buffer.isBuffer(rawContent)
      ? rawContent
      : Buffer.from(rawContent || "", "base64");

    const blob = await put(this.buildPathname(file.filename), buffer, {
      access: "public",
      contentType: file.mimeType || undefined,
      token,
      addRandomSuffix: true,
    });

    return {
      url: blob.url,
      key: blob.url,
    };
  }

  async delete(
    files: FileTypes.ProviderDeleteFileDTO | FileTypes.ProviderDeleteFileDTO[],
  ): Promise<void> {
    const list = Array.isArray(files) ? files : [files];
    const keys = list
      .map((entry) => entry?.fileKey)
      .filter((key): key is string => Boolean(key));

    if (keys.length === 0) {
      return;
    }

    const token = this.getTokenOrThrow();
    await del(keys, { token });
  }

  async getPresignedDownloadUrl(
    file: FileTypes.ProviderGetFileDTO,
  ): Promise<string> {
    return file.fileKey;
  }

  async getAsBuffer(file: FileTypes.ProviderGetFileDTO): Promise<Buffer> {
    const response = await fetch(file.fileKey);
    if (!response.ok) {
      throw new MedusaError(
        MedusaError.Types.NOT_FOUND,
        `Could not download file from Vercel Blob (${response.status}).`,
      );
    }
    return Buffer.from(await response.arrayBuffer());
  }

  async getDownloadStream(
    file: FileTypes.ProviderGetFileDTO,
  ): Promise<Readable> {
    const buffer = await this.getAsBuffer(file);
    return Readable.from(buffer);
  }

  async getUploadStream(fileData: FileTypes.ProviderUploadStreamDTO): Promise<{
    writeStream: Writable;
    promise: Promise<FileTypes.ProviderFileResultDTO>;
    url: string;
    fileKey: string;
  }> {
    const token = this.getTokenOrThrow();
    const pathname = this.buildPathname(fileData.filename);
    const writeStream = new PassThrough();
    const chunks: Buffer[] = [];

    const promise = new Promise<FileTypes.ProviderFileResultDTO>(
      (resolve, reject) => {
        writeStream.on("data", (chunk: Buffer | string) => {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        });
        writeStream.on("error", reject);
        writeStream.on("end", () => {
          void put(pathname, Buffer.concat(chunks), {
            access: "public",
            contentType: fileData.mimeType || undefined,
            token,
            addRandomSuffix: true,
          })
            .then((blob) =>
              resolve({
                url: blob.url,
                key: blob.url,
              }),
            )
            .catch(reject);
        });
      },
    );

    return {
      writeStream,
      promise,
      url: pathname,
      fileKey: pathname,
    };
  }
}
