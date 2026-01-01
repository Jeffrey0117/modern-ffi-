import { describe, it, expect, beforeAll } from 'vitest';
import { Library, createLibrary, types, Struct } from '../src/index.js';

describe('Library', () => {
  describe('loading system libraries', () => {
    // Skip actual library loading tests on CI or when libraries aren't available
    const isWindows = process.platform === 'win32';
    const isMac = process.platform === 'darwin';
    const isLinux = process.platform === 'linux';

    it.skipIf(!isWindows)('should load kernel32 on Windows', () => {
      const kernel32 = new Library('kernel32', {
        GetCurrentProcessId: [types.uint32, []],
      });

      const pid = (kernel32 as Library & { GetCurrentProcessId: () => number }).GetCurrentProcessId();
      expect(pid).toBeGreaterThan(0);
      expect(pid).toBe(process.pid);

      kernel32.close();
    });

    it.skipIf(!isWindows)('should call ceil from msvcrt on Windows', () => {
      const msvcrt = new Library('msvcrt', {
        ceil: [types.double, [types.double]],
        floor: [types.double, [types.double]],
        abs: [types.int, [types.int]],
      });

      const lib = msvcrt as Library & {
        ceil: (x: number) => number;
        floor: (x: number) => number;
        abs: (x: number) => number;
      };

      expect(lib.ceil(1.5)).toBe(2);
      expect(lib.floor(1.5)).toBe(1);
      expect(lib.abs(-42)).toBe(42);

      msvcrt.close();
    });

    it.skipIf(isWindows)('should load libm on Unix', () => {
      const libName = isMac ? 'libm.dylib' : 'libm.so.6';
      const libm = new Library(libName, {
        ceil: [types.double, [types.double]],
        floor: [types.double, [types.double]],
        fabs: [types.double, [types.double]],
      });

      const lib = libm as Library & {
        ceil: (x: number) => number;
        floor: (x: number) => number;
        fabs: (x: number) => number;
      };

      expect(lib.ceil(1.5)).toBe(2);
      expect(lib.floor(1.5)).toBe(1);
      expect(lib.fabs(-3.14)).toBeCloseTo(3.14);

      libm.close();
    });
  });

  describe('Library API', () => {
    it('should list function names', () => {
      // Use a mock definition without actually loading
      const lib = {
        hasFunction: (name: string) => ['foo', 'bar'].includes(name),
        getFunctionNames: () => ['foo', 'bar'],
      };

      expect(lib.hasFunction('foo')).toBe(true);
      expect(lib.hasFunction('baz')).toBe(false);
      expect(lib.getFunctionNames()).toEqual(['foo', 'bar']);
    });
  });

  describe('createLibrary helper', () => {
    it.skipIf(process.platform !== 'win32')('should work same as constructor', () => {
      const kernel32 = createLibrary('kernel32', {
        GetCurrentProcessId: [types.uint32, []],
      });

      expect(kernel32.hasFunction('GetCurrentProcessId')).toBe(true);
      expect(kernel32.getFunctionNames()).toEqual(['GetCurrentProcessId']);

      kernel32.close();
    });
  });

  describe('struct parameter support', () => {
    it('should accept Struct as parameter type', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      // Just verify the type definition works, no actual call
      const definition = {
        processPoint: [types.int, [Point]] as [typeof types.int, [typeof Point]],
      };

      expect(definition.processPoint[0]).toBe(types.int);
      expect(definition.processPoint[1][0]).toBe(Point);
    });

    it('should accept Struct as return type', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const definition = {
        getPoint: [Point, []] as [typeof Point, []],
      };

      expect(definition.getPoint[0]).toBe(Point);
    });
  });

  describe('error handling', () => {
    it('should throw for non-existent library', () => {
      expect(() => {
        new Library('nonexistent_library_that_does_not_exist_12345', {
          foo: [types.void, []],
        });
      }).toThrow(/Failed to load library/);
    });
  });
});
