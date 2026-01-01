/**
 * Native addon bindings loader
 * Provides functionality similar to the 'bindings' package
 * Automatically locates and loads native Node.js addons
 */

import { createRequire } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import { join, dirname, basename, extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Options for loading bindings */
export interface BindingsOptions {
  /** The name of the native addon (without extension) */
  name?: string;
  /** Additional search paths */
  searchPaths?: string[];
  /** Module path to start searching from */
  modulePath?: string;
  /** Whether to throw on failure (default: true) */
  throwOnError?: boolean;
}

/** Native addon file extensions by platform */
const ADDON_EXTENSIONS: Record<string, string[]> = {
  win32: ['.node', '.dll'],
  darwin: ['.node', '.dylib'],
  linux: ['.node', '.so'],
  freebsd: ['.node', '.so'],
  sunos: ['.node', '.so'],
  aix: ['.node', '.so'],
};

/** Common build output directories */
const BUILD_DIRECTORIES = [
  'build/Release',
  'build/Debug',
  'build',
  'out/Release',
  'out/Debug',
  'prebuilds',
  'bin',
  'lib',
  'Release',
  'Debug',
  '.',
];

/** Prebuild path patterns */
const PREBUILD_PATTERNS = [
  `${process.platform}-${process.arch}`,
  `${process.platform}-${process.arch}-napi`,
  `${process.platform}-${process.arch}-${process.versions.modules}`,
];

/**
 * Find the calling module's directory
 */
function getCallerDirectory(): string {
  const originalPrepareStackTrace = Error.prepareStackTrace;
  Error.prepareStackTrace = (_, stack) => stack;

  const err = new Error();
  const stack = err.stack as unknown as NodeJS.CallSite[];

  Error.prepareStackTrace = originalPrepareStackTrace;

  // Skip this function and bindings() to find the actual caller
  for (let i = 2; i < stack.length; i++) {
    const fileName = stack[i].getFileName();
    if (fileName && !fileName.includes('bindings.')) {
      // Handle both file:// URLs and regular paths
      if (fileName.startsWith('file://')) {
        return dirname(fileURLToPath(fileName));
      }
      return dirname(fileName);
    }
  }

  return process.cwd();
}

/**
 * Find the package root (directory containing package.json)
 */
function findPackageRoot(startDir: string): string | null {
  let currentDir = resolve(startDir);
  const root = resolve('/');

  while (currentDir !== root) {
    if (existsSync(join(currentDir, 'package.json'))) {
      return currentDir;
    }
    currentDir = dirname(currentDir);
  }

  return null;
}

/**
 * Search for native addon in a directory
 */
function findAddonInDir(dir: string, name: string): string | null {
  const extensions = ADDON_EXTENSIONS[process.platform] || ['.node'];

  if (!existsSync(dir)) {
    return null;
  }

  // Try exact name with each extension
  for (const ext of extensions) {
    const addonPath = join(dir, name + ext);
    if (existsSync(addonPath)) {
      return addonPath;
    }
  }

  // Try to find any .node file in the directory
  try {
    const files = readdirSync(dir);
    for (const file of files) {
      if (file.endsWith('.node')) {
        // If no specific name, or name matches
        if (!name || basename(file, '.node') === name) {
          return join(dir, file);
        }
      }
    }

    // Check for addon in any extension
    for (const file of files) {
      const ext = extname(file);
      if (extensions.includes(ext)) {
        const baseName = basename(file, ext);
        if (!name || baseName === name || baseName === 'binding' || baseName === 'bindings') {
          return join(dir, file);
        }
      }
    }
  } catch {
    // Directory not readable
  }

  return null;
}

/**
 * Search for prebuilt binaries
 */
function findPrebuild(packageRoot: string, name: string): string | null {
  const prebuildsDir = join(packageRoot, 'prebuilds');

  if (!existsSync(prebuildsDir)) {
    return null;
  }

  // Check each prebuild pattern
  for (const pattern of PREBUILD_PATTERNS) {
    const prebuildPath = join(prebuildsDir, pattern);
    const found = findAddonInDir(prebuildPath, name);
    if (found) {
      return found;
    }
  }

  return null;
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
export function bindings<T = unknown>(nameOrOptions: string | BindingsOptions = {}): T {
  const options: BindingsOptions =
    typeof nameOrOptions === 'string' ? { name: nameOrOptions } : nameOrOptions;

  const {
    name = 'bindings',
    searchPaths = [],
    modulePath,
    throwOnError = true,
  } = options;

  const startDir = modulePath || getCallerDirectory();
  const packageRoot = findPackageRoot(startDir);
  const searchDirs: string[] = [];

  // Add custom search paths first
  searchDirs.push(...searchPaths);

  // Add paths relative to package root
  if (packageRoot) {
    for (const buildDir of BUILD_DIRECTORIES) {
      searchDirs.push(join(packageRoot, buildDir));
    }

    // Check for prebuilts
    const prebuild = findPrebuild(packageRoot, name);
    if (prebuild) {
      try {
        const require = createRequire(join(startDir, 'index.js'));
        return require(prebuild) as T;
      } catch {
        // Continue searching
      }
    }
  }

  // Add paths relative to start directory
  for (const buildDir of BUILD_DIRECTORIES) {
    const dir = join(startDir, buildDir);
    if (!searchDirs.includes(dir)) {
      searchDirs.push(dir);
    }
  }

  // Search all directories
  const tried: string[] = [];
  for (const dir of searchDirs) {
    const addonPath = findAddonInDir(dir, name);
    if (addonPath) {
      tried.push(addonPath);
      try {
        const require = createRequire(join(startDir, 'index.js'));
        return require(addonPath) as T;
      } catch (error) {
        // Continue searching - might be wrong architecture etc.
      }
    }
  }

  if (throwOnError) {
    const message = `Could not locate the bindings file "${name}". Searched in:\n${searchDirs.join('\n')}`;
    throw new Error(message);
  }

  return undefined as T;
}

/**
 * Check if a native addon exists
 */
export function hasBindings(nameOrOptions: string | BindingsOptions = {}): boolean {
  try {
    bindings({ ...normalizeOptions(nameOrOptions), throwOnError: true });
    return true;
  } catch {
    return false;
  }
}

/**
 * Get the path to a native addon without loading it
 */
export function getBindingsPath(nameOrOptions: string | BindingsOptions = {}): string | null {
  const options = normalizeOptions(nameOrOptions);
  const { name = 'bindings', searchPaths = [], modulePath } = options;

  const startDir = modulePath || getCallerDirectory();
  const packageRoot = findPackageRoot(startDir);
  const searchDirs: string[] = [...searchPaths];

  if (packageRoot) {
    // Check prebuilds first
    const prebuild = findPrebuild(packageRoot, name);
    if (prebuild) {
      return prebuild;
    }

    for (const buildDir of BUILD_DIRECTORIES) {
      searchDirs.push(join(packageRoot, buildDir));
    }
  }

  for (const buildDir of BUILD_DIRECTORIES) {
    const dir = join(startDir, buildDir);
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

/**
 * Normalize options
 */
function normalizeOptions(nameOrOptions: string | BindingsOptions): BindingsOptions {
  return typeof nameOrOptions === 'string' ? { name: nameOrOptions } : nameOrOptions;
}

/**
 * Get platform-specific library name
 * Useful for loading shared libraries with koffi
 */
export function getLibraryName(baseName: string): string {
  switch (process.platform) {
    case 'win32':
      return baseName.endsWith('.dll') ? baseName : `${baseName}.dll`;
    case 'darwin':
      if (baseName.endsWith('.dylib')) return baseName;
      if (baseName.startsWith('lib')) return `${baseName}.dylib`;
      return `lib${baseName}.dylib`;
    default:
      if (baseName.endsWith('.so')) return baseName;
      if (baseName.startsWith('lib')) return `${baseName}.so`;
      return `lib${baseName}.so`;
  }
}

/**
 * Get system library path
 * Returns common library paths for the current platform
 */
export function getSystemLibraryPaths(): string[] {
  switch (process.platform) {
    case 'win32':
      return [
        process.env.SYSTEMROOT ? join(process.env.SYSTEMROOT, 'System32') : 'C:\\Windows\\System32',
        process.env.SYSTEMROOT ? join(process.env.SYSTEMROOT, 'SysWOW64') : 'C:\\Windows\\SysWOW64',
      ];
    case 'darwin':
      return [
        '/usr/lib',
        '/usr/local/lib',
        '/opt/homebrew/lib',
        '/Library/Frameworks',
      ];
    default:
      return [
        '/usr/lib',
        '/usr/local/lib',
        '/lib',
        `/usr/lib/${process.arch}-linux-gnu`,
        '/usr/lib64',
        '/lib64',
      ];
  }
}
