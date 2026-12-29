/** Sube en orden, sin detenerse en un fallo. Devuelve los nombres de los archivos que no se pudieron subir. */
export async function uploadAll(files: File[], upload: (file: File) => Promise<unknown>): Promise<string[]> {
  const failed: string[] = [];
  for (const file of files) {
    try {
      await upload(file);
    } catch {
      failed.push(file.name);
    }
  }
  return failed;
}
