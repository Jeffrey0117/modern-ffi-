import koffi from 'koffi';
export { default as koffi } from 'koffi';

/**
 * C type definitions for FFI
 * Maps to koffi type system with additional TypeScript type safety
 */

/** Symbol for identifying FFI type definitions */
declare const FFI_TYPE_SYMBOL: unique symbol;
/** FFI type kind discriminator */
type FFITypeKind = 'primitive' | 'pointer' | 'array' | 'struct' | 'union' | 'function';
/** Base interface for all FFI types */
interface FFIType {
    readonly [FFI_TYPE_SYMBOL]: true;
    readonly kind: FFITypeKind;
    readonly name: string;
    readonly size: number;
    readonly alignment: number;
}
/** Primitive C type */
interface PrimitiveType extends FFIType {
    readonly kind: 'primitive';
    readonly koffiType: string;
}
/** Pointer type */
interface PointerType extends FFIType {
    readonly kind: 'pointer';
    readonly targetType: FFIType | null;
}
/** Array type */
interface ArrayType extends FFIType {
    readonly kind: 'array';
    readonly elementType: FFIType;
    readonly length: number;
}
/** Struct type */
interface StructType extends FFIType {
    readonly kind: 'struct';
    readonly fields: Record<string, FFIType>;
    readonly offsets: Record<string, number>;
}
/** Union type */
interface UnionType extends FFIType {
    readonly kind: 'union';
    readonly fields: Record<string, FFIType>;
}
/** Function pointer type */
interface FunctionPointerType extends FFIType {
    readonly kind: 'function';
    readonly returnType: FFIType;
    readonly paramTypes: FFIType[];
    readonly abi?: string;
}
type AnyFFIType = PrimitiveType | PointerType | ArrayType | StructType | UnionType | FunctionPointerType;
/** Create a pointer type */
declare function createPointerType(targetType?: FFIType | null): PointerType;
/**
 * Standard C types
 * Compatible with ref-napi type naming
 */
declare const types: {
    readonly void: PrimitiveType;
    readonly bool: PrimitiveType;
    readonly int8: PrimitiveType;
    readonly int16: PrimitiveType;
    readonly int32: PrimitiveType;
    readonly int64: PrimitiveType;
    readonly uint8: PrimitiveType;
    readonly uint16: PrimitiveType;
    readonly uint32: PrimitiveType;
    readonly uint64: PrimitiveType;
    readonly float: PrimitiveType;
    readonly double: PrimitiveType;
    readonly char: PrimitiveType;
    readonly uchar: PrimitiveType;
    readonly short: PrimitiveType;
    readonly ushort: PrimitiveType;
    readonly int: PrimitiveType;
    readonly uint: PrimitiveType;
    readonly long: PrimitiveType;
    readonly ulong: PrimitiveType;
    readonly longlong: PrimitiveType;
    readonly ulonglong: PrimitiveType;
    readonly size_t: PrimitiveType;
    readonly ssize_t: PrimitiveType;
    readonly pointer: PointerType;
    readonly 'void*': PointerType;
    readonly string: PrimitiveType;
    readonly cstring: PrimitiveType;
    readonly Buffer: PointerType;
};
/** Type aliases for convenience */
declare const CType: {
    readonly void: PrimitiveType;
    readonly bool: PrimitiveType;
    readonly int8: PrimitiveType;
    readonly int16: PrimitiveType;
    readonly int32: PrimitiveType;
    readonly int64: PrimitiveType;
    readonly uint8: PrimitiveType;
    readonly uint16: PrimitiveType;
    readonly uint32: PrimitiveType;
    readonly uint64: PrimitiveType;
    readonly float: PrimitiveType;
    readonly double: PrimitiveType;
    readonly char: PrimitiveType;
    readonly uchar: PrimitiveType;
    readonly short: PrimitiveType;
    readonly ushort: PrimitiveType;
    readonly int: PrimitiveType;
    readonly uint: PrimitiveType;
    readonly long: PrimitiveType;
    readonly ulong: PrimitiveType;
    readonly longlong: PrimitiveType;
    readonly ulonglong: PrimitiveType;
    readonly size_t: PrimitiveType;
    readonly ssize_t: PrimitiveType;
    readonly pointer: PointerType;
    readonly 'void*': PointerType;
    readonly string: PrimitiveType;
    readonly cstring: PrimitiveType;
    readonly Buffer: PointerType;
};
/** Helper to check if value is an FFI type */
declare function isFFIType(value: unknown): value is FFIType;
/** Get the koffi type string for an FFI type */
declare function getKoffiType(type: FFIType, koffiInstance: typeof koffi): koffi.IKoffiCType;
/** TypeScript type mapping for FFI types */
type TypeMapping<T extends FFIType> = T extends PrimitiveType ? T['name'] extends 'void' ? void : T['name'] extends 'bool' ? boolean : T['name'] extends 'string' | 'cstring' ? string : T['name'] extends 'float' | 'double' ? number : T['name'] extends 'int64' | 'uint64' | 'longlong' | 'ulonglong' ? bigint : number : T extends PointerType ? Buffer | null : T extends ArrayType ? Array<TypeMapping<T['elementType']>> : T extends StructType ? Record<string, unknown> : unknown;

/**
 * Struct implementation for FFI
 * Provides C-style struct definitions with typed field access
 */

/** Field definition for a struct */
type StructDefinition = Record<string, FFIType | Struct<StructDefinition>>;
/** TypeScript type mapping for struct fields */
type FieldTypeMapping<T extends FFIType | Struct<StructDefinition>> = T extends Struct<infer D> ? StructInstance<D> : T extends PrimitiveType ? T['name'] extends 'void' ? void : T['name'] extends 'bool' ? boolean : T['name'] extends 'string' | 'cstring' ? string : T['name'] extends 'float' | 'double' ? number : T['name'] extends 'int64' | 'uint64' | 'longlong' | 'ulonglong' ? bigint : number : unknown;
/** Struct instance type with typed fields */
type StructInstance<T extends StructDefinition> = {
    [K in keyof T]: FieldTypeMapping<T[K]>;
};
/** Options for struct creation */
interface StructOptions {
    /** Struct name (for debugging and type registration) */
    name?: string;
    /** Packing alignment (1, 2, 4, 8, or 'natural') */
    pack?: 1 | 2 | 4 | 8 | 'natural';
}
/** Symbol for struct type marker */
declare const STRUCT_TYPE_SYMBOL: unique symbol;
/**
 * Struct class - defines a C-style struct
 */
declare class Struct<T extends StructDefinition = StructDefinition> {
    readonly [STRUCT_TYPE_SYMBOL] = true;
    readonly [FFI_TYPE_SYMBOL] = true;
    readonly kind: "struct";
    private readonly _definition;
    private readonly _koffiType;
    private readonly _name;
    private readonly _size;
    private readonly _alignment;
    private readonly _offsets;
    private readonly _fieldTypes;
    /**
     * Create a new Struct type
     * @param definition - Field definitions
     * @param options - Struct options
     */
    constructor(definition: T, options?: StructOptions);
    /**
     * Get field size
     */
    private getFieldSize;
    /**
     * Get field alignment
     */
    private getFieldAlignment;
    /**
     * Get the struct name
     */
    get name(): string;
    /**
     * Get the struct size in bytes
     */
    get size(): number;
    /**
     * Get the struct alignment
     */
    get alignment(): number;
    /**
     * Get the koffi type
     */
    get koffiType(): koffi.IKoffiCType;
    /**
     * Get field offset
     */
    offsetOf(fieldName: keyof T): number;
    /**
     * Get field type
     */
    typeOf(fieldName: keyof T): FFIType | Struct<StructDefinition>;
    /**
     * Get all field names
     */
    get fields(): (keyof T)[];
    /**
     * Create a new instance of this struct
     * @param values - Initial field values
     */
    create(values?: Partial<StructInstance<T>>): StructInstance<T>;
    /**
     * Get default value for a field type
     */
    private getDefaultValue;
    /**
     * Convert struct type to StructType interface
     */
    toFFIType(): StructType;
}
/**
 * Check if a value is a Struct
 */
declare function isStruct(value: unknown): value is Struct<StructDefinition>;
/**
 * Create a struct type with type inference
 * This is a convenience function for creating structs
 */
declare function createStruct<T extends StructDefinition>(definition: T, options?: StructOptions): Struct<T>;
/**
 * Define a pointer to a struct
 */
declare function structPointer<T extends StructDefinition>(struct: Struct<T>): koffi.IKoffiCType;
/**
 * Define an array of structs
 */
declare function structArray<T extends StructDefinition>(struct: Struct<T>, length: number): koffi.IKoffiCType;

/**
 * FFI Library wrapper using koffi
 * Provides a clean API for loading native libraries and calling functions
 */

/** Function signature definition: [returnType, paramTypes[]] */
type FunctionSignature = readonly [
    returnType: FFIType | Struct<StructDefinition>,
    paramTypes: readonly (FFIType | Struct<StructDefinition>)[]
];
/** Library function definitions */
type LibraryFunctions = Record<string, FunctionSignature>;
/** Options for loading a library */
interface LibraryOptions {
    /** Whether to use lazy loading (load symbols on first use) */
    lazy?: boolean;
    /** Custom library search paths */
    searchPaths?: string[];
    /** ABI convention (default is 'default') */
    abi?: 'default' | 'stdcall' | 'fastcall' | 'thiscall';
}
/**
 * Library class - wraps a native shared library
 */
declare class Library<T extends LibraryFunctions = LibraryFunctions> {
    private readonly lib;
    private readonly functions;
    private readonly definitions;
    /**
     * Create a new Library instance
     * @param name - Library name or path (e.g., 'libm', 'kernel32.dll', '/usr/lib/libfoo.so')
     * @param functions - Function definitions
     * @param options - Library options
     */
    constructor(name: string, functions: T, options?: LibraryOptions);
    /**
     * Load a function from the library
     */
    private loadFunction;
    /**
     * Call a function by name
     */
    call(name: string, ...args: unknown[]): unknown;
    /**
     * Get the raw koffi library handle
     */
    get handle(): koffi.IKoffiLib;
    /**
     * Close the library and free resources
     */
    close(): void;
    /**
     * Check if a function is defined
     */
    hasFunction(name: string): boolean;
    /**
     * Get the list of defined function names
     */
    getFunctionNames(): string[];
}
/**
 * Create a library with type inference
 * This is a helper function that provides better TypeScript inference
 */
declare function createLibrary<T extends LibraryFunctions>(name: string, functions: T, options?: LibraryOptions): Library<T>;
/**
 * Define a callback function type
 */
declare function callback(returnType: FFIType, paramTypes: FFIType[]): koffi.IKoffiCType;
/**
 * Register a JavaScript function as a callback
 */
declare function registerCallback<T extends (...args: unknown[]) => unknown>(callbackType: koffi.IKoffiCType, fn: T): koffi.IKoffiRegisteredCallback;
/**
 * Unregister a callback
 */
declare function unregisterCallback(cb: koffi.IKoffiRegisteredCallback): void;

/**
 * Array implementation for FFI
 * Provides C-style array handling with TypedArray support
 */

/** Symbol for array type marker */
declare const ARRAY_TYPE_SYMBOL: unique symbol;
/** Type mapping for array element types */
type ElementTypeMapping<T extends FFIType | Struct<StructDefinition>> = T extends Struct<infer D> ? StructInstance<D> : T extends PrimitiveType ? T['name'] extends 'void' ? void : T['name'] extends 'bool' ? boolean : T['name'] extends 'string' | 'cstring' ? string : T['name'] extends 'float' | 'double' ? number : T['name'] extends 'int64' | 'uint64' | 'longlong' | 'ulonglong' ? bigint : number : unknown;
/**
 * FFI Array class - wraps a C-style fixed-length array
 */
declare class FFIArray<T extends FFIType | Struct<StructDefinition> = FFIType> {
    readonly [ARRAY_TYPE_SYMBOL] = true;
    readonly [FFI_TYPE_SYMBOL] = true;
    readonly kind: "array";
    private readonly _elementType;
    private readonly _length;
    private readonly _koffiType;
    private readonly _elementSize;
    private readonly _name;
    /**
     * Create a new FFI Array type
     * @param elementType - Type of array elements
     * @param length - Fixed array length
     */
    constructor(elementType: T, length: number);
    /**
     * Get element type name
     */
    private getElementTypeName;
    /**
     * Get the array name
     */
    get name(): string;
    /**
     * Get the element type
     */
    get elementType(): T;
    /**
     * Get the array length
     */
    get length(): number;
    /**
     * Get the total size in bytes
     */
    get size(): number;
    /**
     * Get the element size in bytes
     */
    get elementSize(): number;
    /**
     * Get alignment (same as element alignment)
     */
    get alignment(): number;
    /**
     * Get the koffi type
     */
    get koffiType(): koffi.IKoffiCType;
    /**
     * Create a new array instance
     * @param values - Initial values (optional)
     */
    create(values?: ElementTypeMapping<T>[]): ElementTypeMapping<T>[];
    /**
     * Get default value for element type
     */
    private getDefaultValue;
    /**
     * Convert array type to ArrayType interface
     */
    toFFIType(): ArrayType;
}
/**
 * Check if a value is an FFI Array
 */
declare function isFFIArray(value: unknown): value is FFIArray<FFIType>;
/**
 * Create an FFI array type
 * @param elementType - Type of array elements
 * @param length - Fixed array length
 */
declare function createArray<T extends FFIType | Struct<StructDefinition>>(elementType: T, length: number): FFIArray<T>;
/**
 * TypedArray helpers for numeric arrays
 * These provide efficient access to numeric array data
 */
declare const TypedArrays: {
    /**
     * Create an Int8Array view
     */
    readonly int8Array: (length: number) => {
        type: FFIArray<typeof types.int8>;
        create: () => Int8Array;
    };
    /**
     * Create an Uint8Array view
     */
    readonly uint8Array: (length: number) => {
        type: FFIArray<typeof types.uint8>;
        create: () => Uint8Array;
    };
    /**
     * Create an Int16Array view
     */
    readonly int16Array: (length: number) => {
        type: FFIArray<typeof types.int16>;
        create: () => Int16Array;
    };
    /**
     * Create an Uint16Array view
     */
    readonly uint16Array: (length: number) => {
        type: FFIArray<typeof types.uint16>;
        create: () => Uint16Array;
    };
    /**
     * Create an Int32Array view
     */
    readonly int32Array: (length: number) => {
        type: FFIArray<typeof types.int32>;
        create: () => Int32Array;
    };
    /**
     * Create an Uint32Array view
     */
    readonly uint32Array: (length: number) => {
        type: FFIArray<typeof types.uint32>;
        create: () => Uint32Array;
    };
    /**
     * Create a BigInt64Array view
     */
    readonly int64Array: (length: number) => {
        type: FFIArray<typeof types.int64>;
        create: () => BigInt64Array;
    };
    /**
     * Create a BigUint64Array view
     */
    readonly uint64Array: (length: number) => {
        type: FFIArray<typeof types.uint64>;
        create: () => BigUint64Array;
    };
    /**
     * Create a Float32Array view
     */
    readonly floatArray: (length: number) => {
        type: FFIArray<typeof types.float>;
        create: () => Float32Array;
    };
    /**
     * Create a Float64Array view
     */
    readonly doubleArray: (length: number) => {
        type: FFIArray<typeof types.double>;
        create: () => Float64Array;
    };
};

/**
 * Native addon bindings loader
 * Provides functionality similar to the 'bindings' package
 * Automatically locates and loads native Node.js addons
 */
/** Options for loading bindings */
interface BindingsOptions {
    /** The name of the native addon (without extension) */
    name?: string;
    /** Additional search paths */
    searchPaths?: string[];
    /** Module path to start searching from */
    modulePath?: string;
    /** Whether to throw on failure (default: true) */
    throwOnError?: boolean;
}
/**
 * Load native addon bindings
 *
 * @param nameOrOptions - Addon name or options object
 * @returns The loaded native addon
 *
 * @example
 * // Load by name
 * const addon = bindings('my_addon');
 *
 * @example
 * // Load with options
 * const addon = bindings({
 *   name: 'my_addon',
 *   searchPaths: ['./custom/path'],
 * });
 */
declare function bindings<T = unknown>(nameOrOptions?: string | BindingsOptions): T;
/**
 * Check if a native addon exists
 */
declare function hasBindings(nameOrOptions?: string | BindingsOptions): boolean;
/**
 * Get the path to a native addon without loading it
 */
declare function getBindingsPath(nameOrOptions?: string | BindingsOptions): string | null;
/**
 * Get platform-specific library name
 * Useful for loading shared libraries with koffi
 */
declare function getLibraryName(baseName: string): string;
/**
 * Get system library path
 * Returns common library paths for the current platform
 */
declare function getSystemLibraryPaths(): string[];

export { ARRAY_TYPE_SYMBOL, type AnyFFIType, type ArrayType, type BindingsOptions, CType, FFIArray, type FFIType, FFI_TYPE_SYMBOL, type FieldTypeMapping, type FunctionPointerType, type FunctionSignature, Library, type LibraryFunctions, type LibraryOptions, type PointerType, type PrimitiveType, STRUCT_TYPE_SYMBOL, Struct, type StructDefinition, type StructInstance, type StructOptions, type StructType, type TypeMapping, TypedArrays, type UnionType, bindings, callback, createArray, createLibrary, createPointerType, createStruct, getBindingsPath, getKoffiType, getLibraryName, getSystemLibraryPaths, hasBindings, isFFIArray, isFFIType, isStruct, registerCallback, structArray, structPointer, types, unregisterCallback };
