/**
 * Struct implementation for FFI
 * Provides C-style struct definitions with typed field access
 */

import koffi from 'koffi';
import {
  types,
  getKoffiType,
  isFFIType,
  FFI_TYPE_SYMBOL,
  type FFIType,
  type StructType,
  type PrimitiveType,
} from './types.js';

/** Field definition for a struct */
export type StructDefinition = Record<string, FFIType | Struct<StructDefinition>>;

/** TypeScript type mapping for struct fields */
export type FieldTypeMapping<T extends FFIType | Struct<StructDefinition>> =
  T extends Struct<infer D> ? StructInstance<D> :
  T extends PrimitiveType ?
    T['name'] extends 'void' ? void :
    T['name'] extends 'bool' ? boolean :
    T['name'] extends 'string' | 'cstring' ? string :
    T['name'] extends 'float' | 'double' ? number :
    T['name'] extends 'int64' | 'uint64' | 'longlong' | 'ulonglong' ? bigint :
    number :
  unknown;

/** Struct instance type with typed fields */
export type StructInstance<T extends StructDefinition> = {
  [K in keyof T]: FieldTypeMapping<T[K]>;
};

/** Options for struct creation */
export interface StructOptions {
  /** Struct name (for debugging and type registration) */
  name?: string;
  /** Packing alignment (1, 2, 4, 8, or 'natural') */
  pack?: 1 | 2 | 4 | 8 | 'natural';
}

/** Symbol for struct type marker */
export const STRUCT_TYPE_SYMBOL = Symbol.for('modern-ffi:struct');

/**
 * Struct class - defines a C-style struct
 */
export class Struct<T extends StructDefinition = StructDefinition> {
  readonly [STRUCT_TYPE_SYMBOL] = true;
  readonly [FFI_TYPE_SYMBOL] = true;
  readonly kind = 'struct' as const;

  private readonly _definition: T;
  private readonly _koffiType: koffi.IKoffiCType;
  private readonly _name: string;
  private readonly _size: number;
  private readonly _alignment: number;
  private readonly _offsets: Map<string, number>;
  private readonly _fieldTypes: Map<string, FFIType | Struct<StructDefinition>>;

  /**
   * Create a new Struct type
   * @param definition - Field definitions
   * @param options - Struct options
   */
  constructor(definition: T, options: StructOptions = {}) {
    this._definition = definition;
    this._name = options.name || `Struct_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this._offsets = new Map();
    this._fieldTypes = new Map();

    // Build koffi struct definition
    const koffiFields: Record<string, koffi.IKoffiCType> = {};

    for (const [fieldName, fieldType] of Object.entries(definition)) {
      this._fieldTypes.set(fieldName, fieldType);

      // Check isStruct first since Struct also has FFI_TYPE_SYMBOL
      if (isStruct(fieldType)) {
        koffiFields[fieldName] = fieldType.koffiType;
      } else if (isFFIType(fieldType)) {
        koffiFields[fieldName] = getKoffiType(fieldType, koffi);
      } else {
        throw new Error(`Invalid field type for "${fieldName}"`);
      }
    }

    // Register the struct with koffi
    // Note: koffi.struct() uses natural alignment by default
    // For packed structs, koffi.pack() should be used but its API differs
    this._koffiType = koffi.struct(this._name, koffiFields);

    // Get size and alignment from koffi
    const typeInfo = koffi.introspect(this._koffiType);
    this._size = typeInfo.size;
    this._alignment = typeInfo.alignment;

    // Calculate field offsets
    let offset = 0;
    for (const [fieldName, fieldType] of Object.entries(definition)) {
      const fieldSize = this.getFieldSize(fieldType);
      const fieldAlignment = this.getFieldAlignment(fieldType);

      // Align offset
      if (options.pack && options.pack !== 'natural') {
        const packAlign = Math.min(fieldAlignment, options.pack);
        offset = Math.ceil(offset / packAlign) * packAlign;
      } else {
        offset = Math.ceil(offset / fieldAlignment) * fieldAlignment;
      }

      this._offsets.set(fieldName, offset);
      offset += fieldSize;
    }
  }

  /**
   * Get field size
   */
  private getFieldSize(type: FFIType | Struct<StructDefinition>): number {
    if (isStruct(type)) {
      return type.size;
    }
    return type.size;
  }

  /**
   * Get field alignment
   */
  private getFieldAlignment(type: FFIType | Struct<StructDefinition>): number {
    if (isStruct(type)) {
      return type.alignment;
    }
    return type.alignment;
  }

  /**
   * Get the struct name
   */
  get name(): string {
    return this._name;
  }

  /**
   * Get the struct size in bytes
   */
  get size(): number {
    return this._size;
  }

  /**
   * Get the struct alignment
   */
  get alignment(): number {
    return this._alignment;
  }

  /**
   * Get the koffi type
   */
  get koffiType(): koffi.IKoffiCType {
    return this._koffiType;
  }

  /**
   * Get field offset
   */
  offsetOf(fieldName: keyof T): number {
    const offset = this._offsets.get(fieldName as string);
    if (offset === undefined) {
      throw new Error(`Unknown field: ${String(fieldName)}`);
    }
    return offset;
  }

  /**
   * Get field type
   */
  typeOf(fieldName: keyof T): FFIType | Struct<StructDefinition> {
    const type = this._fieldTypes.get(fieldName as string);
    if (!type) {
      throw new Error(`Unknown field: ${String(fieldName)}`);
    }
    return type;
  }

  /**
   * Get all field names
   */
  get fields(): (keyof T)[] {
    return Object.keys(this._definition) as (keyof T)[];
  }

  /**
   * Create a new instance of this struct
   * @param values - Initial field values
   */
  create(values: Partial<StructInstance<T>> = {}): StructInstance<T> {
    const instance = {} as StructInstance<T>;

    for (const fieldName of Object.keys(this._definition)) {
      if (fieldName in values) {
        (instance as Record<string, unknown>)[fieldName] = (values as Record<string, unknown>)[fieldName];
      } else {
        // Initialize with default value based on type
        const fieldType = this._fieldTypes.get(fieldName)!;
        (instance as Record<string, unknown>)[fieldName] = this.getDefaultValue(fieldType);
      }
    }

    return instance;
  }

  /**
   * Get default value for a field type
   */
  private getDefaultValue(type: FFIType | Struct<StructDefinition>): unknown {
    if (isStruct(type)) {
      return type.create();
    }

    const primitiveType = type as PrimitiveType;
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
   * Convert struct type to StructType interface
   */
  toFFIType(): StructType {
    const fields: Record<string, FFIType> = {};
    const offsets: Record<string, number> = {};

    for (const [name, type] of this._fieldTypes.entries()) {
      if (isStruct(type)) {
        fields[name] = type.toFFIType();
      } else {
        fields[name] = type;
      }
      offsets[name] = this._offsets.get(name)!;
    }

    return Object.freeze({
      [FFI_TYPE_SYMBOL]: true as const,
      kind: 'struct' as const,
      name: this._name,
      size: this._size,
      alignment: this._alignment,
      fields,
      offsets,
    });
  }
}

/**
 * Check if a value is a Struct
 */
export function isStruct(value: unknown): value is Struct<StructDefinition> {
  return (
    typeof value === 'object' &&
    value !== null &&
    STRUCT_TYPE_SYMBOL in value &&
    (value as Struct<StructDefinition>)[STRUCT_TYPE_SYMBOL] === true
  );
}

/**
 * Create a struct type with type inference
 * This is a convenience function for creating structs
 */
export function createStruct<T extends StructDefinition>(
  definition: T,
  options?: StructOptions
): Struct<T> {
  return new Struct(definition, options);
}

/**
 * Define a pointer to a struct
 */
export function structPointer<T extends StructDefinition>(
  struct: Struct<T>
): koffi.IKoffiCType {
  return koffi.pointer(struct.koffiType);
}

/**
 * Define an array of structs
 */
export function structArray<T extends StructDefinition>(
  struct: Struct<T>,
  length: number
): koffi.IKoffiCType {
  return koffi.array(struct.koffiType, length);
}

// Re-export types for convenience
export { types };
