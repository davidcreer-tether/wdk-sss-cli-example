# wdk-sss-cli-example

Minimal TypeScript CLI demonstrating **Just-in-Time (JIT) seed reconstruction** with **Shamir's Secret Sharing (SSS)** and **Tether Wallet Development Kit (`@tetherto/wdk`)**.

## Overview

Instead of keeping a plaintext seed resident in storage or allocating immutable mnemonic strings on V8's heap, this script operates exclusively on mutable `Uint8Array` byte buffers:

1. **Generates & splits** a 64-byte raw binary seed (`Uint8Array`) into **3 shares** with a **2-of-3 recovery threshold** (`shamir-secret-sharing`) and immediately overwrites the initial buffer with zeros (`seedBytes.fill(0)`).
2. **Reconstructs** the binary seed Just-in-Time directly into a mutable `Uint8Array` from any 2 shares (`Share 1 + Share 3`), avoiding immutable JavaScript strings.
3. **Derives** multi-chain accounts (`Ethereum` and `Bitcoin`) via `@tetherto/wdk` and signs test payloads offline.
4. **Wipes** the reconstructed byte buffer in place (`reconstructedBytes.fill(0)`) as soon as WDK ingests it, and calls `wdk.dispose()` to destroy internal wallet key material.
5. **Verifies lockout** by confirming that both `Uint8Array` seed buffers are all zeros and that subsequent signing calls on existing account instances and new `wdk.getAccount()` calls fail after disposal.

## Project Structure

- `demo.ts` — End-to-end CLI demonstration, buffer zeroing verification, and post-`dispose()` lockout checks.
- `package.json` / `package-lock.json` — WDK and Shamir Secret Sharing dependencies.
- `tsconfig.json` — Strict TypeScript compiler configuration (`skipLibCheck: true`).

## Prerequisites

- **Node.js** v18 or newer
- **npm**

## Setup & Usage

1. **Install dependencies:**

   ```bash
   npm install
   ```

   *(If npm blocks `esbuild`'s postinstall script under `allowScripts`, approve and rebuild it once:)*

   ```bash
   npm install-scripts approve esbuild && npm rebuild esbuild
   ```

2. **Type-check the project:**

   ```bash
   npx tsc --noEmit
   ```

3. **Run the demo:**

   ```bash
   npx tsx demo.ts
   ```

4. **Optional — Run with exposed V8 garbage collection (for debugger/heap inspection):**

   ```bash
   NODE_OPTIONS="--expose-gc" npx tsx demo.ts
   ```

## Security Notice

This repository is a reference implementation for ephemeral key lifecycle management. Never commit real seeds, private keys, or production Shamir shares to source control.
