/**
 * Array implementation for FFI
 * Provides C-style array handling with TypedArray support
 */

import koffi from 'koffi';
import {
  types,
  getKoffiType,
  isFFIType,
  FFI_TYPE_SYMBOL,
  type FFIType,
  type ArrayType,
  type PrimitiveType,
} from './types.js';
import { isStruct, type Struct, type StructDefinition, type StructInstance } from './struct.js';

/** Symbol for array type marker */
export const ARRAY_TYPE_SYMBOL = Symbol.for('modern-ffi:array');

/** Type mapping for array element types */
type ElementTypeMapping<T extends FFIType | Struct<StructDefinition>> =
  T extends Struct<infer D> ? StructInstance<D> :
  T extends PrimitiveType ?
    T['name'] extends 'void' ? void :
    T['name'] extends 'bool' ? boolean :
    T['name'] extends 'string' | 'cstring' ? string :
    T['name'] extends 'float' | 'double' ? number :
    T['name'] extends 'int64' | 'uint64' | 'longlong' | 'ulonglong' ? bigint :
    number :
  unknown;

/**
 * FFI Array class - wraps a C-style fixed-length array
 */
export class FFIArray<T extends FFIType | Struct<StructDefinition> = FFIType> {
  readonly [ARRAY_TYPE_SYMBOL] = true;
  readonly [FFI_TYPE_SYMBOL] = true;
  readonly kind = 'array' as const;

  private readonly _elementType: T;
  private readonly _length: number;
  private readonly _koffiType: koffi.IKoffiCType;
  private readonly _elementSize: number;
  private readonly _name: string;

  /**
   * Create a new FFI Array type
   * @param elementType - Type of array elements
   * @param length - Fixed array length
   */
  constructor(elementType: T, length: number) {
    if (length <= 0 || !Number.isInteger(length)) {
      throw new Error('Array length must be a positive integer');
    }

    this._elementType = elementType;
    this._length = length;

    // Get element koffi type - check Struct first since it also has FFI_TYPE_SYMBOL
    let koffiElementType: koffi.IKoffiCType;
    if (isStruct(elementType)) {
      koffiElementType = elementType.koffiType;
      this._elementSize = elementType.size;
    } else if (isFFIType(elementType)) {
      koffiElementType = getKoffiType(elementType, koffi);
      this._elementSize = elementType.size;
    } else {
      throw new Error('Invalid element type');
    }

    this._koffiType = koffi.array(koffiElementType, length);
    this._name = `${this.getElementTypeName()}[${length}]`;
  }

  /**
   * Get element type name
   */
  private getElementTypeName(): string {
    // Check isStruct first since Struct also has FFI_TYPE_SYMBOL
    if (isStruct(this._elementType)) {
      return this._elementType.name;
    }
    if (isFFIType(this._elementType)) {
      return this._elementType.name;
    }
    return 'unknown';
  }

  /**
   * Get the array name
   */
  get name(): string {
    return this._name;
  }

  /**
   * Get the element type
   */
  get elementType(): T {
    return this._elementType;
  }

  /**
   * Get the array length
   */
  get length(): number {
    return this._length;
  }

  /**
   * Get the total size in bytes
   */
  get size(): number {
    return this._elementSize * this._length;
  }

  /**
   * Get the element size in bytes
   */
  get elementSize(): number {
    return this._elementSize;
  }

  /**
   * Get alignment (same as element alignment)
   */
  get alignment(): number {
    // Check isStruct first since Struct also has FFI_TYPE_SYMBOL
    if (isStruct(this._elementType)) {
      return this._elementType.alignment;
    }
    if (isFFIType(this._elementType)) {
      return this._elementType.alignment;
    }
    return 1;
  }

  /**
   * Get the koffi type
   */
  get koffiType(): koffi.IKoffiCType {
    return this._koffiType;
  }

  /**
   * Create a new array instance
   * @param values - Initial values (optional)
   */
  create(values?: ElementTypeMapping<T>[]): ElementTypeMapping<T>[] {
    const arr: ElementTypeMapping<T>[] = new Array(this._length);

    for (let i = 0; i < this._length; i++) {
      if (values && i < values.length) {
        arr[i] = values[i];
      } else {
        arr[i] = this.getDefaultValue() as ElementTypeMapping<T>;
      }
    }

    return arr;
  }

  /**
   * Get default value for element type
   */
  private getDefaultValue(): unknown {
    if (isStruct(this._elementType)) {
      return this._elementType.create();
    }

    const primitiveType = this._elementType as PrimitiveType;
    switch (primitiveType.name) {
      case 'bool':
        return false;
      case 'string':
      case 'cstring':
        return '';
      case 'int64':
      case 'uint64':
      case 'longlong':
      case 'ulonglong':
        return 0n;
      case 'float':
      case 'double':
      case 'int8':
      case 'int16':
      case 'int32':
      case 'uint8':
      case 'uint16':
      case 'uint32':
      case 'char':
      case 'uchar':
      case 'short':
      case 'ushort':
      case 'int':
      case 'uint':
      case 'long':
      case 'ulong':
      case 'size_t':
      case 'ssize_t':
        return 0;
      default:
        return null;
    }
  }

  /**
   * Convert array type to ArrayType interface
   */
  toFFIType(): ArrayType {
    let elementType: FFIType;
    if (isStruct(this._elementType)) {
      elementType = this._elementType.toFFIType();
    } else {
      elementType = this._elementType as FFIType;
    }

    return Object.freeze({
      [FFI_TYPE_SYMBOL]: true as const,
      kind: 'array' as const,
      name: this._name,
      size: this.size,
      alignment: this.alignment,
      elementType,
      length: this._length,
    });
  }
}

/**
 * Check if a value is an FFI Array
 */
export function isFFIArray(value: unknown): value is FFIArray<FFIType> {
  return (
    typeof value === 'object' &&
    value !== null &&
    ARRAY_TYPE_SYMBOL in value &&
    (value as FFIArray)[ARRAY_TYPE_SYMBOL] === true
  );
}

/**
 * Create an FFI array type
 * @param elementType - Type of array elements
 * @param length - Fixed array length
 */
export function createArray<T extends FFIType | Struct<StructDefinition>>(
  elementType: T,
  length: number
): FFIArray<T> {
  return new FFIArray(elementType, length);
}

/**
 * TypedArray helpers for numeric arrays
 * These provide efficient access to numeric array data
 */
export const TypedArrays = {
  /**
   * Create an Int8Array view
   */
  int8Array(length: number): { type: FFIArray<typeof types.int8>; create: () => Int8Array } {
    const type = new FFIArray(types.int8, length);
    return {
      type,
      create: () => new Int8Array(length),
    };
  },

  /**
   * Create an Uint8Array view
   */
  uint8Array(length: number): { type: FFIArray<typeof types.uint8>; create: () => Uint8Array } {
    const type = new FFIArray(types.uint8, length);
    return {
      type,
      create: () => new Uint8Array(length),
    };
  },

  /**
   * Create an Int16Array view
   */
  int16Array(length: number): { type: FFIArray<typeof types.int16>; create: () => Int16Array } {
    const type = new FFIArray(types.int16, length);
    return {
      type,
      create: () => new Int16Array(length),
    };
  },

  /**
   * Create an Uint16Array view
   */
  uint16Array(length: number): { type: FFIArray<typeof types.uint16>; create: () => Uint16Array } {
    const type = new FFIArray(types.uint16, length);
    return {
      type,
      create: () => new Uint16Array(length),
    };
  },

  /**
   * Create an Int32Array view
   */
  int32Array(length: number): { type: FFIArray<typeof types.int32>; create: () => Int32Array } {
    const type = new FFIArray(types.int32, length);
    return {
      type,
      create: () => new Int32Array(length),
    };
  },

  /**
   * Create an Uint32Array view
   */
  uint32Array(length: number): { type: FFIArray<typeof types.uint32>; create: () => Uint32Array } {
    const type = new FFIArray(types.uint32, length);
    return {
      type,
      create: () => new Uint32Array(length),
    };
  },

  /**
   * Create a BigInt64Array view
   */
  int64Array(length: number): { type: FFIArray<typeof types.int64>; create: () => BigInt64Array } {
    const type = new FFIArray(types.int64, length);
    return {
      type,
      create: () => new BigInt64Array(length),
    };
  },

  /**
   * Create a BigUint64Array view
   */
  uint64Array(length: number): { type: FFIArray<typeof types.uint64>; create: () => BigUint64Array } {
    const type = new FFIArray(types.uint64, length);
    return {
      type,
      create: () => new BigUint64Array(length),
    };
  },

  /**
   * Create a Float32Array view
   */
  floatArray(length: number): { type: FFIArray<typeof types.float>; create: () => Float32Array } {
    const type = new FFIArray(types.float, length);
    return {
      type,
      create: () => new Float32Array(length),
    };
  },

  /**
   * Create a Float64Array view
   */
  doubleArray(length: number): { type: FFIArray<typeof types.double>; create: () => Float64Array } {
    const type = new FFIArray(types.double, length);
    return {
      type,
      create: () => new Float64Array(length),
    };
  },
} as const;

// Re-export types for convenience
export { types };
