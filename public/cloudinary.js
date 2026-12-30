/**
 * Direct browser-to-Cloudinary unsigned uploader + client image compression.
 * Note: Cloudinary stores BOTH video AND audio under resource_type "video".
 */
import { APP_CONFIG, isCloudinaryConfigured } from "./config.js";

export async function compressImage(file) {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  const maxDim = APP_CONFIG.limits.maxPhotoDimension;

  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width >= height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (!blob || blob.size >= file.size) {
            resolve(file);
          } else {
            resolve(
              new File([blob], file.name.replace(/\.\w+$/, ".jpg"), {
                type: "image/jpeg"
              })
            );
          }
        },
        "image/jpeg",
        APP_CONFIG.limits.photoQuality
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(file);
    };
    img.src = url;
  });
}

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export function validateSafeMediaUrl(url) {
  if (typeof url !== "string") return "";
  if (url.startsWith("https://")) return url;
  // Allow data URLs only for local preview mode before Cloudinary is wired
  if (!isCloudinaryConfigured() && url.startsWith("data:")) return url;
  return "";
}

/**
 * Uploads a single photo, video, or audio file.
 * Falls back to local data URL only when Cloudinary placeholders are untouched.
 */
export async function uploadMediaFile(file, kind, onProgress) {
  const prepared = kind === "image" ? await compressImage(file) : file;
  const maxBytes =
    kind === "image"
      ? APP_CONFIG.limits.maxPhotoMB * 1024 * 1024
      : kind === "video"
        ? APP_CONFIG.limits.maxVideoMB * 1024 * 1024
        : APP_CONFIG.limits.maxAudioMB * 1024 * 1024;

  if (prepared.size > maxBytes) {
    throw new Error(
      `${kind === "image" ? "Photo" : kind === "video" ? "Video" : "Audio"} exceeds the ${
        maxBytes / (1024 * 1024)
      } MB limit.`
    );
  }

  // Local test mode when user hasn't added Cloudinary yet
  if (!isCloudinaryConfigured()) {
    if (prepared.size > 4 * 1024 * 1024) {
      throw new Error(
        "In Local Preview Mode (before adding Cloudinary in config.js), files must be under 4 MB."
      );
    }
    if (onProgress) onProgress(100);
    const dataUrl = await fileToDataUrl(prepared);
    return { url: dataUrl, mime: prepared.type || kind, name: prepared.name };
  }

  // Cloudinary uses /video/upload for BOTH video and audio assets
  const resourceType = kind === "image" ? "image" : "video";
  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
    APP_CONFIG.cloudinary.cloudName
  )}/${resourceType}/upload`;

  const formData = new FormData();
  formData.append("file", prepared);
  formData.append("upload_preset", APP_CONFIG.cloudinary.uploadPreset);
  if (APP_CONFIG.cloudinary.folder) {
    formData.append("folder", APP_CONFIG.cloudinary.folder);
  }

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", endpoint, true);

    xhr.upload.onprogress = (evt) => {
      if (evt.lengthComputable && onProgress) {
        onProgress(Math.round((evt.loaded / evt.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const res = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300 && res.secure_url) {
          resolve({
            url: res.secure_url,
            mime: prepared.type || kind,
            name: prepared.name,
            duration: res.duration || null
          });
        } else {
          reject(new Error(res.error?.message || "Cloudinary upload failed."));
        }
      } catch {
        reject(new Error("Invalid response from media host."));
      }
    };

    xhr.onerror = () => reject(new Error("Network error while uploading media."));
    xhr.send(formData);
  });
}
