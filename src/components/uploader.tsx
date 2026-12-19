"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ACCEPTED_TYPES, MAX_IMAGE_BYTES } from "@/lib/rules.ts";

export function Uploader({ slug }: { slug: string }) {
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);

  // Um por vez, para manter a ordem escolhida e não juntar tudo em uma requisição gigante.
  async function upload(files: File[]) {
    if (progress || files.length === 0) return;
    const failed: string[] = [];
    setErrors([]);
    for (const [index, file] of files.entries()) {
      setProgress(`Enviando ${index + 1} de ${files.length}…`);
      const error = await send(file);
      if (error) failed.push(`${file.name}: ${error}`);
    }
    setErrors(failed);
    setProgress(null);
    router.refresh();
  }

  async function send(file: File): Promise<string | null> {
    if (file.size > MAX_IMAGE_BYTES) return "Passa do limite de 10 MB.";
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
        className={dragging ? "dropzone over" : "dropzone"}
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
          disabled={progress !== null}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            void upload(files);
          }}
        />
        <strong aria-live="polite">{progress ?? "Escolha ou arraste as imagens"}</strong>
        <span className="muted">GIF, PNG, JPG ou WebP, até 10 MB cada</span>
      </label>
      {errors.length > 0 && (
        <ul className="error" role="alert">{errors.map((error) => <li key={error}>{error}</li>)}</ul>
      )}
    </>
  );
}
