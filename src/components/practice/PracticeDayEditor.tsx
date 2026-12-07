import { useEffect, useRef, useState } from "react";
import { Camera, Save, UserX, X } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { diaryDayHours, diaryHours } from "@/lib/practice-diary";
import { diaryEditorDirty, validateDiaryPhotoSelection } from "@/lib/student-diary-ui";
import PracticeAttachments from "./PracticeAttachments";
import { PracticeAbsenceContact } from "./PracticeWorkplaceInfo";

export type Entry = Tables<"practice_diary_entries">;
type PendingPhoto = { file: File; url: string };
export type SaveDiaryDay = (input: {
  entry: Entry | null;
  workDate: string;
  from: string;
  to: string;
  description: string;
  absent: boolean;
  photos: File[];
  existingCount: number;
  onPhotoUploaded: (file: File) => void;
}) => Promise<boolean>;

export default function PracticeDayEditor({
  date,
  entry,
  entries,
  editable,
  busy,
  photosAvailable,
  defaults,
  workplaceContact,
  onSave,
  onDirtyChange,
  draftKey,
  saveError,
  registerSave,
}: {
  date: string;
  entry: Entry | null;
  entries: readonly Entry[];
  editable: boolean;
  busy: boolean;
  photosAvailable: boolean;
  defaults: { from: string; to: string };
  workplaceContact?: { name: string; contact: string };
  onSave: SaveDiaryDay;
  onDirtyChange?: (dirty: boolean) => void;
  draftKey?: string;
  saveError?: string;
  /** Week-level save: registers this editor's save; the function resolves null when nothing changed. */
  registerSave?: (key: string, save: (() => Promise<boolean | null>) | null) => void;
}) {
  const savedValues = {
    from: entry?.time_from.slice(0, 5) ?? defaults.from,
    to: entry?.time_to.slice(0, 5) ?? defaults.to,
    description: entry?.description ?? "",
    absent: entry?.absent ?? false,
  };
  const [initial] = useState(() => readDayDraft(editable ? draftKey : undefined) ?? savedValues);
  const [from, setFrom] = useState(initial.from);
  const [to, setTo] = useState(initial.to);
  const [description, setDescription] = useState(initial.description);
  const [absent, setAbsent] = useState(initial.absent);
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [existingCount, setExistingCount] = useState<number | null>(entry && photosAvailable ? null : 0);
  const [photoError, setPhotoError] = useState("");
  const [saved, setSaved] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const photosRef = useRef<PendingPhoto[]>([]);
  const dirtyCallback = useRef(onDirtyChange);
  const dirty = editable && diaryEditorDirty({ from, to, description, absent, pendingPhotos: photos.length }, savedValues);
  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => { dirtyCallback.current = onDirtyChange; }, [onDirtyChange]);
  useEffect(() => { dirtyCallback.current?.(dirty); }, [dirty]);
  const textDirty = editable && diaryEditorDirty({ from, to, description, absent, pendingPhotos: 0 }, savedValues);
  useEffect(() => {
    if (!draftKey || !editable) return;
    try {
      if (textDirty) localStorage.setItem(draftKey, JSON.stringify({ from, to, description, absent }));
      else localStorage.removeItem(draftKey);
    } catch { /* storage unavailable */ }
  }, [draftKey, editable, textDirty, from, to, description, absent]);
  useEffect(() => () => {
    for (const photo of photosRef.current) URL.revokeObjectURL(photo.url);
    dirtyCallback.current?.(false);
  }, []);

  let hours = 0;
  let total = 0;
  try {
    hours = diaryHours(from, to, absent);
    total = diaryDayHours({ id: entry?.id, work_date: date, time_from: from, time_to: to, absent }, entries);
  } catch { hours = 0; total = 0; }

  const removePhoto = (file: File) => {
    setPhotos(current => {
      const removed = current.find(photo => photo.file === file);
      if (removed) URL.revokeObjectURL(removed.url);
      return current.filter(photo => photo.file !== file);
    });
  };
  const addPhotos = (files: File[]) => {
    setPhotoError(""); setSaved(false);
    try {
      validateDiaryPhotoSelection((existingCount ?? 0) + photos.length, files);
      setPhotos(current => [...current, ...files.map(file => ({ file, url: URL.createObjectURL(file) }))]);
    } catch (error) { setPhotoError(error instanceof Error ? error.message : "Fotky se nepodařilo vybrat."); }
  };
  const toggleAbsence = () => {
    setSaved(false); setPhotoError("");
    if (!absent) {
      if (existingCount === null) { setPhotoError("Nejdřív počkej na načtení fotek dne."); return; }
      if (existingCount + photos.length > 0) { setPhotoError("Nejdřív odeber fotky dne."); return; }
    } else if (from === to) {
      setFrom(defaults.from); setTo(defaults.to);
    }
    setAbsent(value => !value);
  };
  const save = async () => {
    setSaved(false); setPhotoError("");
    const ok = await onSave({
      entry,
      workDate: date,
      from: absent ? "00:00" : from,
      to: absent ? "00:00" : to,
      description,
      absent,
      photos: absent ? [] : photos.map(photo => photo.file),
      existingCount: existingCount ?? 0,
      onPhotoUploaded: removePhoto,
    });
    if (ok) { setSaved(true); if (draftKey) { try { localStorage.removeItem(draftKey); } catch { /* ignore */ } } }
    return ok;
  };
  const saveRef = useRef(save); saveRef.current = save;
  const needsSave = dirty || (!entry && editable && description.trim().length > 0);
  const needsRef = useRef(needsSave); needsRef.current = needsSave;
  const validRef = useRef(absent || hours > 0); validRef.current = absent || hours > 0;
  const registerKey = `${date}:${entry?.id ?? "new"}`;
  useEffect(() => {
    if (!registerSave) return;
    registerSave(registerKey, async () => { if (!needsRef.current) return null; if (!validRef.current) return false; return saveRef.current(); });
    return () => registerSave(registerKey, null);
  }, [registerSave, registerKey]);
  const key = entry?.id ?? date;
  const photoCount = (existingCount ?? 0) + photos.length;

  if (!editable) return <div className="space-y-3">
    {entry ? entry.absent ? <>
      <p className="text-sm font-bold">Nebyl(a) jsem na praxi · 0 h</p>
      <p className="practice-entry-text">{entry.description || "Bez uvedeného důvodu."}</p>
    </> : <>
      <p className="text-sm font-bold">{entry.time_from.slice(0, 5)} – {entry.time_to.slice(0, 5)} · {(entry.hours ?? 0).toLocaleString("cs-CZ")} h</p>
      <p className="practice-entry-text">{entry.description || "Bez textového zápisu."}</p>
      <PracticeAttachments entryId={entry.id} editable={false} thumbnails available={photosAvailable} />
    </> : <p className="text-sm text-muted-foreground">Den nebyl zapsán.</p>}
  </div>;

  return <div className="space-y-4">
    {entry && <PracticeAttachments entryId={entry.id} editable={false} deletable={editable && !busy} thumbnails available={photosAvailable} onCountChange={setExistingCount} />}
    {!absent && <>
      <div className="grid grid-cols-2 gap-3">
        <div><Label htmlFor={`from-${key}`}>Od</Label><Input className="min-h-12 text-base" id={`from-${key}`} type="time" value={from} disabled={busy} onChange={event => { setFrom(event.target.value); setSaved(false); }} /></div>
        <div><Label htmlFor={`to-${key}`}>Do</Label><Input className="min-h-12 text-base" id={`to-${key}`} type="time" value={to} disabled={busy} onChange={event => { setTo(event.target.value); setSaved(false); }} /></div>
      </div>
      <p className="text-sm"><strong>{hours.toLocaleString("cs-CZ")} h</strong>{entries.some(item => item.work_date === date && item.id !== entry?.id) ? ` · celkem v tomto dni ${total.toLocaleString("cs-CZ")} h` : ""}</p>
    </>}
    <div><Label htmlFor={`description-${key}`}>{absent ? "Důvod (nepovinné)" : "Co jsi dnes dělal(a)?"}</Label><Textarea id={`description-${key}`} value={description} disabled={busy} onChange={event => { setDescription(event.target.value); setSaved(false); }} placeholder={absent ? "Například nemoc…" : "Co jsi dnes dělal(a)? Napiš pár vět…"} maxLength={10000} rows={4} /></div>
    {!absent && photosAvailable && <div className="space-y-3">
      <input ref={input} className="hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; addPhotos(files); }} />
      <Button className="practice-button-outline" variant="outline" disabled={busy || existingCount === null || photoCount >= 3} onClick={() => input.current?.click()}><Camera />+ Fotka (max. 3)</Button>
      {photos.length > 0 && <div className="flex flex-wrap gap-3" aria-label="Vybrané fotky">{photos.map(photo => <div className="practice-pending-photo" key={photo.url}><img src={photo.url} alt={photo.file.name} /><Button type="button" variant="secondary" size="icon" aria-label={`Odebrat fotku ${photo.file.name}`} disabled={busy} onClick={() => removePhoto(photo.file)}><X /></Button></div>)}</div>}
    </div>}
    {photoError && <p role="alert" className="text-sm text-destructive">{photoError}</p>}
    <div className="flex flex-wrap items-center gap-3">
      {!registerSave && <Button className="practice-button" disabled={busy || (!absent && hours <= 0)} onClick={() => void save()}><Save />{busy ? "Ukládám…" : "Uložit den"}</Button>}
      <Button className="practice-button-outline" variant="outline" disabled={busy} onClick={toggleAbsence}><UserX />{absent ? "Zpět na běžný zápis" : "Nebyl(a) jsem na praxi"}</Button>
      {saveError && <p role="alert" className="w-full text-sm text-destructive">{saveError}</p>}
      {dirty && <p className="text-sm text-muted-foreground">Neuložené změny</p>}{saved && !dirty && <p role="status" className="text-sm font-bold text-[var(--practice-ok-text)]">Den byl uložen.</p>}
    </div>
    {workplaceContact && <PracticeAbsenceContact name={workplaceContact.name} contact={workplaceContact.contact} />}
  </div>;
}

type DayDraft = { from: string; to: string; description: string; absent: boolean };
function readDayDraft(key?: string): DayDraft | null {
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw);
    if (typeof v?.from !== "string" || typeof v?.to !== "string" || typeof v?.description !== "string" || typeof v?.absent !== "boolean") return null;
    return v;
  } catch { return null; }
}
