import { describe, it, expect } from 'vitest';
import { Struct, createStruct, isStruct, types } from '../src/index.js';

describe('Struct', () => {
  describe('basic struct', () => {
    it('should create a simple struct', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      expect(Point.fields).toEqual(['x', 'y']);
      expect(Point.size).toBeGreaterThan(0);
    });

    it('should provide field offsets', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      expect(Point.offsetOf('x')).toBe(0);
      expect(Point.offsetOf('y')).toBeGreaterThanOrEqual(4);
    });

    it('should provide field types', () => {
      const Point = new Struct({
        x: types.int,
        y: types.double,
      });

      expect(Point.typeOf('x')).toBe(types.int);
      expect(Point.typeOf('y')).toBe(types.double);
    });

    it('should throw for unknown field', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      expect(() => Point.offsetOf('z' as 'x')).toThrow('Unknown field');
      expect(() => Point.typeOf('z' as 'x')).toThrow('Unknown field');
    });
  });

  describe('struct instance creation', () => {
    it('should create instance with defaults', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const p = Point.create();
      expect(p.x).toBe(0);
      expect(p.y).toBe(0);
    });

    it('should create instance with values', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const p = Point.create({ x: 10, y: 20 });
      expect(p.x).toBe(10);
      expect(p.y).toBe(20);
    });

    it('should create instance with partial values', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const p = Point.create({ x: 10 });
      expect(p.x).toBe(10);
      expect(p.y).toBe(0);
    });

    it('should handle different types', () => {
      const Data = new Struct({
        flag: types.bool,
        value: types.double,
        count: types.int64,
      });

      const d = Data.create();
      expect(d.flag).toBe(false);
      expect(d.value).toBe(0);
      expect(d.count).toBe(0n);
    });
  });

  describe('nested struct', () => {
    it('should support nested structs', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const Rect = new Struct({
        topLeft: Point,
        bottomRight: Point,
      });

      expect(Rect.fields).toEqual(['topLeft', 'bottomRight']);
      expect(Rect.size).toBeGreaterThanOrEqual(Point.size * 2);
    });

    it('should create nested instance', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const Rect = new Struct({
        topLeft: Point,
        bottomRight: Point,
      });

      const r = Rect.create();
      expect(r.topLeft).toEqual({ x: 0, y: 0 });
      expect(r.bottomRight).toEqual({ x: 0, y: 0 });
    });
  });

  describe('createStruct helper', () => {
    it('should create struct same as constructor', () => {
      const Point = createStruct({
        x: types.int,
        y: types.int,
      });

      expect(Point).toBeInstanceOf(Struct);
      expect(Point.fields).toEqual(['x', 'y']);
    });

    it('should accept options', () => {
      const Point = createStruct(
        {
          x: types.int,
          y: types.int,
        },
        { name: 'MyPoint', pack: 1 }
      );

      expect(Point.name).toBe('MyPoint');
    });
  });

  describe('isStruct', () => {
    it('should return true for Struct instances', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      expect(isStruct(Point)).toBe(true);
    });

    it('should return false for non-Struct values', () => {
      expect(isStruct(null)).toBe(false);
      expect(isStruct(undefined)).toBe(false);
      expect(isStruct(types.int)).toBe(false);
      expect(isStruct({})).toBe(false);
    });
  });

  describe('toFFIType', () => {
    it('should convert to StructType', () => {
      const Point = new Struct({
        x: types.int,
        y: types.int,
      });

      const ffiType = Point.toFFIType();
      expect(ffiType.kind).toBe('struct');
      expect(ffiType.fields).toHaveProperty('x');
      expect(ffiType.fields).toHaveProperty('y');
      expect(ffiType.offsets).toHaveProperty('x');
      expect(ffiType.offsets).toHaveProperty('y');
    });
  });
});
