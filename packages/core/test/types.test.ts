import { describe, it, expect } from 'vitest';
import {
  types,
  CType,
  isFFIType,
  createPointerType,
  FFI_TYPE_SYMBOL,
} from '../src/index.js';

describe('types', () => {
  describe('primitive types', () => {
    it('should have correct void type', () => {
      expect(types.void.name).toBe('void');
      expect(types.void.size).toBe(0);
      expect(types.void.kind).toBe('primitive');
    });

    it('should have correct bool type', () => {
      expect(types.bool.name).toBe('bool');
      expect(types.bool.size).toBe(1);
    });

    it('should have correct integer types', () => {
      expect(types.int8.size).toBe(1);
      expect(types.int16.size).toBe(2);
      expect(types.int32.size).toBe(4);
      expect(types.int64.size).toBe(8);

      expect(types.uint8.size).toBe(1);
      expect(types.uint16.size).toBe(2);
      expect(types.uint32.size).toBe(4);
      expect(types.uint64.size).toBe(8);
    });

    it('should have correct floating point types', () => {
      expect(types.float.size).toBe(4);
      expect(types.double.size).toBe(8);
    });

    it('should have correct C type aliases', () => {
      expect(types.char.size).toBe(1);
      expect(types.short.size).toBe(2);
      expect(types.int.size).toBe(4);
      expect(types.longlong.size).toBe(8);
    });

    it('should have platform-dependent size_t', () => {
      const expectedSize = process.arch === 'x64' || process.arch === 'arm64' ? 8 : 4;
      expect(types.size_t.size).toBe(expectedSize);
    });
  });

  describe('CType alias', () => {
    it('should be same as types', () => {
      expect(CType).toBe(types);
    });
  });

  describe('isFFIType', () => {
    it('should return true for FFI types', () => {
      expect(isFFIType(types.int)).toBe(true);
      expect(isFFIType(types.double)).toBe(true);
      expect(isFFIType(types.pointer)).toBe(true);
    });

    it('should return false for non-FFI values', () => {
      expect(isFFIType(null)).toBe(false);
      expect(isFFIType(undefined)).toBe(false);
      expect(isFFIType(42)).toBe(false);
      expect(isFFIType('string')).toBe(false);
      expect(isFFIType({})).toBe(false);
    });
  });

  describe('createPointerType', () => {
    it('should create void pointer by default', () => {
      const ptr = createPointerType();
      expect(ptr.kind).toBe('pointer');
      expect(ptr.name).toBe('void*');
      expect(ptr.targetType).toBeNull();
    });

    it('should create typed pointer', () => {
      const ptr = createPointerType(types.int);
      expect(ptr.kind).toBe('pointer');
      expect(ptr.name).toBe('int*');
      expect(ptr.targetType).toBe(types.int);
    });

    it('should have correct size', () => {
      const ptr = createPointerType();
      const expectedSize = process.arch === 'x64' || process.arch === 'arm64' ? 8 : 4;
      expect(ptr.size).toBe(expectedSize);
    });
  });

  describe('FFI_TYPE_SYMBOL', () => {
    it('should be present on all types', () => {
      expect(types.int[FFI_TYPE_SYMBOL]).toBe(true);
      expect(types.void[FFI_TYPE_SYMBOL]).toBe(true);
      expect(types.pointer[FFI_TYPE_SYMBOL]).toBe(true);
    });
  });
});
