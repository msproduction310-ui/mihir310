const loaded = new Map<string, Promise<void>>();

function loadOne(source: string): Promise<void> {
  const current = loaded.get(source);
  if (current) return current;

  const task = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = source;
    script.async = false;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load " + source));
    document.body.appendChild(script);
  });
  loaded.set(source, task);
  return task;
}

export async function loadLegacyScripts(sources: string[]): Promise<void> {
  for (const source of sources) await loadOne(source);
}
