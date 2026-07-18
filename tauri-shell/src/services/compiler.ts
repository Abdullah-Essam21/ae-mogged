import { Command } from "@tauri-apps/plugin-shell";
import { open } from "@tauri-apps/plugin-dialog";

export interface LogEntry {
  id: number;
  text: string;
  type: 'info' | 'error' | 'success';
}

export async function runOptimizationPipeline(
  onLog: (log: LogEntry) => void,
  onComplete: () => void
) {
  try {
    // 1. Open Native File Picker to select .aepx file
    const selectedFile = await open({
      multiple: false,
      filters: [{ name: "After Effects XML Project", extensions: ["aepx"] }],
    });

    if (!selectedFile) {
      onLog({ id: Date.now(), text: "Operation cancelled.", type: 'info' });
      return;
    }

    const pathStr = Array.isArray(selectedFile) ? selectedFile[0] : selectedFile;
    const outputPath = pathStr.replace(".aepx", "_optimized.aepx");

    onLog({ id: Date.now(), text: `Selected file: ${pathStr}`, type: 'info' });
    onLog({ id: Date.now() + 1, text: `Starting sidecar compiler engine...`, type: 'info' });

    // 2. Spawn the Node.js compiler sidecar binary
    // Using Tauri Sidecar pattern for ae-compiler-engine
    const command = Command.sidecar("binaries/ae-compiler-engine", [
      "--input",
      pathStr,
      "--output",
      outputPath,
      "--passes",
      "1,2,3,4",
    ]);

    // 3. Stream stdout logs back to the UI view
    command.stdout.on("data", (line: string) => {
      onLog({ id: Date.now() + Math.random(), text: line, type: 'info' });
    });

    command.stderr.on("data", (line: string) => {
      onLog({ id: Date.now() + Math.random(), text: `[Error] ${line}`, type: 'error' });
    });

    const output = await command.execute();
    
    if (output.code === 0) {
      onLog({ id: Date.now() + Math.random(), text: `Optimization Complete! Saved to ${outputPath}`, type: 'success' });
      onComplete();
    } else {
      onLog({ id: Date.now() + Math.random(), text: `Compiler failed with code ${output.code}`, type: 'error' });
    }
  } catch (err: any) {
    onLog({ id: Date.now() + Math.random(), text: `Exception: ${err.message}`, type: 'error' });
  }
}
