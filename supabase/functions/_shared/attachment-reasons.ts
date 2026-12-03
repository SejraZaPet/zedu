// Srozumitelné důvody nepřečtení přílohy; bez interních chyb a obsahu souboru.
export type AttachmentFailure =
  | "unsupported"
  | "too_large"
  | "total_too_large"
  | "empty"
  | "corrupt"
  | "read_error"
  | "missing"
  | "legacy_xls";

export function attachmentUnreadableReason(
  name: string,
  failure: AttachmentFailure,
): string {
  const ext = (name.split(".").pop() || "").toLowerCase();
  if (failure === "legacy_xls") {
    return "Excel ve starém formátu .xls AI nepřečte, uložte jako .xlsx";
  }
  if (["heic", "heif"].includes(ext)) {
    return "Obrázek HEIC/HEIF AI nepřečte; převeďte ho na JPG nebo PNG.";
  }
  if (ext === "doc") {
    return "Dokument ve starém formátu .doc AI nepřečte; uložte ho jako .docx.";
  }
  if (/\.(mp3|mp4|m4a|wav|mov|webm)$/i.test(name)) {
    return "Audio a video AI nečte; přílohu posuďte ručně.";
  }
  if (failure === "too_large") return "Soubor je větší než 8 MB.";
  if (failure === "total_too_large") {
    return "Soubory přesahují dohromady 15 MB; tento soubor už AI nečetla.";
  }
  if (failure === "empty") {
    return "Soubor je prázdný nebo neobsahuje čitelný text.";
  }
  if (failure === "corrupt") {
    return "Soubor je poškozený nebo má neplatnou strukturu.";
  }
  if (failure === "missing") return "Soubor se nepodařilo načíst z úložiště.";
  if (failure === "read_error") return "Při čtení souboru došlo k chybě.";
  return `Nepodporovaný formát${ext ? ` .${ext}` : ""}; posuďte přílohu ručně.`;
}
