// Tải ảnh lên từ form admin (Ngày 26 A2/A3) — client only.
// Dùng XMLHttpRequest để có tiến độ từng ảnh (fetch không báo
// tiến độ upload); cùng nguồn nên cookie phiên gửi kèm mặc định.
import { prepareUploadFile } from "@/lib/client-image";

export type UploadResult = {
  url: string;
  thumbUrl: string | null;
};

type UploadResponse = {
  ok?: unknown;
  url?: unknown;
  thumbUrl?: unknown;
  error?: unknown;
};

/** Gửi một file đã chuẩn bị (thu nhỏ nếu cần) lên route upload.
 *  `onProgress` nhận 0–100. Trả URL hiển thị + thu nhỏ; lỗi ném
 *  Error với thông báo tiếng Việt từ máy chủ. */
export async function uploadImageFile(
  file: File,
  endpoint: string,
  extraFields: Record<string, string> = {},
  onProgress?: (percent: number) => void,
): Promise<{ result: UploadResult; note: string | null }> {
  const prepared = await prepareUploadFile(file);
  const form = new FormData();
  for (const [k, v] of Object.entries(extraFields)) form.append(k, v);
  form.append("file", prepared.blob, prepared.name);
  const result = await new Promise<UploadResult>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint);
    xhr.responseType = "json";
    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable && event.total > 0) {
          onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
        }
      };
    }
    xhr.onload = () => {
      const data = (xhr.response ?? {}) as UploadResponse;
      if (
        xhr.status >= 200 &&
        xhr.status < 300 &&
        data.ok === true &&
        typeof data.url === "string"
      ) {
        resolve({
          url: data.url,
          thumbUrl: typeof data.thumbUrl === "string" ? data.thumbUrl : null,
        });
        return;
      }
      reject(
        new Error(
          typeof data.error === "string" && data.error !== ""
            ? data.error
            : "Không tải được ảnh, vui lòng thử lại.",
        ),
      );
    };
    xhr.onerror = () => reject(new Error("Không kết nối được máy chủ, vui lòng thử lại."));
    xhr.send(form);
  });
  return { result, note: prepared.note };
}
