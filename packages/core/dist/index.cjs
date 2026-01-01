'use strict';

var koffi2 = require('koffi');
var module$1 = require('module');
var fs = require('fs');
var path = require('path');
var url = require('url');

function _interopDefault (e) { return e && e.__esModule ? e : { default: e }; }

var koffi2__default = /*#__PURE__*/_interopDefault(koffi2);

// src/types.ts
var FFI_TYPE_SYMBOL = /* @__PURE__ */ Symbol.for("modern-ffi:type");
function createPrimitiveType(name, koffiType, size, alignment) {
  return Object.freeze({
    [FFI_TYPE_SYMBOL]: true,
    kind: "primitive",
    name,
    koffiType,
    size,
    alignment: size
  });
}
function createPointerType(targetType = null) {
  const ptrSize = process.arch === "x64" || process.arch === "arm64" ? 8 : 4;
  return Object.freeze({
    [FFI_TYPE_SYMBOL]: true,
    kind: "pointer",
    name: targetType ? `${targetType.name}*` : "void*",
    size: ptrSize,
    alignment: ptrSize,
    targetType
  });
}
var types = {
  // Void
  void: createPrimitiveType("void", "void", 0),
  // Boolean
  bool: createPrimitiveType("bool", "bool", 1),
  // Signed integers
  int8: createPrimitiveType("int8", "int8", 1),
  int16: createPrimitiveType("int16", "int16", 2),
  int32: createPrimitiveType("int32", "int32", 4),
  int64: createPrimitiveType("int64", "int64", 8),
  // Unsigned integers
  uint8: createPrimitiveType("uint8", "uint8", 1),
  uint16: createPrimitiveType("uint16", "uint16", 2),
  uint32: createPrimitiveType("uint32", "uint32", 4),
  uint64: createPrimitiveType("uint64", "uint64", 8),
  // Floating point
  float: createPrimitiveType("float", "float32", 4),
  double: createPrimitiveType("double", "float64", 8),
  // C type aliases
  char: createPrimitiveType("char", "char", 1),
  uchar: createPrimitiveType("uchar", "uchar", 1),
  short: createPrimitiveType("short", "short", 2),
  ushort: createPrimitiveType("ushort", "ushort", 2),
  int: createPrimitiveType("int", "int", 4),
  uint: createPrimitiveType("uint", "uint", 4),
  long: createPrimitiveType("long", "long", process.arch === "x64" && process.platform !== "win32" ? 8 : 4),
  ulong: createPrimitiveType("ulong", "ulong", process.arch === "x64" && process.platform !== "win32" ? 8 : 4),
  longlong: createPrimitiveType("longlong", "int64", 8),
  ulonglong: createPrimitiveType("ulonglong", "uint64", 8),
  // Size types
  size_t: createPrimitiveType("size_t", "size_t", process.arch === "x64" || process.arch === "arm64" ? 8 : 4),
  ssize_t: createPrimitiveType("ssize_t", "intptr", process.arch === "x64" || process.arch === "arm64" ? 8 : 4),
  // Pointer types
  pointer: createPointerType(null),
  "void*": createPointerType(null),
  // String types
  string: createPrimitiveType("string", "str", process.arch === "x64" || process.arch === "arm64" ? 8 : 4),
  cstring: createPrimitiveType("cstring", "str", process.arch === "x64" || process.arch === "arm64" ? 8 : 4),
  // Buffer (for passing raw memory)
  Buffer: createPointerType(null)
};
var CType = types;
function isFFIType(value) {
  return typeof value === "object" && value !== null && FFI_TYPE_SYMBOL in value && value[FFI_TYPE_SYMBOL] === true;
}
function getKoffiType(type, koffiInstance) {
  if (type.kind === "primitive") {
    const primitiveType = type;
    if (primitiveType.koffiType === "str") {
      return "str";
    }
    return primitiveType.koffiType;
  }
  if (type.kind === "pointer") {
    const ptrType = type;
    if (!ptrType.targetType) {
      return "void*";
    }
    return koffiInstance.pointer(getKoffiType(ptrType.targetType, koffiInstance));
  }
  if (type.kind === "array") {
    const arrType = type;
    return koffiInstance.array(getKoffiType(arrType.elementType, koffiInstance), arrType.length);
  }
  if (type.kind === "struct") {
    const structType = type;
    const fields = {};
    for (const [name, fieldType] of Object.entries(structType.fields)) {
      fields[name] = getKoffiType(fieldType, koffiInstance);
    }
    return koffiInstance.struct(structType.name, fields);
  }
  throw new Error(`Unsupported FFI type: ${type.name}`);
}
var STRUCT_TYPE_SYMBOL = /* @__PURE__ */ Symbol.for("modern-ffi:struct");
var Struct = class {
  [STRUCT_TYPE_SYMBOL] = true;
  [FFI_TYPE_SYMBOL] = true;
  kind = "struct";
  _definition;
  _koffiType;
  _name;
  _size;
  _alignment;
  _offsets;
  _fieldTypes;
  /**
   * Create a new Struct type
   * @param definition - Field definitions
   * @param options - Struct options
   */
  constructor(definition, options = {}) {
    this._definition = definition;
    this._name = options.name || `Struct_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    this._offsets = /* @__PURE__ */ new Map();
    this._fieldTypes = /* @__PURE__ */ new Map();
    const koffiFields = {};
    for (const [fieldName, fieldType] of Object.entries(definition)) {
      this._fieldTypes.set(fieldName, fieldType);
      if (isStruct(fieldType)) {
        koffiFields[fieldName] = fieldType.koffiType;
      } else if (isFFIType(fieldType)) {
        koffiFields[fieldName] = getKoffiType(fieldType, koffi2__default.default);
      } else {
        throw new Error(`Invalid field type for "${fieldName}"`);
      }
    }
    this._koffiType = koffi2__default.default.struct(this._name, koffiFields);
    const typeInfo = koffi2__default.default.introspect(this._koffiType);
    this._size = typeInfo.size;
    this._alignment = typeInfo.alignment;
    let offset = 0;
    for (const [fieldName, fieldType] of Object.entries(definition)) {
      const fieldSize = this.getFieldSize(fieldType);
      const fieldAlignment = this.getFieldAlignment(fieldType);
      if (options.pack && options.pack !== "natural") {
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
  getFieldSize(type) {
    if (isStruct(type)) {
      return type.size;
    }
    return type.size;
  }
  /**
   * Get field alignment
   */
  getFieldAlignment(type) {
    if (isStruct(type)) {
      return type.alignment;
    }
    return type.alignment;
  }
  /**
   * Get the struct name
   */
  get name() {
    return this._name;
  }
  /**
   * Get the struct size in bytes
   */
  get size() {
    return this._size;
  }
  /**
   * Get the struct alignment
   */
  get alignment() {
    return this._alignment;
  }
  /**
   * Get the koffi type
   */
  get koffiType() {
    return this._koffiType;
  }
  /**
   * Get field offset
   */
  offsetOf(fieldName) {
    const offset = this._offsets.get(fieldName);
    if (offset === void 0) {
      throw new Error(`Unknown field: ${String(fieldName)}`);
    }
    return offset;
  }
  /**
   * Get field type
   */
  typeOf(fieldName) {
    const type = this._fieldTypes.get(fieldName);
    if (!type) {
      throw new Error(`Unknown field: ${String(fieldName)}`);
    }
    return type;
  }
  /**
   * Get all field names
   */
  get fields() {
    return Object.keys(this._definition);
  }
  /**
   * Create a new instance of this struct
   * @param values - Initial field values
   */
  create(values = {}) {
    const instance = {};
    for (const fieldName of Object.keys(this._definition)) {
      if (fieldName in values) {
        instance[fieldName] = values[fieldName];
      } else {
        const fieldType = this._fieldTypes.get(fieldName);
        instance[fieldName] = this.getDefaultValue(fieldType);
      }
    }
    return instance;
  }
  /**
   * Get default value for a field type
   */
  getDefaultValue(type) {
    if (isStruct(type)) {
      return type.create();
    }
    const primitiveType = type;
    switch (primitiveType.name) {
      case "bool":
        return false;
      case "string":
      case "cstring":
        return "";
      case "int64":
      case "uint64":
      case "longlong":
      case "ulonglong":
        return 0n;
      case "float":
      case "double":
      case "int8":
      case "int16":
      case "int32":
      case "uint8":
      case "uint16":
      case "uint32":
      case "char":
      case "uchar":
      case "short":
      case "ushort":
      case "int":
      case "uint":
      case "long":
      case "ulong":
      case "size_t":
      case "ssize_t":
        return 0;
      default:
        return null;
    }
  }
  /**
   * Convert struct type to StructType interface
   */
  toFFIType() {
    const fields = {};
    const offsets = {};
    for (const [name, type] of this._fieldTypes.entries()) {
      if (isStruct(type)) {
        fields[name] = type.toFFIType();
      } else {
        fields[name] = type;
      }
      offsets[name] = this._offsets.get(name);
    }
    return Object.freeze({
      [FFI_TYPE_SYMBOL]: true,
      kind: "struct",
      name: this._name,
      size: this._size,
      alignment: this._alignment,
      fields,
      offsets
    });
  }
};
function isStruct(value) {
  return typeof value === "object" && value !== null && STRUCT_TYPE_SYMBOL in value && value[STRUCT_TYPE_SYMBOL] === true;
}
function createStruct(definition, options) {
  return new Struct(definition, options);
}
function structPointer(struct) {
  return koffi2__default.default.pointer(struct.koffiType);
}
function structArray(struct, length) {
  return koffi2__default.default.array(struct.koffiType, length);
}

// src/ffi.ts
function resolveType(type) {
  if (isStruct(type)) {
    return type.koffiType;
  }
  if (isFFIType(type)) {
    return getKoffiType(type, koffi2__default.default);
  }
  throw new Error("Invalid type");
}
function toKoffiSignature(returnType, paramTypes) {
  return {
    ret: resolveType(returnType),
    params: paramTypes.map((t) => resolveType(t))
  };
}
var Library = class {
  lib;
  functions = /* @__PURE__ */ new Map();
  definitions;
  /**
   * Create a new Library instance
   * @param name - Library name or path (e.g., 'libm', 'kernel32.dll', '/usr/lib/libfoo.so')
   * @param functions - Function definitions
   * @param options - Library options
   */
  constructor(name, functions, options = {}) {
    this.definitions = functions;
    try {
      this.lib = koffi2__default.default.load(name);
    } catch (error) {
      const extensions = process.platform === "win32" ? [".dll"] : process.platform === "darwin" ? [".dylib", ".so"] : [".so"];
      let loaded = false;
      for (const ext of extensions) {
        if (!name.endsWith(ext)) {
          try {
            this.lib = koffi2__default.default.load(name + ext);
            loaded = true;
            break;
          } catch {
          }
        }
      }
      if (!loaded) {
        throw new Error(`Failed to load library "${name}": ${error.message}`);
      }
    }
    if (!options.lazy) {
      for (const funcName of Object.keys(functions)) {
        this.loadFunction(funcName);
      }
    }
    return new Proxy(this, {
      get: (target, prop) => {
        if (prop in target) {
          const value = target[prop];
          if (typeof value === "function") {
            return value.bind(target);
          }
          return value;
        }
        if (prop in this.definitions) {
          return (...args) => target.call(prop, ...args);
        }
        return void 0;
      }
    });
  }
  /**
   * Load a function from the library
   */
  loadFunction(name) {
    if (this.functions.has(name)) {
      return this.functions.get(name);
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
  call(name, ...args) {
    const fn = this.loadFunction(name);
    return fn(...args);
  }
  /**
   * Get the raw koffi library handle
   */
  get handle() {
    return this.lib;
  }
  /**
   * Close the library and free resources
   */
  close() {
    this.lib.unload();
    this.functions.clear();
  }
  /**
   * Check if a function is defined
   */
  hasFunction(name) {
    return name in this.definitions;
  }
  /**
   * Get the list of defined function names
   */
  getFunctionNames() {
    return Object.keys(this.definitions);
  }
};
function createLibrary(name, functions, options) {
  return new Library(name, functions, options);
}
function callback(returnType, paramTypes) {
  return koffi2__default.default.proto(
    getKoffiType(returnType, koffi2__default.default),
    paramTypes.map((t) => getKoffiType(t, koffi2__default.default))
  );
}
function registerCallback(callbackType, fn) {
  return koffi2__default.default.register(fn, callbackType);
}
function unregisterCallback(cb) {
  koffi2__default.default.unregister(cb);
}
var ARRAY_TYPE_SYMBOL = /* @__PURE__ */ Symbol.for("modern-ffi:array");
var FFIArray = class {
  [ARRAY_TYPE_SYMBOL] = true;
  [FFI_TYPE_SYMBOL] = true;
  kind = "array";
  _elementType;
  _length;
  _koffiType;
  _elementSize;
  _name;
  /**
   * Create a new FFI Array type
   * @param elementType - Type of array elements
   * @param length - Fixed array length
   */
  constructor(elementType, length) {
    if (length <= 0 || !Number.isInteger(length)) {
      throw new Error("Array length must be a positive integer");
    }
    this._elementType = elementType;
    this._length = length;
    let koffiElementType;
    if (isStruct(elementType)) {
      koffiElementType = elementType.koffiType;
      this._elementSize = elementType.size;
    } else if (isFFIType(elementType)) {
      koffiElementType = getKoffiType(elementType, koffi2__default.default);
      this._elementSize = elementType.size;
    } else {
      throw new Error("Invalid element type");
    }
    this._koffiType = koffi2__default.default.array(koffiElementType, length);
    this._name = `${this.getElementTypeName()}[${length}]`;
  }
  /**
   * Get element type name
   */
  getElementTypeName() {
    if (isStruct(this._elementType)) {
      return this._elementType.name;
    }
    if (isFFIType(this._elementType)) {
      return this._elementType.name;
    }
    return "unknown";
  }
  /**
   * Get the array name
   */
  get name() {
    return this._name;
  }
  /**
   * Get the element type
   */
  get elementType() {
    return this._elementType;
  }
  /**
   * Get the array length
   */
  get length() {
    return this._length;
  }
  /**
   * Get the total size in bytes
   */
  get size() {
    return this._elementSize * this._length;
  }
  /**
   * Get the element size in bytes
   */
  get elementSize() {
    return this._elementSize;
  }
  /**
   * Get alignment (same as element alignment)
   */
  get alignment() {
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
  get koffiType() {
    return this._koffiType;
  }
  /**
   * Create a new array instance
   * @param values - Initial values (optional)
   */
  create(values) {
    const arr = new Array(this._length);
    for (let i = 0; i < this._length; i++) {
      if (values && i < values.length) {
        arr[i] = values[i];
      } else {
        arr[i] = this.getDefaultValue();
      }
    }
    return arr;
  }
  /**
   * Get default value for element type
   */
  getDefaultValue() {
    if (isStruct(this._elementType)) {
      return this._elementType.create();
    }
    const primitiveType = this._elementType;
    switch (primitiveType.name) {
      case "bool":
        return false;
      case "string":
      case "cstring":
        return "";
      case "int64":
      case "uint64":
      case "longlong":
      case "ulonglong":
        return 0n;
      case "float":
      case "double":
      case "int8":
      case "int16":
      case "int32":
      case "uint8":
      case "uint16":
      case "uint32":
      case "char":
      case "uchar":
      case "short":
      case "ushort":
      case "int":
      case "uint":
      case "long":
      case "ulong":
      case "size_t":
      case "ssize_t":
        return 0;
      default:
        return null;
    }
  }
  /**
   * Convert array type to ArrayType interface
   */
  toFFIType() {
    let elementType;
    if (isStruct(this._elementType)) {
      elementType = this._elementType.toFFIType();
    } else {
      elementType = this._elementType;
    }
    return Object.freeze({
      [FFI_TYPE_SYMBOL]: true,
      kind: "array",
      name: this._name,
      size: this.size,
      alignment: this.alignment,
      elementType,
      length: this._length
    });
  }
};
function isFFIArray(value) {
  return typeof value === "object" && value !== null && ARRAY_TYPE_SYMBOL in value && value[ARRAY_TYPE_SYMBOL] === true;
}
function createArray(elementType, length) {
  return new FFIArray(elementType, length);
}
var TypedArrays = {
  /**
   * Create an Int8Array view
   */
  int8Array(length) {
    const type = new FFIArray(types.int8, length);
    return {
      type,
      create: () => new Int8Array(length)
    };
  },
  /**
   * Create an Uint8Array view
   */
  uint8Array(length) {
    const type = new FFIArray(types.uint8, length);
    return {
      type,
      create: () => new Uint8Array(length)
    };
  },
  /**
   * Create an Int16Array view
   */
  int16Array(length) {
    const type = new FFIArray(types.int16, length);
    return {
      type,
      create: () => new Int16Array(length)
    };
  },
  /**
   * Create an Uint16Array view
   */
  uint16Array(length) {
    const type = new FFIArray(types.uint16, length);
    return {
      type,
      create: () => new Uint16Array(length)
    };
  },
  /**
   * Create an Int32Array view
   */
  int32Array(length) {
    const type = new FFIArray(types.int32, length);
    return {
      type,
      create: () => new Int32Array(length)
    };
  },
  /**
   * Create an Uint32Array view
   */
  uint32Array(length) {
    const type = new FFIArray(types.uint32, length);
    return {
      type,
      create: () => new Uint32Array(length)
    };
  },
  /**
   * Create a BigInt64Array view
   */
  int64Array(length) {
    const type = new FFIArray(types.int64, length);
    return {
      type,
      create: () => new BigInt64Array(length)
    };
  },
  /**
   * Create a BigUint64Array view
   */
  uint64Array(length) {
    const type = new FFIArray(types.uint64, length);
    return {
      type,
      create: () => new BigUint64Array(length)
    };
  },
  /**
   * Create a Float32Array view
   */
  floatArray(length) {
    const type = new FFIArray(types.float, length);
    return {
      type,
      create: () => new Float32Array(length)
    };
  },
  /**
   * Create a Float64Array view
   */
  doubleArray(length) {
    const type = new FFIArray(types.double, length);
    return {
      type,
      create: () => new Float64Array(length)
    };
  }
};
var ADDON_EXTENSIONS = {
  win32: [".node", ".dll"],
  darwin: [".node", ".dylib"],
  linux: [".node", ".so"],
  freebsd: [".node", ".so"],
  sunos: [".node", ".so"],
  aix: [".node", ".so"]
};
var BUILD_DIRECTORIES = [
  "build/Release",
  "build/Debug",
  "build",
  "out/Release",
  "out/Debug",
  "prebuilds",
  "bin",
  "lib",
  "Release",
  "Debug",
  "."
];
var PREBUILD_PATTERNS = [
  `${process.platform}-${process.arch}`,
  `${process.platform}-${process.arch}-napi`,
  `${process.platform}-${process.arch}-${process.versions.modules}`
];
function getCallerDirectory() {
  const originalPrepareStackTrace = Error.prepareStackTrace;
  Error.prepareStackTrace = (_, stack2) => stack2;
  const err = new Error();
  const stack = err.stack;
  Error.prepareStackTrace = originalPrepareStackTrace;
  for (let i = 2; i < stack.length; i++) {
    const fileName = stack[i].getFileName();
    if (fileName && !fileName.includes("bindings.")) {
      if (fileName.startsWith("file://")) {
        return path.dirname(url.fileURLToPath(fileName));
      }
      return path.dirname(fileName);
    }
  }
  return process.cwd();
}
function findPackageRoot(startDir) {
  let currentDir = path.resolve(startDir);
  const root = path.resolve("/");
  while (currentDir !== root) {
    if (fs.existsSync(path.join(currentDir, "package.json"))) {
      return currentDir;
    }
    currentDir = path.dirname(currentDir);
  }
  return null;
}
function findAddonInDir(dir, name) {
  const extensions = ADDON_EXTENSIONS[process.platform] || [".node"];
  if (!fs.existsSync(dir)) {
    return null;
  }
  for (const ext of extensions) {
    const addonPath = path.join(dir, name + ext);
    if (fs.existsSync(addonPath)) {
      return addonPath;
    }
  }
  try {
    const files = fs.readdirSync(dir);
    for (const file of files) {
      if (file.endsWith(".node")) {
        if (!name || path.basename(file, ".node") === name) {
          return path.join(dir, file);
        }
      }
    }
    for (const file of files) {
      const ext = path.extname(file);
      if (extensions.includes(ext)) {
        const baseName = path.basename(file, ext);
        if (!name || baseName === name || baseName === "binding" || baseName === "bindings") {
          return path.join(dir, file);
        }
      }
    }
  } catch {
  }
  return null;
}
function findPrebuild(packageRoot, name) {
  const prebuildsDir = path.join(packageRoot, "prebuilds");
  if (!fs.existsSync(prebuildsDir)) {
    return null;
  }
  for (const pattern of PREBUILD_PATTERNS) {
    const prebuildPath = path.join(prebuildsDir, pattern);
    const found = findAddonInDir(prebuildPath, name);
    if (found) {
      return found;
    }
  }
  return null;
}
function bindings(nameOrOptions = {}) {
  const options = typeof nameOrOptions === "string" ? { name: nameOrOptions } : nameOrOptions;
  const {
    name = "bindings",
    searchPaths = [],
    modulePath,
    throwOnError = true
  } = options;
  const startDir = modulePath || getCallerDirectory();
  const packageRoot = findPackageRoot(startDir);
  const searchDirs = [];
  searchDirs.push(...searchPaths);
  if (packageRoot) {
    for (const buildDir of BUILD_DIRECTORIES) {
      searchDirs.push(path.join(packageRoot, buildDir));
    }
    const prebuild = findPrebuild(packageRoot, name);
    if (prebuild) {
      try {
        const require2 = module$1.createRequire(path.join(startDir, "index.js"));
        return require2(prebuild);
      } catch {
      }
    }
  }
  for (const buildDir of BUILD_DIRECTORIES) {
    const dir = path.join(startDir, buildDir);
    if (!searchDirs.includes(dir)) {
      searchDirs.push(dir);
    }
  }
  for (const dir of searchDirs) {
    const addonPath = findAddonInDir(dir, name);
    if (addonPath) {
      try {
        const require2 = module$1.createRequire(path.join(startDir, "index.js"));
        return require2(addonPath);
      } catch (error) {
      }
    }
  }
  if (throwOnError) {
    const message = `Could not locate the bindings file "${name}". Searched in:
${searchDirs.join("\n")}`;
    throw new Error(message);
  }
  return void 0;
}
function hasBindings(nameOrOptions = {}) {
  try {
    bindings({ ...normalizeOptions(nameOrOptions), throwOnError: true });
    return true;
  } catch {
    return false;
  }
}
function getBindingsPath(nameOrOptions = {}) {
  const options = normalizeOptions(nameOrOptions);
  const { name = "bindings", searchPaths = [], modulePath } = options;
  const startDir = modulePath || getCallerDirectory();
  const packageRoot = findPackageRoot(startDir);
  const searchDirs = [...searchPaths];
  if (packageRoot) {
    const prebuild = findPrebuild(packageRoot, name);
    if (prebuild) {
      return prebuild;
    }
    for (const buildDir of BUILD_DIRECTORIES) {
      searchDirs.push(path.join(packageRoot, buildDir));
    }
  }
  for (const buildDir of BUILD_DIRECTORIES) {
    const dir = path.join(startDir, buildDir);
    if (!searchDirs.includes(dir)) {
      searchDirs.push(dir);
    }
  }
  for (const dir of searchDirs) {
    const addonPath = findAddonInDir(dir, name);
    if (addonPath) {
      return addonPath;
    }
  }
  return null;
}
function normalizeOptions(nameOrOptions) {
  return typeof nameOrOptions === "string" ? { name: nameOrOptions } : nameOrOptions;
}
function getLibraryName(baseName) {
  switch (process.platform) {
    case "win32":
      return baseName.endsWith(".dll") ? baseName : `${baseName}.dll`;
    case "darwin":
      if (baseName.endsWith(".dylib")) return baseName;
      if (baseName.startsWith("lib")) return `${baseName}.dylib`;
      return `lib${baseName}.dylib`;
    default:
      if (baseName.endsWith(".so")) return baseName;
      if (baseName.startsWith("lib")) return `${baseName}.so`;
      return `lib${baseName}.so`;
  }
}
function getSystemLibraryPaths() {
  switch (process.platform) {
    case "win32":
      return [
        process.env.SYSTEMROOT ? path.join(process.env.SYSTEMROOT, "System32") : "C:\\Windows\\System32",
        process.env.SYSTEMROOT ? path.join(process.env.SYSTEMROOT, "SysWOW64") : "C:\\Windows\\SysWOW64"
      ];
    case "darwin":
      return [
        "/usr/lib",
        "/usr/local/lib",
        "/opt/homebrew/lib",
        "/Library/Frameworks"
      ];
    default:
      return [
        "/usr/lib",
        "/usr/local/lib",
        "/lib",
        `/usr/lib/${process.arch}-linux-gnu`,
        "/usr/lib64",
        "/lib64"
      ];
  }
}

Object.defineProperty(exports, "koffi", {
  enumerable: true,
  get: function () { return koffi2__default.default; }
});
exports.ARRAY_TYPE_SYMBOL = ARRAY_TYPE_SYMBOL;
exports.CType = CType;
exports.FFIArray = FFIArray;
exports.FFI_TYPE_SYMBOL = FFI_TYPE_SYMBOL;
exports.Library = Library;
exports.STRUCT_TYPE_SYMBOL = STRUCT_TYPE_SYMBOL;
exports.Struct = Struct;
exports.TypedArrays = TypedArrays;
exports.bindings = bindings;
exports.callback = callback;
exports.createArray = createArray;
exports.createLibrary = createLibrary;
exports.createPointerType = createPointerType;
exports.createStruct = createStruct;
exports.getBindingsPath = getBindingsPath;
exports.getKoffiType = getKoffiType;
exports.getLibraryName = getLibraryName;
exports.getSystemLibraryPaths = getSystemLibraryPaths;
exports.hasBindings = hasBindings;
exports.isFFIArray = isFFIArray;
exports.isFFIType = isFFIType;
exports.isStruct = isStruct;
exports.registerCallback = registerCallback;
exports.structArray = structArray;
exports.structPointer = structPointer;
exports.types = types;
exports.unregisterCallback = unregisterCallback;
//# sourceMappingURL=index.cjs.map
//# sourceMappingURL=index.cjs.map