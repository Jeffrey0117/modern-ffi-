import { describe, it, expect } from 'vitest';
import {
  FFIArray,
  createArray,
  isFFIArray,
  TypedArrays,
  Struct,
  types,
} from '../src/index.js';

describe('FFIArray', () => {
  describe('basic array', () => {
    it('should create an array type', () => {
      const IntArray = new FFIArray(types.int, 10);

      expect(IntArray.elementType).toBe(types.int);
      expect(IntArray.length).toBe(10);
      expect(IntArray.size).toBe(types.int.size * 10);
    });

    it('should have correct name', () => {
      const IntArray = new FFIArray(types.int, 5);
      expect(IntArray.name).toBe('int[5]');
    });

    it('should reject invalid length', () => {
      expect(() => new FFIArray(types.int, 0)).toThrow('positive integer');
      expect(() => new FFIArray(types.int, -1)).toThrow('positive integer');
      expect(() => new FFIArray(types.int, 1.5)).toThrow('positive integer');
    });
  });

  describe('array instance creation', () => {
    it('should create array with defaults', () => {
      const IntArray = new FFIArray(types.int, 3);
      const arr = IntArray.create();

      expect(arr).toHaveLength(3);
      expect(arr).toEqual([0, 0, 0]);
    });

    it('should create array with values', () => {
      const IntArray = new FFIArray(types.int, 3);
      const arr = IntArray.create([1, 2, 3]);

      expect(arr).toEqual([1, 2, 3]);
    });

    it('should pad with defaults if fewer values', () => {
      const IntArray = new FFIArray(types.int, 5);
      const arr = IntArray.create([1, 2]);

      expect(arr).toEqual([1, 2, 0, 0, 0]);
    });

    it('should handle different element types', () => {
      const BoolArray = new FFIArray(types.bool, 3);
      const arr = BoolArray.create();
      expect(arr).toEqual([false, false, false]);

      const BigIntArray = new FFIArray(types.int64, 3);
      const bigArr = BigIntArray.create();
      expect(bigArr).toEqual([0n, 0n, 0n]);
    });
  });

  describe('struct arrays', () => {
    it('should support struct element type', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const PointArray = new FFIArray(Point, 3);

      expect(PointArray.length).toBe(3);
      expect(PointArray.elementSize).toBe(Point.size);
    });

    it('should create struct array with defaults', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const PointArray = new FFIArray(Point, 2);
      const arr = PointArray.create();

      expect(arr).toHaveLength(2);
      expect(arr[0]).toEqual({ x: 0, y: 0 });
      expect(arr[1]).toEqual({ x: 0, y: 0 });
    });
  });

  describe('createArray helper', () => {
    it('should create array same as constructor', () => {
      const arr = createArray(types.double, 5);

      expect(arr).toBeInstanceOf(FFIArray);
      expect(arr.length).toBe(5);
      expect(arr.elementType).toBe(types.double);
    });
  });

  describe('isFFIArray', () => {
    it('should return true for FFIArray instances', () => {
      const arr = new FFIArray(types.int, 5);
      expect(isFFIArray(arr)).toBe(true);
    });

    it('should return false for non-FFIArray values', () => {
      expect(isFFIArray(null)).toBe(false);
      expect(isFFIArray(undefined)).toBe(false);
      expect(isFFIArray([])).toBe(false);
      expect(isFFIArray(types.int)).toBe(false);
    });
  });

  describe('toFFIType', () => {
    it('should convert to ArrayType', () => {
      const arr = new FFIArray(types.int, 5);
      const ffiType = arr.toFFIType();

      expect(ffiType.kind).toBe('array');
      expect(ffiType.length).toBe(5);
      expect(ffiType.elementType).toBe(types.int);
    });
  });

  describe('TypedArrays helpers', () => {
    it('should create int8Array', () => {
      const { type, create } = TypedArrays.int8Array(10);
      expect(type.length).toBe(10);
      expect(type.elementType).toBe(types.int8);

      const arr = create();
      expect(arr).toBeInstanceOf(Int8Array);
      expect(arr.length).toBe(10);
    });

    it('should create uint8Array', () => {
      const { type, create } = TypedArrays.uint8Array(10);
      expect(type.elementType).toBe(types.uint8);

      const arr = create();
      expect(arr).toBeInstanceOf(Uint8Array);
    });

    it('should create int16Array', () => {
      const { type, create } = TypedArrays.int16Array(10);
      expect(type.elementType).toBe(types.int16);

      const arr = create();
      expect(arr).toBeInstanceOf(Int16Array);
    });

    it('should create int32Array', () => {
      const { type, create } = TypedArrays.int32Array(10);
      expect(type.elementType).toBe(types.int32);

      const arr = create();
      expect(arr).toBeInstanceOf(Int32Array);
    });

    it('should create int64Array', () => {
      const { type, create } = TypedArrays.int64Array(10);
      expect(type.elementType).toBe(types.int64);

      const arr = create();
      expect(arr).toBeInstanceOf(BigInt64Array);
    });

    it('should create floatArray', () => {
      const { type, create } = TypedArrays.floatArray(10);
      expect(type.elementType).toBe(types.float);

      const arr = create();
      expect(arr).toBeInstanceOf(Float32Array);
    });

    it('should create doubleArray', () => {
      const { type, create } = TypedArrays.doubleArray(10);
      expect(type.elementType).toBe(types.double);

      const arr = create();
      expect(arr).toBeInstanceOf(Float64Array);
    });
  });
});
