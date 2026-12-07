import React, { useEffect, useState } from "react";
import {
  connectGoogleDrive,
  getGoogleClientId,
  isGoogleDriveConnected,
  setGoogleClientId,
} from "@/lib/googleDriveClient";
import GoogleDriveBackupPanel from "@/components/ui/GoogleDriveBackupPanel";
import { useToast } from "@/components/ui/use-toast";
import { HardDrive, CloudUpload, CheckCircle2, ShieldCheck } from "lucide-react";

export default function BackupRestore() {
  const { toast } = useToast();
  const [driveConnected, setDriveConnected] = useState(false);
  const [clientIdInput, setClientIdInput] = useState(() => getGoogleClientId());

  useEffect(() => {
    isGoogleDriveConnected().then(setDriveConnected);
  }, []);

  const handleConnectDrive = async () => {
    try {
      if (clientIdInput.trim()) {
        setGoogleClientId(clientIdInput.trim());
      }
      await connectGoogleDrive();
      setDriveConnected(true);
      toast({ title: "Google Drive Connected!" });
    } catch (err) {
      toast({
        title: "Google Drive connection failed",
        description: err.message,
        variant: "destructive",
      });
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2.5">
          <CloudUpload className="w-6 h-6 text-indigo-600" />
          Backup & Restore
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Connect your Google Drive to store large documents (50 MB+) and keep automatic backups of your workspace.
        </p>
      </div>

      {/* Google Drive Connection Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center justify-between flex-wrap gap-4 shadow-sm">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
            <HardDrive className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Google Drive Storage</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Each user connects their own Google Drive. Backups are saved in your{" "}
              <span className="font-mono text-slate-700">MyWork-Backups</span> folder.
            </p>
          </div>
        </div>

        {driveConnected ? (
          <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold">
            <CheckCircle2 className="w-4 h-4" />
            Google Drive Connected
          </span>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            {!import.meta.env.VITE_GOOGLE_CLIENT_ID && (
              <input
                type="text"
                value={clientIdInput}
                onChange={(e) => setClientIdInput(e.target.value)}
                placeholder="Paste Google OAuth Client ID..."
                className="px-3 py-2 rounded-xl border border-slate-300 text-xs w-64 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            )}
            <button
              type="button"
              onClick={handleConnectDrive}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm transition"
            >
              <HardDrive className="w-4 h-4" />
              Connect Google Drive
            </button>
          </div>
        )}
      </div>

      {/* Backup & Restore Panel */}
      {driveConnected ? (
        <GoogleDriveBackupPanel />
      ) : (
        <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-8 text-center space-y-2">
          <ShieldCheck className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-700">
            Connect Google Drive above to enable Auto-Backup & Restore
          </p>
          <p className="text-xs text-slate-500">
            Once connected, your projects, clients, invoices, and documents metadata will automatically back up every 24 hours.
          </p>
        </div>
      )}
    </div>
  );
}
