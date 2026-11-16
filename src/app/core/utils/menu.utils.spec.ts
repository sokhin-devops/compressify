import { MAIN_MENU } from '../config/menu.config';
import { MenuItem } from '../models/menu.model';
import {
  cleanUrl,
  filterMenu,
  findActiveTrail,
  groupMenu,
  isMenuItemActive,
  matchesRoute,
  primaryRoute,
} from './menu.utils';

const image = MAIN_MENU.find((item) => item.id === 'image') as MenuItem;
const imageCompress = image.children?.find((item) => item.id === 'image-compress') as MenuItem;

describe('menu utils', () => {
  describe('cleanUrl / matchesRoute', () => {
    it('strips query, fragment and trailing slash', () => {
      expect(cleanUrl('/image/compress/?x=1#top')).toBe('/image/compress');
      expect(cleanUrl('/')).toBe('/');
    });

    it('matches the route itself and its children only', () => {
      expect(matchesRoute('/image', '/image')).toBe(true);
      expect(matchesRoute('/image', '/image/compress?tab=2')).toBe(true);
      expect(matchesRoute('/image', '/images')).toBe(false);
      expect(matchesRoute('/image', '/video')).toBe(false);
    });
  });

  describe('isMenuItemActive', () => {
    it('activates a leaf on its own route', () => {
      expect(isMenuItemActive(imageCompress, '/image/compress')).toBe(true);
      expect(isMenuItemActive(imageCompress, '/image/convert')).toBe(false);
    });

    it('activates a parent when any child route is active', () => {
      expect(isMenuItemActive(image, '/image/resize')).toBe(true);
      expect(isMenuItemActive(image, '/video/compress')).toBe(false);
    });

    it('activates no main menu item on settings pages', () => {
      expect(MAIN_MENU.some((item) => isMenuItemActive(item, '/settings/general'))).toBe(false);
    });
  });

  it('findActiveTrail returns the parent then the active child', () => {
    expect(findActiveTrail(MAIN_MENU, '/image/convert').map((item) => item.id)).toEqual([
      'image',
      'image-convert',
    ]);
    expect(findActiveTrail(MAIN_MENU, '/unknown')).toEqual([]);
  });

  describe('filterMenu', () => {
    const items: MenuItem[] = [
      { id: 'a', label: 'a', route: '/a' },
      { id: 'b', label: 'b', route: '/b', hidden: true },
      { id: 'c', label: 'c', route: '/c', permission: 'c.view' },
      {
        id: 'd',
        label: 'd',
        children: [{ id: 'd1', label: 'd1', route: '/d/1', permission: 'd.view' }],
      },
    ];

    it('drops hidden items, items without permission and empty parents', () => {
      expect(filterMenu(items, () => false).map((item) => item.id)).toEqual(['a']);
    });

    it('keeps everything the user may see', () => {
      expect(filterMenu(items, () => true).map((item) => item.id)).toEqual(['a', 'c', 'd']);
    });
  });

  it('primaryRoute falls back to the first child route', () => {
    expect(primaryRoute(image)).toBe('/image/compress');
    expect(primaryRoute(imageCompress)).toBe('/image/compress');
  });

  it('groupMenu keeps order and splits on the group key', () => {
    const items: MenuItem[] = [
      { id: 'a', label: 'a', route: '/a' },
      { id: 'b', label: 'b', route: '/b', group: 'g' },
      { id: 'c', label: 'c', route: '/c', group: 'g' },
    ];
    const groups = groupMenu(items);
    expect(groups.map((group) => group.group)).toEqual([undefined, 'g']);
    expect(groups[0]?.items.map((item) => item.id)).toEqual(['a']);
    expect(groups[1]?.items.map((item) => item.id)).toEqual(['b', 'c']);
  });

  it('groups the main menu under Tools', () => {
    const groups = groupMenu(MAIN_MENU);
    expect(groups.map((group) => group.group)).toEqual(['menu.groupTools']);
    expect(groups[0]?.items.map((item) => item.id)).toEqual(['image', 'video']);
  });
});
