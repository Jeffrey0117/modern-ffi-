/**
 * C type definitions for FFI
 * Maps to koffi type system with additional TypeScript type safety
 */

import type koffi from 'koffi';

/** Symbol for identifying FFI type definitions */
export const FFI_TYPE_SYMBOL = Symbol.for('modern-ffi:type');

/** FFI type kind discriminator */
export type FFITypeKind = 'primitive' | 'pointer' | 'array' | 'struct' | 'union' | 'function';

/** Base interface for all FFI types */
export interface FFIType {
  readonly [FFI_TYPE_SYMBOL]: true;
  readonly kind: FFITypeKind;
  readonly name: string;
  readonly size: number;
  readonly alignment: number;
}

/** Primitive C type */
export interface PrimitiveType extends FFIType {
  readonly kind: 'primitive';
  readonly koffiType: string;
}

/** Pointer type */
export interface PointerType extends FFIType {
  readonly kind: 'pointer';
  readonly targetType: FFIType | null;
}

/** Array type */
export interface ArrayType extends FFIType {
  readonly kind: 'array';
  readonly elementType: FFIType;
  readonly length: number;
}

/** Struct type */
export interface StructType extends FFIType {
  readonly kind: 'struct';
  readonly fields: Record<string, FFIType>;
  readonly offsets: Record<string, number>;
}

/** Union type */
export interface UnionType extends FFIType {
  readonly kind: 'union';
  readonly fields: Record<string, FFIType>;
}

/** Function pointer type */
export interface FunctionPointerType extends FFIType {
  readonly kind: 'function';
  readonly returnType: FFIType;
  readonly paramTypes: FFIType[];
  readonly abi?: string;
}

export type AnyFFIType =
  | PrimitiveType
  | PointerType
  | ArrayType
  | StructType
  | UnionType
  | FunctionPointerType;

/** Create a primitive type definition */
function createPrimitiveType(
  name: string,
  koffiType: string,
  size: number,
  alignment?: number
): PrimitiveType {
  return Object.freeze({
    [FFI_TYPE_SYMBOL]: true as const,
    kind: 'primitive' as const,
    name,
    koffiType,
    size,
    alignment: alignment ?? size,
  });
}

/** Create a pointer type */
export function createPointerType(targetType: FFIType | null = null): PointerType {
  const ptrSize = process.arch === 'x64' || process.arch === 'arm64' ? 8 : 4;
  return Object.freeze({
    [FFI_TYPE_SYMBOL]: true as const,
    kind: 'pointer' as const,
    name: targetType ? `${targetType.name}*` : 'void*',
    size: ptrSize,
    alignment: ptrSize,
    targetType,
  });
}

/**
 * Standard C types
 * Compatible with ref-napi type naming
 */
export const types = {
  // Void
  void: createPrimitiveType('void', 'void', 0),

  // Boolean
  bool: createPrimitiveType('bool', 'bool', 1),

  // Signed integers
  int8: createPrimitiveType('int8', 'int8', 1),
  int16: createPrimitiveType('int16', 'int16', 2),
  int32: createPrimitiveType('int32', 'int32', 4),
  int64: createPrimitiveType('int64', 'int64', 8),

  // Unsigned integers
  uint8: createPrimitiveType('uint8', 'uint8', 1),
  uint16: createPrimitiveType('uint16', 'uint16', 2),
  uint32: createPrimitiveType('uint32', 'uint32', 4),
  uint64: createPrimitiveType('uint64', 'uint64', 8),

  // Floating point
  float: createPrimitiveType('float', 'float32', 4),
  double: createPrimitiveType('double', 'float64', 8),

  // C type aliases
  char: createPrimitiveType('char', 'char', 1),
  uchar: createPrimitiveType('uchar', 'uchar', 1),
  short: createPrimitiveType('short', 'short', 2),
  ushort: createPrimitiveType('ushort', 'ushort', 2),
  int: createPrimitiveType('int', 'int', 4),
  uint: createPrimitiveType('uint', 'uint', 4),
  long: createPrimitiveType('long', 'long', process.arch === 'x64' && process.platform !== 'win32' ? 8 : 4),
  ulong: createPrimitiveType('ulong', 'ulong', process.arch === 'x64' && process.platform !== 'win32' ? 8 : 4),
  longlong: createPrimitiveType('longlong', 'int64', 8),
  ulonglong: createPrimitiveType('ulonglong', 'uint64', 8),

  // Size types
  size_t: createPrimitiveType('size_t', 'size_t', process.arch === 'x64' || process.arch === 'arm64' ? 8 : 4),
  ssize_t: createPrimitiveType('ssize_t', 'intptr', process.arch === 'x64' || process.arch === 'arm64' ? 8 : 4),

  // Pointer types
  pointer: createPointerType(null),
  'void*': createPointerType(null),

  // String types
  string: createPrimitiveType('string', 'str', process.arch === 'x64' || process.arch === 'arm64' ? 8 : 4),
  cstring: createPrimitiveType('cstring', 'str', process.arch === 'x64' || process.arch === 'arm64' ? 8 : 4),

  // Buffer (for passing raw memory)
  Buffer: createPointerType(null),
} as const;

/** Type aliases for convenience */
export const CType = types;

/** Helper to check if value is an FFI type */
export function isFFIType(value: unknown): value is FFIType {
  return (
    typeof value === 'object' &&
    value !== null &&
    FFI_TYPE_SYMBOL in value &&
    (value as FFIType)[FFI_TYPE_SYMBOL] === true
  );
}

/** Get the koffi type string for an FFI type */
export function getKoffiType(type: FFIType, koffiInstance: typeof koffi): koffi.IKoffiCType {
  if (type.kind === 'primitive') {
    const primitiveType = type as PrimitiveType;
    if (primitiveType.koffiType === 'str') {
      return 'str' as unknown as koffi.IKoffiCType;
    }
    return primitiveType.koffiType as unknown as koffi.IKoffiCType;
  }

  if (type.kind === 'pointer') {
    const ptrType = type as PointerType;
    if (!ptrType.targetType) {
      return 'void*' as unknown as koffi.IKoffiCType;
    }
    return koffiInstance.pointer(getKoffiType(ptrType.targetType, koffiInstance));
  }

  if (type.kind === 'array') {
    const arrType = type as ArrayType;
    return koffiInstance.array(getKoffiType(arrType.elementType, koffiInstance), arrType.length);
  }

  if (type.kind === 'struct') {
    const structType = type as StructType;
    const fields: Record<string, koffi.IKoffiCType> = {};
    for (const [name, fieldType] of Object.entries(structType.fields)) {
      fields[name] = getKoffiType(fieldType, koffiInstance);
    }
    return koffiInstance.struct(structType.name, fields);
  }

  throw new Error(`Unsupported FFI type: ${type.name}`);
}

/** TypeScript type mapping for FFI types */
export type TypeMapping<T extends FFIType> =
  T extends PrimitiveType ?
    T['name'] extends 'void' ? void :
    T['name'] extends 'bool' ? boolean :
    T['name'] extends 'string' | 'cstring' ? string :
    T['name'] extends 'float' | 'double' ? number :
    T['name'] extends 'int64' | 'uint64' | 'longlong' | 'ulonglong' ? bigint :
    number :
  T extends PointerType ? Buffer | null :
  T extends ArrayType ? Array<TypeMapping<T['elementType']>> :
  T extends StructType ? Record<string, unknown> :
  unknown;
