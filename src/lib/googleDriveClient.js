import { getSupabase } from "@/lib/supabaseClient";

const DRIVE_SCOPE = "https://www.googleapis.com/auth/drive.file";
const TOKEN_STORAGE_KEY = "google_drive_provider_token";

/**
 * Starts Google OAuth via Supabase with Google Drive file scope
 * so the user is logged in and connected to Google Drive in one step.
 */
export async function connectGoogleDrive() {
  const supabase = await getSupabase();
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      scopes: DRIVE_SCOPE,
      redirectTo: window.location.href,
      queryParams: {
        access_type: "offline",
        prompt: "consent",
      },
    },
  });
  if (error) throw error;
}

/**
 * Returns the current Google OAuth access token from Supabase session
 * (or triggers Google OAuth login if not connected yet).
 */
export async function getGoogleDriveAccessToken() {
  const supabase = await getSupabase();
  const { data: { session } } = await supabase.auth.getSession();

  const token = session?.provider_token || localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token) {
    return token;
  }

  // Not connected with Google Drive scope yet — redirect to Google login
  await connectGoogleDrive();
  throw new Error("Redirecting to Google login to connect Google Drive...");
}

/**
 * Checks whether a Google Drive token is currently available.
 */
export async function isGoogleDriveConnected() {
  try {
    const supabase = await getSupabase();
    const { data: { session } } = await supabase.auth.getSession();
    return Boolean(session?.provider_token || localStorage.getItem(TOKEN_STORAGE_KEY));
  } catch {
    return false;
  }
}

/**
 * Uploads a file directly to Google Drive using the Resumable Upload API.
 * Supports large files (>50 MB) and reports real-time upload progress.
 *
 * @param {File} file
 * @param {Object} [options]
 * @param {(percent: number) => void} [options.onProgress]
 * @returns {Promise<{ file_url: string, download_url?: string, drive_file_id: string }>}
 */
export async function uploadFileToGoogleDrive(file, { onProgress } = {}) {
  const accessToken = await getGoogleDriveAccessToken();
  onProgress?.(2);

  // 1. Initiate resumable upload session
  const metadata = {
    name: file.name,
    mimeType: file.type || "application/octet-stream",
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
    await connectGoogleDrive();
    throw new Error("Google Drive session expired. Redirecting to Google login...");
  }

  if (!initRes.ok) {
    const errText = await initRes.text().catch(() => "");
    throw new Error(`Failed to start Google Drive upload (${initRes.status}): ${errText}`);
  }

  const uploadUrl = initRes.headers.get("Location");
  if (!uploadUrl) {
    throw new Error("Google Drive did not return a resumable upload URL.");
  }

  // 2. Upload file bytes via XMLHttpRequest for real-time progress events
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

  // 3. Make file accessible to anyone with the link (best-effort)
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
    // Non-fatal: file is still uploaded to the user's Drive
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

const BACKUP_FOLDER_NAME = "MyWork-Backups";

async function getOrCreateBackupFolder(accessToken) {
  const q = encodeURIComponent(
    `name='${BACKUP_FOLDER_NAME}' and mimeType='application/vnd.google-apps.folder' and trashed=false`
  );
  const listRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (listRes.status === 401) {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    throw new Error("Google Drive session expired. Please reconnect Google Drive.");
  }
  const listData = await listRes.json();
  if (listData.files?.length > 0) {
    return listData.files[0].id;
  }

  const createRes = await fetch("https://www.googleapis.com/drive/v3/files", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: BACKUP_FOLDER_NAME,
      mimeType: "application/vnd.google-apps.folder",
    }),
  });
  const created = await createRes.json();
  return created.id;
}

/**
 * Uploads a JSON backup snapshot to the user's Google Drive (MyWork-Backups folder).
 */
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

/**
 * Lists backup JSON files stored in the user's Google Drive MyWork-Backups folder.
 */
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

/**
 * Downloads and parses a backup JSON file from Google Drive.
 */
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
