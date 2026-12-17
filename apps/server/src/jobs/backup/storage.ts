import { AwsClient } from "aws4fetch";

// Off-site object storage (Cloudflare R2 or Backblaze B2, S3-compatible). The key held by the host is WRITE-ONLY.
export interface ObjectStore {
  put(key: string, bytes: Uint8Array): Promise<void>;
}

export interface S3Settings {
  endpoint: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
}

export function s3Store(settings: S3Settings): ObjectStore {
  const client = new AwsClient({
    accessKeyId: settings.accessKeyId,
    secretAccessKey: settings.secretAccessKey,
    service: "s3",
    region: "auto",
  });
  return {
    async put(key, bytes) {
      const url = `${settings.endpoint.replace(/\/$/, "")}/${settings.bucket}/${key}`;
      const response = await client.fetch(url, { method: "PUT", body: new Uint8Array(bytes) });
      if (!response.ok) throw new Error(`Upload failed with status ${response.status}`);
    },
  };
}
