/**
 * FFI Library wrapper using koffi
 * Provides a clean API for loading native libraries and calling functions
 */

import koffi from 'koffi';
import { types, getKoffiType, isFFIType, type FFIType } from './types.js';
import { isStruct, type Struct, type StructDefinition } from './struct.js';

/** Function signature definition: [returnType, paramTypes[]] */
export type FunctionSignature = readonly [
  returnType: FFIType | Struct<StructDefinition>,
  paramTypes: readonly (FFIType | Struct<StructDefinition>)[]
];

/** Library function definitions */
export type LibraryFunctions = Record<string, FunctionSignature>;

/** Options for loading a library */
export interface LibraryOptions {
  /** Whether to use lazy loading (load symbols on first use) */
  lazy?: boolean;
  /** Custom library search paths */
  searchPaths?: string[];
  /** ABI convention (default is 'default') */
  abi?: 'default' | 'stdcall' | 'fastcall' | 'thiscall';
}

/** Resolve a type for koffi (handle both FFIType and Struct) */
function resolveType(type: FFIType | Struct<StructDefinition>): koffi.IKoffiCType {
  if (isStruct(type)) {
    return type.koffiType;
  }
  if (isFFIType(type)) {
    return getKoffiType(type, koffi);
  }
  throw new Error('Invalid type');
}

/** Convert type to koffi signature format */
function toKoffiSignature(
  returnType: FFIType | Struct<StructDefinition>,
  paramTypes: readonly (FFIType | Struct<StructDefinition>)[]
): { ret: koffi.IKoffiCType; params: koffi.IKoffiCType[] } {
  return {
    ret: resolveType(returnType),
    params: paramTypes.map((t) => resolveType(t)),
  };
}

/**
 * Library class - wraps a native shared library
 */
export class Library<T extends LibraryFunctions = LibraryFunctions> {
  private readonly lib!: koffi.IKoffiLib;
  private readonly functions: Map<string, koffi.KoffiFunction> = new Map();
  private readonly definitions: T;

  /**
   * Create a new Library instance
   * @param name - Library name or path (e.g., 'libm', 'kernel32.dll', '/usr/lib/libfoo.so')
   * @param functions - Function definitions
   * @param options - Library options
   */
  constructor(name: string, functions: T, options: LibraryOptions = {}) {
    this.definitions = functions;

    // Load the library
    try {
      this.lib = koffi.load(name);
    } catch (error) {
      // Try with common extensions if not found
      const extensions = process.platform === 'win32'
        ? ['.dll']
        : process.platform === 'darwin'
          ? ['.dylib', '.so']
          : ['.so'];

      let loaded = false;
      for (const ext of extensions) {
        if (!name.endsWith(ext)) {
          try {
            this.lib = koffi.load(name + ext);
            loaded = true;
            break;
          } catch {
            // Continue to next extension
          }
        }
      }

      if (!loaded) {
        throw new Error(`Failed to load library "${name}": ${(error as Error).message}`);
      }
    }

    // Pre-load functions if not lazy
    if (!options.lazy) {
      for (const funcName of Object.keys(functions)) {
        this.loadFunction(funcName);
      }
    }

    // Return a proxy for direct function access
    return new Proxy(this, {
      get: (target, prop: string) => {
        // First check if it's a Library method
        if (prop in target) {
          const value = target[prop as keyof typeof target];
          if (typeof value === 'function') {
            return value.bind(target);
          }
          return value;
        }
        // Then check if it's a defined function
        if (prop in this.definitions) {
          return (...args: unknown[]) => target.call(prop, ...args);
        }
        return undefined;
      },
    });
  }

  /**
   * Load a function from the library
   */
  private loadFunction(name: string): koffi.KoffiFunction {
    if (this.functions.has(name)) {
      return this.functions.get(name)!;
    }

    const definition = this.definitions[name];
    if (!definition) {
      throw new Error(`Function "${name}" is not defined in library`);
    }

    const [returnType, paramTypes] = definition;
    const sig = toKoffiSignature(returnType, paramTypes);

    const fn = this.lib.func(name, sig.ret, sig.params);
    this.functions.set(name, fn);
    return fn;
  }

  /**
   * Call a function by name
   */
  call(name: string, ...args: unknown[]): unknown {
    const fn = this.loadFunction(name);
    return fn(...args);
  }

  /**
   * Get the raw koffi library handle
   */
  get handle(): koffi.IKoffiLib {
    return this.lib;
  }

  /**
   * Close the library and free resources
   */
  close(): void {
    this.lib.unload();
    this.functions.clear();
  }

  /**
   * Check if a function is defined
   */
  hasFunction(name: string): boolean {
    return name in this.definitions;
  }

  /**
   * Get the list of defined function names
   */
  getFunctionNames(): string[] {
    return Object.keys(this.definitions);
  }
}

/**
 * Create a library with type inference
 * This is a helper function that provides better TypeScript inference
 */
export function createLibrary<T extends LibraryFunctions>(
  name: string,
  functions: T,
  options?: LibraryOptions
): Library<T> {
  return new Library(name, functions, options);
}

/**
 * Define a callback function type
 */
export function callback(
  returnType: FFIType,
  paramTypes: FFIType[]
): koffi.IKoffiCType {
  return koffi.proto(
    getKoffiType(returnType, koffi),
    paramTypes.map((t) => getKoffiType(t, koffi))
  );
}

/**
 * Register a JavaScript function as a callback
 */
export function registerCallback<T extends (...args: unknown[]) => unknown>(
  callbackType: koffi.IKoffiCType,
  fn: T
): koffi.IKoffiRegisteredCallback {
  return koffi.register(fn, callbackType);
}

/**
 * Unregister a callback
 */
export function unregisterCallback(cb: koffi.IKoffiRegisteredCallback): void {
  koffi.unregister(cb);
}

// Re-export types for convenience
export { types };
