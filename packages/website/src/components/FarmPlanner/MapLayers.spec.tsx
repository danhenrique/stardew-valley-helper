import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type {
  Catalog,
  PlacedObject,
  PlannerObjectDef,
} from '../../lib/farmPlanner/types';
import { iconUrl } from '../../lib/icons';
import { ObjectsLayer } from './MapLayers';

const paintDef = (
  id: string,
  category: PlannerObjectDef['category'],
  icon: string | null,
): PlannerObjectDef => ({
  id,
  name: id,
  icon,
  category,
  size: { w: 1, h: 1 },
  placement: 'any',
  paint: true,
  removable: true,
});

const placedDef = (
  id: string,
  category: PlannerObjectDef['category'],
  size: PlannerObjectDef['size'],
  sprite?: PlannerObjectDef['sprite'],
): PlannerObjectDef => ({
  ...paintDef(id, category, id),
  size,
  paint: false,
  ...(sprite && { sprite }),
});

const catalog: Catalog = new Map(
  [
    paintDef('wood-floor', 'decoration', 'wood-floor'),
    paintDef('tilled-soil', 'planting', null),
    placedDef('silo', 'building', { w: 3, h: 3 }, { w: 3, h: 8 }),
    placedDef('junimo-hut', 'building', { w: 3, h: 2 }),
    placedDef('keg', 'machine', { w: 1, h: 1 }),
    placedDef('fence', 'decoration', { w: 2, h: 1 }),
  ].map((d) => [d.id, d]),
);

const renderObjects = (objects: PlacedObject[]) =>
  render(
    <svg>
      <ObjectsLayer objects={objects} catalog={catalog} />
    </svg>,
  ).container;

const imageOf = (container: HTMLElement, t: string) =>
  container.querySelector(`g[data-object="${t}"] image`);

const renderLayer = (t: string) =>
  render(
    <svg>
      <ObjectsLayer
        objects={[
          { t, x: 0, y: 0 },
          { t, x: 1, y: 0 },
        ]}
        catalog={catalog}
      />
    </svg>,
  ).container;

afterEach(() => {
  cleanup();
});

describe('ObjectsLayer', () => {
  it('should fill a painted floor with a pattern of its icon when the def has an icon', () => {
    const container = renderLayer('wood-floor');
    const paths = container.querySelectorAll('path[data-object="wood-floor"]');
    expect(paths).toHaveLength(1);
    const fill = paths[0].getAttribute('fill') ?? '';
    expect(fill).toMatch(/^url\(#/);
    const patternId = fill.slice('url(#'.length, -1);
    const pattern = container.querySelector(`pattern[id="${patternId}"]`);
    expect(pattern).not.toBeNull();
    expect(pattern?.getAttribute('patternUnits')).toBe('userSpaceOnUse');
    expect(pattern?.querySelector('image')?.getAttribute('href')).toBe(
      iconUrl('wood-floor'),
    );
  });

  it('should keep the class fill when a painted def has no icon', () => {
    const container = renderLayer('tilled-soil');
    const path = container.querySelector('path[data-object="tilled-soil"]');
    expect(path?.getAttribute('fill')).toBeNull();
    expect(path).toHaveClass('fill-amber-900/50');
    expect(container.querySelector('pattern')).toBeNull();
  });

  it('should stand a building sprite on the bottom of its footprint when the def has a sprite size', () => {
    const image = imageOf(renderObjects([{ t: 'silo', x: 5, y: 10 }]), 'silo');
    expect(image?.getAttribute('x')).toBe('5');
    expect(image?.getAttribute('y')).toBe(String(10 + 3 - 8));
    expect(image?.getAttribute('width')).toBe('3');
    expect(image?.getAttribute('height')).toBe('8');
    expect(image?.getAttribute('preserveAspectRatio')).toBe('xMidYMax meet');
    expect(image).toHaveClass('pointer-events-none');
  });

  it('should fit the icon to the footprint width and bottom when a building has no sprite size', () => {
    const image = imageOf(
      renderObjects([{ t: 'junimo-hut', x: 2, y: 4 }]),
      'junimo-hut',
    );
    const y = Number(image?.getAttribute('y'));
    const height = Number(image?.getAttribute('height'));
    expect(image?.getAttribute('x')).toBe('2');
    expect(image?.getAttribute('width')).toBe('3');
    expect(y + height).toBe(4 + 2);
    expect(height).toBeGreaterThan(2);
    expect(image?.getAttribute('preserveAspectRatio')).toBe('xMidYMax meet');
  });

  it('should keep the icon as a centered square when the object is not a building', () => {
    const image = imageOf(renderObjects([{ t: 'fence', x: 0, y: 0 }]), 'fence');
    expect(image?.getAttribute('x')).toBe('0.5');
    expect(image?.getAttribute('y')).toBe('0');
    expect(image?.getAttribute('width')).toBe('1');
    expect(image?.getAttribute('height')).toBe('1');
    expect(image?.getAttribute('preserveAspectRatio')).toBeNull();
  });

  it('should draw objects from the top of the map down and keep their index when a sprite rises over another object', () => {
    const container = renderObjects([
      { t: 'silo', x: 0, y: 6 },
      { t: 'keg', x: 1, y: 4 },
      { t: 'keg', x: 0, y: 9 },
    ]);
    const drawn = [...container.querySelectorAll('g[data-object]')].map((g) =>
      g.getAttribute('data-index'),
    );
    expect(drawn).toEqual(['1', '0', '2']);
  });
});
