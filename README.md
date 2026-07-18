# After Effects JS Expressions Optimizer

This project contains a compiler/optimizer tool that intercepts an After Effects Project in XML format (`.aepx`), analyzes its structural dependency graph and JavaScript Abstract Syntax Trees (AST), and applies extreme performance optimization passes.

The system is composed of two main parts:
1. **`compiler-core`**: A TypeScript Node.js backend that does the heavy lifting: parsing AEPX XML, running Acorn AST transformations, and serializing it back. 
2. **`tauri-shell`**: A Tauri v2 desktop frontend (React + Vite) that uses the Tauri Sidecar pattern to communicate with the compiler.

## Architecture

### 1. Compiler Core Passes
- **Pass 1: Static Frame Gating** wraps static middle frames in a time-conditional gate to short-circuit expression execution.
- **Pass 2: Global Variable De-duplication** extracts duplicated heavy layout code (like `sourceRectAtTime()`) onto a hidden `_opt_controller` null object layer and replaces usages with lightweight pointers.
- **Pass 3: Dead Code Elimination & Dependency Tree Shaking** identifies disconnected UI layer expressions and safely prunes them to reduce timeline clutter and evaluation loops.
- **Pass 4: Native Responsive-Design Wrapper Replacement** turns `time - inPoint` mathematical expressions into native Adobe `Protected Region` markers.

### 2. Desktop UI (Tauri Sidecar Pattern)
Because the AST and XML modifications are done via TypeScript and heavily leverage NPM packages (`fast-xml-parser`, `acorn`), this logic cannot run cleanly inside the Tauri Rust backend.
Instead, we compile `compiler-core` into a standalone sidecar executable (using `bun build --compile` or `pkg`) and bundle it with the Tauri App.
The UI uses `@tauri-apps/plugin-shell` to spawn the compiler and listen to its standard output to drive a responsive React frontend (including a node-graph visualization using `@xyflow/react`).

## How to Build and Run

### 1. Compile the Node.js Sidecar

```bash
cd compiler-core
npm install
npm run build

# To create a true standalone executable for Tauri sidecar on Windows:
# You can use `pkg` or `bun`
# Example with pkg:
npx pkg . --targets node18-win-x64 --output ../tauri-shell/src-tauri/binaries/ae-compiler-engine-x86_64-pc-windows-msvc.exe

# Or with bun:
bun build src/index.ts --compile --outfile ../tauri-shell/src-tauri/binaries/ae-compiler-engine-x86_64-pc-windows-msvc.exe
```

### 2. Run the Tauri Frontend

```bash
cd tauri-shell
npm install
npm run dev
```

> **Note**: For Tauri to start successfully in dev mode and find the sidecar, make sure the `binaries` folder has a valid executable named `ae-compiler-engine-x86_64-pc-windows-msvc.exe` as specified by Tauri conventions for Windows. If it is just a Node script, Tauri won't be able to run it directly without additional Rust-side configuration (like calling `node` manually). The `bun build --compile` flow is recommended.
