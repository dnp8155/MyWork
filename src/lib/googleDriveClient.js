const GIS_SCRIPT_URL = "https://accounts.google.com/gsi/client";
const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const TOKEN_STORAGE_KEY = "google_drive_access_token";
const TOKEN_EXPIRY_KEY = "google_drive_token_expiry";
const CLIENT_ID_STORAGE_KEY = "google_drive_client_id";

let gisLoadPromise = null;

function loadGisScript() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  if (gisLoadPromise) return gisLoadPromise;

  gisLoadPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SCRIPT_URL;
    script.async = true;
    script.defer = true;
    script.onload = () => resolve();
    script.onerror = () => {
      gisLoadPromise = null;
      reject(new Error("Failed to load Google Identity Services script."));
    };
    document.head.appendChild(script);
  });

  return gisLoadPromise;
}

const DEFAULT_GOOGLE_CLIENT_ID =
  "134306263818-ab06h2550iqc2aamuqqng6kquq0m4ich.apps.googleusercontent.com";

export function getGoogleClientId() {
  return (
    import.meta.env.VITE_GOOGLE_CLIENT_ID ||
    localStorage.getItem(CLIENT_ID_STORAGE_KEY) ||
    DEFAULT_GOOGLE_CLIENT_ID
  ).trim();
}

export function setGoogleClientId(clientId) {
  if (clientId?.trim()) {
    localStorage.setItem(CLIENT_ID_STORAGE_KEY, clientId.trim());
  }
}

/**
 * Checks whether a valid Google Drive token is currently available.
 */
export async function isGoogleDriveConnected() {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const expiry = Number(localStorage.getItem(TOKEN_EXPIRY_KEY) || 0);
  return Boolean(token && Date.now() < expiry - 60_000);
}

/**
 * Directly opens Google's OAuth popup (no Supabase) and requests Drive file access.
 */
export async function connectGoogleDrive() {
  const clientId = getGoogleClientId();
  if (!clientId) {
    throw new Error(
      "Google OAuth Client ID is missing. Please enter your Google Client ID or set VITE_GOOGLE_CLIENT_ID."
    );
  }

  await loadGisScript();

  return new Promise((resolve, reject) => {
    const tokenClient = window.google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_SCOPE,
      callback: (response) => {
        if (response.error) {
          reject(new Error(response.error_description || response.error));
          return;
        }
        const expiresInSec = Number(response.expires_in) || 3600;
        localStorage.setItem(TOKEN_STORAGE_KEY, response.access_token);
        localStorage.setItem(TOKEN_EXPIRY_KEY, String(Date.now() + expiresInSec * 1000));
        resolve(response.access_token);
      },
      error_callback: (err) => {
        reject(new Error(err?.message || "Google sign-in was cancelled or failed."));
      },
    });

    tokenClient.requestAccessToken({ prompt: "consent" });
  });
}

/**
 * Returns a valid Google Drive access token, or prompts Google login if needed.
 */
export async function getGoogleDriveAccessToken() {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  const expiry = Number(localStorage.getItem(TOKEN_EXPIRY_KEY) || 0);
  if (token && Date.now() < expiry - 60_000) {
    return token;
  }
  return await connectGoogleDrive();
}

const ROOT_FOLDER_NAME = "MyWork";
const BACKUP_FOLDER_NAME = "Backups";

async function getOrCreateFolder(accessToken, folderName, parentId = null) {
  const safeName = folderName.replace(/'/g, "\\'");
  const parentClause = parentId ? `'${parentId}' in parents and ` : "";
  const q = encodeURIComponent(
    `${parentClause}name='${safeName}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const listRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (listRes.status === 401) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
    throw new Error("Google Drive session expired. Please reconnect Google Drive.");
  }
  const listData = await listRes.json();
  if (listData.files?.length > 0) {
    return listData.files[0].id;
  }

  const body = {
    name: folderName,
    mimeType: "application/vnd.google-apps.folder",
  };
  if (parentId) {
    body.parents = [parentId];
  }

  const res = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
  const created = await res.json();
  return created.id;
}

async function getOrCreateMyWorkRootFolder(accessToken) {
  return getOrCreateFolder(accessToken, ROOT_FOLDER_NAME, null);
}

/**
 * Uploads a file directly to Google Drive using the Resumable Upload API.
 * Saves inside MyWork/<projectName> (or MyWork if no projectName).
 *
 * @param {File} file
 * @param {Object} [options]
 * @param {(percent: number) => void} [options.onProgress]
 * @param {string} [options.projectName]
 * @returns {Promise<{ file_url: string, download_url?: string, drive_file_id: string }>}
 */
export async function uploadFileToGoogleDrive(file, { onProgress, projectName } = {}) {
  const accessToken = await getGoogleDriveAccessToken();
  onProgress?.(2);

  const rootFolderId = await getOrCreateMyWorkRootFolder(accessToken);
  const targetFolderId = projectName?.trim()
    ? await getOrCreateFolder(accessToken, projectName.trim(), rootFolderId)
    : rootFolderId;

  const metadata = {
    name: file.name,
    mimeType: file.type || "application/octet-stream",
    parents: [targetFolderId],
  };

  const initRes = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,webViewLink,webContentLink",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Type": file.type || "application/octet-stream",
        "X-Upload-Content-Length": String(file.size),
      },
      body: JSON.stringify(metadata),
    }
  );

  if (initRes.status === 401) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(TOKEN_EXPIRY_KEY);
    throw new Error("Google Drive session expired. Please reconnect Google Drive.");
  }

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => "");
    throw new Error(`Failed to start Google Drive upload (${initRes.status}): ${errText}`);
  }

  const uploadUrl = initRes.headers.get("Location");
  if (!uploadUrl) {
    throw new Error("Google Drive did not return a resumable upload URL.");
  }

  const uploadedFile = await new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", uploadUrl, true);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        const pct = Math.min(98, Math.max(2, Math.round((event.loaded / event.total) * 96) + 2));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error("Invalid response from Google Drive after upload."));
        }
      } else {
        reject(new Error(`Google Drive upload failed (${xhr.status}): ${xhr.responseText}`));
      }
    };

    xhr.onerror = () => reject(new Error("Network error while uploading to Google Drive."));
    xhr.onabort = () => reject(new Error("Google Drive upload was aborted."));

    xhr.send(file);
  });

  try {
    await fetch(`https://www.googleapis.com/drive/v3/files/${uploadedFile.id}/permissions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ role: "reader", type: "anyone" }),
    });
  } catch {
    // Non-fatal
  }

  onProgress?.(100);

  return {
    drive_file_id: uploadedFile.id,
    file_url:
      uploadedFile.webViewLink ||
      uploadedFile.webContentLink ||
      `https://drive.google.com/file/d/${uploadedFile.id}/view`,
    download_url: uploadedFile.webContentLink || undefined,
  };
}

async function getOrCreateBackupFolder(accessToken) {
  const rootFolderId = await getOrCreateMyWorkRootFolder(accessToken);
  return getOrCreateFolder(accessToken, BACKUP_FOLDER_NAME, rootFolderId);
}

export async function backupToGoogleDrive(snapshotData) {
  const accessToken = await getGoogleDriveAccessToken();
  const folderId = await getOrCreateBackupFolder(accessToken);

  const fileName = `mywork-backup-${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
  const metadata = {
    name: fileName,
    mimeType: "application/json",
    parents: [folderId],
  };

  const form = new FormData();
  form.append("metadata", new Blob([JSON.stringify(metadata)], { type: "application/json" }));
  form.append("file", new Blob([JSON.stringify(snapshotData, null, 2)], { type: "application/json" }));

  const res = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,createdTime,size",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: form,
    }
  );

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Backup failed (${res.status}): ${errText}`);
  }

  localStorage.setItem("mywork_last_drive_backup", String(Date.now()));
  return await res.json();
}

export async function listGoogleDriveBackups() {
  const accessToken = await getGoogleDriveAccessToken();
  const folderId = await getOrCreateBackupFolder(accessToken);

  const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&orderBy=createdTime desc&fields=files(id,name,createdTime,size)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );

  if (!res.ok) {
    throw new Error("Failed to list Google Drive backups.");
  }
  const data = await res.json();
  return data.files || [];
}

export async function restoreFromGoogleDrive(fileId) {
  const accessToken = await getGoogleDriveAccessToken();
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) {
    throw new Error("Failed to download backup from Google Drive.");
  }
  return await res.json();
}

export function extractDriveFileId(fileIdOrUrl) {
  if (!fileIdOrUrl) return null;
  if (!fileIdOrUrl.includes("/")) return fileIdOrUrl;
  const dMatch = fileIdOrUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (dMatch) return dMatch[1];
  const idMatch = fileIdOrUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  return idMatch ? idMatch[1] : null;
}

/**
 * Deletes a file from Google Drive by file ID or Google Drive URL.
 */
export async function deleteFileFromGoogleDrive(fileIdOrUrl) {
  const fileId = extractDriveFileId(fileIdOrUrl);
  if (!fileId) return;
  const accessToken = await getGoogleDriveAccessToken();
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok && res.status !== 404) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Failed to delete from Google Drive (${res.status}): ${errText}`);
  }
}
