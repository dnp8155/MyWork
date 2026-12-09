import React, { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import {
  backupToGoogleDrive,
  isGoogleDriveConnected,
  listGoogleDriveBackups,
  restoreFromGoogleDrive,
} from "@/lib/googleDriveClient";
import { useToast } from "@/components/ui/use-toast";
import Upload3DFiller from "@/components/ui/Upload3DFiller";
import { CloudUpload, RotateCcw, RefreshCw, CheckCircle2 } from "lucide-react";

const AUTO_BACKUP_INTERVAL_MS = 24 * 60 * 60 * 1000; // 24 hours
const ENTITIES_TO_BACKUP = ["Project", "ProjectDocument", "Client", "Invoice", "Payment", "Expense"];

async function collectSnapshot() {
  const data = {};
  for (const name of ENTITIES_TO_BACKUP) {
    try {
      if (base44.entities?.[name]?.list) {
        data[name] = await base44.entities[name].list();
      }
    } catch {
      data[name] = [];
    }
  }
  return {
    version: 1,
    createdAt: new Date().toISOString(),
    entities: data,
  };
}

export default function GoogleDriveBackupPanel({ onRestored }) {
  const { toast } = useToast();
  const [backingUp, setBackingUp] = useState(false);
  const [loadingList, setLoadingList] = useState(false);
  const [restoringId, setRestoringId] = useState(null);
  const [backups, setBackups] = useState([]);
  const [showList, setShowList] = useState(false);
  const [fillerProgress, setFillerProgress] = useState(0);
  const [lastBackup, setLastBackup] = useState(() => {
    const ts = localStorage.getItem("mywork_last_drive_backup");
    return ts ? new Date(Number(ts)) : null;
  });

  // Auto-backup in background if connected and >24h since last backup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const connected = await isGoogleDriveConnected();
      if (!connected || cancelled) return;
      const lastTs = Number(localStorage.getItem("mywork_last_drive_backup") || 0);
      if (Date.now() - lastTs > AUTO_BACKUP_INTERVAL_MS) {
        try {
          const snapshot = await collectSnapshot();
          await backupToGoogleDrive(snapshot);
          if (!cancelled) {
            setLastBackup(new Date());
          }
        } catch {
          // Silent background auto-backup failure
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleBackupNow = async () => {
    setBackingUp(true);
    setFillerProgress(25);
    try {
      const snapshot = await collectSnapshot();
      setFillerProgress(65);
      await backupToGoogleDrive(snapshot);
      setFillerProgress(100);
      setLastBackup(new Date());
      toast({ title: "Backup saved to Google Drive (MyWork-Backups)" });
      if (showList) {
        const files = await listGoogleDriveBackups();
        setBackups(files);
      }
    } catch (err) {
      toast({ title: "Backup failed", description: err.message, variant: "destructive" });
    } finally {
      setBackingUp(false);
    }
  };

  const handleToggleRestoreList = async () => {
    if (showList) {
      setShowList(false);
      return;
    }
    setShowList(true);
    setLoadingList(true);
    try {
      const files = await listGoogleDriveBackups();
      setBackups(files);
    } catch (err) {
      toast({ title: "Could not load backups", description: err.message, variant: "destructive" });
    } finally {
      setLoadingList(false);
    }
  };

  const handleRestore = async (file) => {
    if (!window.confirm(`Restore backup "${file.name}" from Google Drive? Existing records will be preserved and missing ones will be added.`)) {
      return;
    }
    setRestoringId(file.id);
    setFillerProgress(25);
    try {
      const snapshot = await restoreFromGoogleDrive(file.id);
      setFillerProgress(60);
      const entities = snapshot?.entities || {};
      let restoredCount = 0;

      for (const [name, records] of Object.entries(entities)) {
        const api = base44.entities?.[name];
        if (!api?.create || !Array.isArray(records)) continue;
        const existing = (await api.list().catch(() => [])) || [];
        const existingIds = new Set(existing.map((r) => r.id));

        for (const rec of records) {
          if (!existingIds.has(rec.id)) {
            const { id, created_date, updated_date, ...payload } = rec;
            await api.create(payload).catch(() => {});
            restoredCount++;
          }
        }
      }

      setFillerProgress(100);
      toast({ title: `Restore complete (${restoredCount} items restored)` });
      onRestored?.();
    } catch (err) {
      toast({ title: "Restore failed", description: err.message, variant: "destructive" });
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
      <Upload3DFiller
        open={backingUp || Boolean(restoringId)}
        progress={fillerProgress}
        fileName={backingUp ? "Backing up workspace to Google Drive..." : "Restoring backup from Google Drive..."}
      />
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>
            Auto-Backup to Google Drive
            {lastBackup ? ` · Last: ${lastBackup.toLocaleString()}` : " · Ready"}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBackupNow}
            disabled={backingUp}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-medium transition disabled:opacity-50"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            {backingUp ? "Backing up..." : "Backup Now"}
          </button>
          <button
            type="button"
            onClick={handleToggleRestoreList}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 text-xs font-medium transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            {showList ? "Hide Backups" : "Restore from Drive"}
          </button>
        </div>
      </div>

      {showList && (
        <div className="border-t border-slate-200 pt-2.5 space-y-1.5">
          {loadingList ? (
            <div className="flex items-center gap-2 text-xs text-slate-500 py-2">
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              Loading backups from Google Drive...
            </div>
          ) : backups.length === 0 ? (
            <p className="text-xs text-slate-400 py-1">No backups found in MyWork-Backups yet.</p>
          ) : (
            backups.map((b) => (
              <div
                key={b.id}
                className="flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-slate-800 truncate">{b.name}</p>
                  <p className="text-slate-400">
                    {b.createdTime ? new Date(b.createdTime).toLocaleString() : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRestore(b)}
                  disabled={restoringId === b.id}
                  className="px-2.5 py-1 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white font-medium shrink-0 disabled:opacity-50"
                >
                  {restoringId === b.id ? "Restoring..." : "Restore"}
                </button>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
