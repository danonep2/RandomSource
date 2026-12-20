type Props = { width?: number | string; height: number | string; margin?: string; radius?: number };

/** Bloco de skeleton: ocupa o espaço de um conteúdo que ainda está carregando. */
export function Bone({ width = "100%", height, margin, radius }: Props) {
  return <span className="bone" aria-hidden="true" style={{ width, height, margin, borderRadius: radius }} />;
}
