"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ACCEPTED_TYPES, GROUP_FULL, MAX_IMAGE_BYTES, MAX_IMAGES_PER_GROUP, TOO_BIG } from "@/lib/rules.ts";

/** `free` é quantas imagens ainda cabem no grupo. */
export function Uploader({ slug, free }: { slug: string; free: number }) {
  const full = free <= 0;
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);

  // Um por vez, para manter a ordem escolhida e não juntar tudo em uma requisição gigante.
  async function upload(files: File[]) {
    if (progress || files.length === 0) return;
    const failed: string[] = [];
    let sent = 0;
    setErrors([]);
    for (const [index, file] of files.entries()) {
      setProgress(`Enviando ${index + 1} de ${files.length}…`);
      const error = sent < free ? await send(file) : GROUP_FULL;
      if (error) failed.push(`${file.name}: ${error}`);
      else sent++;
    }
    setErrors(failed);
    setProgress(null);
    router.refresh();
  }

  async function send(file: File): Promise<string | null> {
    if (file.size > MAX_IMAGE_BYTES) return TOO_BIG;
    try {
      const response = await fetch(`/api/groups/${slug}/images?nome=${encodeURIComponent(file.name)}`, {
        method: "POST",
        headers: { "Content-Type": "application/octet-stream" },
        body: file,
      });
      if (response.ok) return null;
      const body = await response.json().catch(() => null);
      return body?.error ?? "Falha no envio. Tente de novo.";
    } catch {
      return "Sem conexão com o servidor. Tente de novo.";
    }
  }

  return (
    <>
      <label
        className={full ? "dropzone full" : dragging ? "dropzone over" : "dropzone"}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          void upload([...e.dataTransfer.files]);
        }}
      >
        <input
          type="file"
          accept={ACCEPTED_TYPES}
          multiple
          disabled={progress !== null || full}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            void upload(files);
          }}
        />
        <strong aria-live="polite">{progress ?? (full ? "Grupo completo" : "Escolha ou arraste as imagens")}</strong>
        <span className="muted">
          {full
            ? "Exclua uma imagem para enviar outra."
            : `GIF, PNG, JPG ou WebP, até 5 MB cada e ${MAX_IMAGES_PER_GROUP} por grupo`}
        </span>
      </label>
      {errors.length > 0 && (
        <ul className="error" role="alert">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
      )}
    </>
  );
}
