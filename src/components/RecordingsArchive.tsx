import React, { useEffect, useRef, useState } from "react";
import { Download, Pause, Play, Trash2, Pencil, Check, X, CassetteTape } from "lucide-react";
import type { RecordingEntry } from "../types/radio";
import { formatBytes, formatDuration } from "../data/presets";
import { triggerRecordingDownload } from "../lib/recordingsDb";
import type { AppLang } from "../lib/i18n";

interface RecordingsArchiveProps {
  recordings: RecordingEntry[];
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onStartPlayback: () => void; // pause live radio when playing a saved recording
  lang?: AppLang;
}

export const RecordingsArchive: React.FC<RecordingsArchiveProps> = ({
  recordings,
  onDelete,
  onRename,
  onStartPlayback,
  lang = "el",
}) => {
  const isEn = lang === "en";
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [progress, setProgress] = useState<Record<string, number>>({});
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
      audioRef.current?.pause();
    };
  }, []);

  const handleTogglePlay = (rec: RecordingEntry) => {
    if (!rec.blob) return;

    if (playingId === rec.id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }

    onStartPlayback();
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }

    const url = URL.createObjectURL(rec.blob);
    objectUrlRef.current = url;

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }

    const audio = audioRef.current;
    audio.src = url;
    audio.ontimeupdate = () => {
      if (audio.duration > 0) {
        setProgress((prev) => ({
          ...prev,
          [rec.id]: (audio.currentTime / audio.duration) * 100,
        }));
      }
    };
    audio.onended = () => {
      setPlayingId(null);
      setProgress((prev) => ({ ...prev, [rec.id]: 0 }));
    };

    void audio.play();
    setPlayingId(rec.id);
  };

  const handleDownload = (rec: RecordingEntry) => {
    triggerRecordingDownload(rec);
  };

  const beginEdit = (rec: RecordingEntry) => {
    setEditingId(rec.id);
    setEditTitle(rec.trackTitle);
  };

  const commitEdit = (id: string) => {
    if (editTitle.trim()) {
      onRename(id, editTitle.trim());
    }
    setEditingId(null);
  };

  if (recordings.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--canvas-elevated)] px-6 py-14 text-center">
        <CassetteTape className="w-10 h-10 text-[var(--ink-subtle)] mx-auto mb-3" />
        <h3 className="font-display text-xl text-[var(--ink)]">
          {isEn ? "No recordings yet" : "Δεν υπάρχουν ηχογραφήσεις ακόμα"}
        </h3>
        <p className="mt-1.5 text-sm text-[var(--ink-muted)] max-w-md mx-auto leading-relaxed">
          {isEn
            ? "While listening to any station, press the Record button on the receiver to save the broadcast locally on your device."
            : "Όταν ακούς οποιονδήποτε σταθμό, πάτα το κουμπί «Ηχογράφηση» στον δέκτη για να αποθηκεύσεις την εκπομπή τοπικά στη συσκευή σου."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {recordings.map((rec) => {
        const isCurrent = playingId === rec.id;
        const pct = progress[rec.id] || 0;
        const dateStr = new Date(rec.createdAt).toLocaleString(isEn ? "en-GB" : "el-GR", {
          day: "2-digit",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        });

        return (
          <div
            key={rec.id}
            className="rounded-lg bg-[var(--surface)] border border-[var(--border)] p-4 transition-colors hover:border-[var(--border-strong)]"
          >
            <div className="flex items-center gap-3.5">
              <button
                type="button"
                onClick={() => handleTogglePlay(rec)}
                className={`w-11 h-11 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer ${
                  isCurrent
                    ? "bg-[var(--accent)] text-[var(--accent-ink)]"
                    : "bg-[var(--surface-sunk)] border border-[var(--border-strong)] text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                }`}
                aria-label={
                  isCurrent
                    ? isEn
                      ? "Pause recording"
                      : "Παύση εγγραφής"
                    : isEn
                    ? "Play recording"
                    : "Αναπαραγωγή εγγραφής"
                }
              >
                {isCurrent ? (
                  <Pause className="w-4 h-4 fill-current" />
                ) : (
                  <Play className="w-4 h-4 fill-current ml-0.5" />
                )}
              </button>

              <div className="flex-1 min-w-0">
                {editingId === rec.id ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") commitEdit(rec.id);
                        if (e.key === "Escape") setEditingId(null);
                      }}
                      className="flex-1 px-2.5 py-1 text-sm rounded bg-[var(--surface-sunk)] border border-[var(--accent)] text-[var(--ink)] focus:outline-none"
                      autoFocus
                    />
                    <button
                      type="button"
                      onClick={() => commitEdit(rec.id)}
                      className="w-8 h-8 rounded flex items-center justify-center text-[var(--stereo)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      aria-label={isEn ? "Save name" : "Αποθήκευση ονόματος"}
                    >
                      <Check className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="w-8 h-8 rounded flex items-center justify-center text-[var(--ink-subtle)] hover:bg-[var(--surface-hover)] cursor-pointer"
                      aria-label={isEn ? "Cancel" : "Ακύρωση"}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ) : (
                  <div className="flex items-baseline justify-between gap-3">
                    <h4 className="font-semibold text-sm text-[var(--ink)] truncate">
                      {rec.trackTitle}
                    </h4>
                    <span className="font-mono text-xs tabular-nums text-[var(--ink-muted)] shrink-0">
                      {formatDuration(rec.durationSec)}
                    </span>
                  </div>
                )}

                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                  <span>{rec.stationName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{dateStr}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{formatBytes(rec.sizeBytes)}</span>
                </div>

                {/* Playback progress bar */}
                <div className="mt-2.5 h-1 w-full rounded-full bg-[var(--surface-sunk)] overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent)] transition-all duration-150"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => beginEdit(rec)}
                  className="w-9 h-9 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--ink)] hover:bg-[var(--surface-hover)] cursor-pointer"
                  title={isEn ? "Rename" : "Μετονομασία"}
                  aria-label={isEn ? "Rename recording" : "Μετονομασία εγγραφής"}
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDownload(rec)}
                  className="w-9 h-9 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--accent)] hover:bg-[var(--surface-hover)] cursor-pointer"
                  title={isEn ? "Download file" : "Λήψη αρχείου"}
                  aria-label={isEn ? "Download recording" : "Λήψη εγγραφής"}
                >
                  <Download className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (playingId === rec.id) {
                      audioRef.current?.pause();
                      setPlayingId(null);
                    }
                    onDelete(rec.id);
                  }}
                  className="w-9 h-9 rounded-md flex items-center justify-center text-[var(--ink-subtle)] hover:text-[var(--record)] hover:bg-[var(--surface-hover)] cursor-pointer"
                  title={isEn ? "Delete" : "Διαγραφή"}
                  aria-label={isEn ? "Delete recording" : "Διαγραφή εγγραφής"}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
