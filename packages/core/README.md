# @modern-ffi/core

Modern FFI (Foreign Function Interface) library for Node.js - a unified replacement for `ffi-napi`, `ref-napi`, `ref-struct-napi`, `ref-array-napi`, and `bindings` packages.

Built on [koffi](https://koffi.dev/) for better performance, safety, and cross-platform compatibility.

## Features

- **Unified API** - Single package replaces 5+ legacy packages
- **Type-safe** - Full TypeScript support with type inference
- **Modern** - ESM and CJS support, tree-shakeable
- **Fast** - Built on koffi, significantly faster than node-ffi
- **Safe** - Better memory safety than legacy FFI solutions
- **Cross-platform** - Windows, macOS, Linux support

## Installation

```bash
npm install @modern-ffi/core
```

## Quick Start

### Loading a Dynamic Library

```typescript
import { Library, types } from '@modern-ffi/core';

// Load a system library and define functions
const libm = new Library('libm', {
  ceil: [types.double, [types.double]],
  floor: [types.double, [types.double]],
  pow: [types.double, [types.double, types.double]],
});

// Call functions directly
console.log(libm.ceil(1.5));  // 2
console.log(libm.floor(1.5)); // 1
console.log(libm.pow(2, 10)); // 1024
```

### Defining Structs

```typescript
import { Struct, types } from '@modern-ffi/core';

// Define a C-style struct
const Point = new Struct({
  x: types.int,
  y: types.int,
});

// Create an instance
const p = Point.create({ x: 10, y: 20 });
console.log(p.x, p.y); // 10 20

// Nested structs
const Rect = new Struct({
  topLeft: Point,
  bottomRight: Point,
});
```

### Using Arrays

```typescript
import { FFIArray, TypedArrays, types } from '@modern-ffi/core';

// Fixed-length C array
const IntArray10 = new FFIArray(types.int, 10);
const arr = IntArray10.create([1, 2, 3, 4, 5]);

// TypedArray helpers for numeric data
const { type, create } = TypedArrays.floatArray(1024);
const floatBuffer = create(); // Float32Array
```

### Loading Native Addons

```typescript
import { bindings } from '@modern-ffi/core';

// Automatically find and load native .node addon
const myAddon = bindings('my_addon');
```

## Documentation

See the [main README](../../README.md) for full API documentation.

## License

MIT
