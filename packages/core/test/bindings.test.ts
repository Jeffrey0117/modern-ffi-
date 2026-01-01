import { describe, it, expect } from 'vitest';
import {
  getLibraryName,
  getSystemLibraryPaths,
  getBindingsPath,
  hasBindings,
} from '../src/index.js';

describe('bindings', () => {
  describe('getLibraryName', () => {
    it('should add correct extension on Windows', () => {
      if (process.platform === 'win32') {
        expect(getLibraryName('foo')).toBe('foo.dll');
        expect(getLibraryName('foo.dll')).toBe('foo.dll');
      }
    });

    it('should add lib prefix and .dylib on macOS', () => {
      if (process.platform === 'darwin') {
        expect(getLibraryName('foo')).toBe('libfoo.dylib');
        expect(getLibraryName('libfoo')).toBe('libfoo.dylib');
        expect(getLibraryName('foo.dylib')).toBe('foo.dylib');
      }
    });

    it('should add lib prefix and .so on Linux', () => {
      if (process.platform === 'linux') {
        expect(getLibraryName('foo')).toBe('libfoo.so');
        expect(getLibraryName('libfoo')).toBe('libfoo.so');
        expect(getLibraryName('foo.so')).toBe('foo.so');
      }
    });
  });

  describe('getSystemLibraryPaths', () => {
    it('should return array of paths', () => {
      const paths = getSystemLibraryPaths();
      expect(Array.isArray(paths)).toBe(true);
      expect(paths.length).toBeGreaterThan(0);
    });

    it('should return platform-appropriate paths', () => {
      const paths = getSystemLibraryPaths();

      if (process.platform === 'win32') {
        expect(paths.some((p) => p.includes('System32'))).toBe(true);
      } else if (process.platform === 'darwin') {
        expect(paths.some((p) => p.includes('/usr/lib'))).toBe(true);
      } else {
        expect(paths.some((p) => p.includes('/usr/lib'))).toBe(true);
      }
    });
  });

  describe('getBindingsPath', () => {
    it('should return null for non-existent bindings', () => {
      const path = getBindingsPath('nonexistent_binding_12345');
      expect(path).toBeNull();
    });
  });

  describe('hasBindings', () => {
    it('should return false for non-existent bindings', () => {
      expect(hasBindings('nonexistent_binding_12345')).toBe(false);
    });
  });
});
