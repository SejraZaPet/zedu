import { useEffect, useRef, useState } from "react";
import { Camera, Save, X } from "lucide-react";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { diaryDayHours, diaryHours, minorHoursWarning } from "@/lib/practice-diary";
import { validateDiaryPhotoSelection } from "@/lib/student-diary-ui";
import PracticeAttachments from "./PracticeAttachments";

export type Entry = Tables<"practice_diary_entries">;
type PendingPhoto = { file: File; url: string };
export type SaveDiaryDay = (input: {
  entry: Entry | null;
  workDate: string;
  from: string;
  to: string;
  description: string;
  minor: boolean;
  photos: File[];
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
  onSave,
}: {
  date: string;
  entry: Entry | null;
  entries: readonly Entry[];
  editable: boolean;
  busy: boolean;
  photosAvailable: boolean;
  defaults: { from: string; to: string };
  onSave: SaveDiaryDay;
}) {
  const [from, setFrom] = useState(entry?.time_from.slice(0, 5) ?? defaults.from);
  const [to, setTo] = useState(entry?.time_to.slice(0, 5) ?? defaults.to);
  const [description, setDescription] = useState(entry?.description ?? "");
  const [minor, setMinor] = useState(entry?.minor_declared ?? false);
  const [photos, setPhotos] = useState<PendingPhoto[]>([]);
  const [photoError, setPhotoError] = useState("");
  const [saved, setSaved] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const photosRef = useRef<PendingPhoto[]>([]);
  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => { for (const photo of photosRef.current) URL.revokeObjectURL(photo.url); }, []);

  let hours = 0;
  let total = 0;
  try {
    hours = diaryHours(from, to);
    total = diaryDayHours({ id: entry?.id, work_date: date, time_from: from, time_to: to }, entries);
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
      validateDiaryPhotoSelection(photos.length, files);
      setPhotos(current => [...current, ...files.map(file => ({ file, url: URL.createObjectURL(file) }))]);
    } catch (error) { setPhotoError(error instanceof Error ? error.message : "Fotky se nepodařilo vybrat."); }
  };
  const save = async () => {
    setSaved(false); setPhotoError("");
    const ok = await onSave({ entry, workDate: date, from, to, description, minor, photos: photos.map(photo => photo.file), onPhotoUploaded: removePhoto });
    if (ok) setSaved(true);
  };
  const key = entry?.id ?? date;

  if (!editable) return <div className="space-y-3">
    {entry ? <>
      <p className="text-sm font-bold">{entry.time_from.slice(0, 5)} – {entry.time_to.slice(0, 5)} · {(entry.hours ?? 0).toLocaleString("cs-CZ")} h</p>
      <p className="practice-entry-text">{entry.description || "Bez textového zápisu."}</p>
      <PracticeAttachments entryId={entry.id} editable={false} thumbnails />
    </> : <p className="text-sm text-muted-foreground">Den nebyl zapsán.</p>}
  </div>;

  return <div className="space-y-4">
    {entry && <PracticeAttachments entryId={entry.id} editable={false} thumbnails />}
    <div className="grid grid-cols-2 gap-3">
      <div><Label htmlFor={`from-${key}`}>Od</Label><Input className="min-h-12 text-base" id={`from-${key}`} type="time" value={from} disabled={busy} onChange={event => { setFrom(event.target.value); setSaved(false); }} /></div>
      <div><Label htmlFor={`to-${key}`}>Do</Label><Input className="min-h-12 text-base" id={`to-${key}`} type="time" value={to} disabled={busy} onChange={event => { setTo(event.target.value); setSaved(false); }} /></div>
    </div>
    <p className="text-sm"><strong>{hours.toLocaleString("cs-CZ")} h</strong>{entries.some(item => item.work_date === date && item.id !== entry?.id) ? ` · celkem v tomto dni ${total.toLocaleString("cs-CZ")} h` : ""}</p>
    <div><Label htmlFor={`description-${key}`}>Co jsi dnes dělal(a)?</Label><Textarea id={`description-${key}`} value={description} disabled={busy} onChange={event => { setDescription(event.target.value); setSaved(false); }} placeholder="Co jsi dnes dělal(a)? Napiš pár vět…" maxLength={10000} rows={4} /></div>
    <Label htmlFor={`minor-${key}`} className="flex min-h-11 w-fit items-center gap-2 text-sm font-normal"><Checkbox id={`minor-${key}`} checked={minor} disabled={busy} onCheckedChange={value => { setMinor(value === true); setSaved(false); }} />Je mi méně než 18 let</Label>
    {minorHoursWarning(minor, total) && <p role="alert" className="text-sm text-destructive">V tomto dni přesahuješ 8 hodin. Ověř rozsah s Vedoucím OV; jde o orientační upozornění.</p>}
    {photosAvailable && <div className="space-y-3">
      <input ref={input} className="hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; addPhotos(files); }} />
      <Button className="practice-button-outline" variant="outline" disabled={busy || photos.length >= 3} onClick={() => input.current?.click()}><Camera />+ Fotka (max. 3)</Button>
      {photos.length > 0 && <div className="flex flex-wrap gap-3" aria-label="Vybrané fotky">{photos.map(photo => <div className="practice-pending-photo" key={photo.url}><img src={photo.url} alt={photo.file.name} /><Button type="button" variant="secondary" size="icon" aria-label={`Odebrat fotku ${photo.file.name}`} disabled={busy} onClick={() => removePhoto(photo.file)}><X /></Button></div>)}</div>}
      {photoError && <p role="alert" className="text-sm text-destructive">{photoError}</p>}
    </div>}
    <div className="flex flex-wrap items-center gap-3"><Button className="practice-button" disabled={busy || hours <= 0} onClick={() => void save()}><Save />{busy ? "Ukládám…" : "Uložit den"}</Button>{saved && <p role="status" className="text-sm font-bold text-[var(--practice-ok-text)]">Den byl uložen{photos.length ? ", fotky se ještě nahrávají" : ""}.</p>}</div>
  </div>;
}
