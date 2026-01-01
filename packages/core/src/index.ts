/**
 * @modern-ffi/core
 *
 * Modern FFI library for Node.js
 * A unified replacement for ffi-napi, ref-napi, ref-struct-napi, ref-array-napi, and bindings
 * Built on koffi for better performance and safety
 */

// Type definitions
export {
  types,
  CType,
  isFFIType,
  getKoffiType,
  createPointerType,
  FFI_TYPE_SYMBOL,
  type FFIType,
  type PrimitiveType,
  type PointerType,
  type ArrayType,
  type StructType,
  type UnionType,
  type FunctionPointerType,
  type AnyFFIType,
  type TypeMapping,
} from './types.js';

// Library (FFI) functionality
export {
  Library,
  createLibrary,
  callback,
  registerCallback,
  unregisterCallback,
  type FunctionSignature,
  type LibraryFunctions,
  type LibraryOptions,
} from './ffi.js';

// Struct functionality
export {
  Struct,
  createStruct,
  isStruct,
  structPointer,
  structArray,
  STRUCT_TYPE_SYMBOL,
  type StructDefinition,
  type StructInstance,
  type StructOptions,
  type FieldTypeMapping,
} from './struct.js';

// Array functionality
export {
  FFIArray,
  createArray,
  isFFIArray,
  TypedArrays,
  ARRAY_TYPE_SYMBOL,
} from './array.js';

// Native bindings loader
export {
  bindings,
  hasBindings,
  getBindingsPath,
  getLibraryName,
  getSystemLibraryPaths,
  type BindingsOptions,
} from './bindings.js';

// Re-export koffi for advanced usage
import koffi from 'koffi';
export { koffi };
