// The icons the home screen shows, apart from the rest (iconPaths.ts takes them in) so the first screen loads only these.
/** A circle as a path. */
export const o = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const HOME_ICONS: Record<string, string> = {
  chapters: 'M5 21V5a2 2 0 0 1 2-2h12v14H7a2 2 0 0 0 0 4h12M12 6v7M9.500 8.500h5',
  watch: 'M6 21V10h12v11M5 10V5h3v2h2.500V5h3v2H16V5h3v5zM10.500 21v-5h3v5',
  horde: 'M4 4l13 13M20 4L7 17M14.500 19.500l5-5M9.500 19.500l-5-5M18 17.500l2.500 2.500M6 17.500L3.500 20',
  wilds: `M2 20l7-12 4 6 2-3 7 9z${o(17, 6, 2)}`,
  trial: 'M3 21h18M5 21V9M19 21V9M3.500 9h17M12 3l8.500 6h-17zM10 21v-7h4v7',
  rush: 'M6 3h12M6 21h12M7.500 3v3.500l9 11V21M16.500 3v3.500l-9 11V21',
  daily: `${o(12, 12, 4)}M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2 2M16.700 16.700l2 2M18.700 5.300l-2 2M7.300 16.700l-2 2`,
  crown: 'M4 18h16M4 18L3 7l5 4 4-6 4 6 5-4-1 11zM4 21h16',
  pillar: 'M12 2.500c1 4 6 6 6 11.500a6 6 0 0 1-12 0c0-2.500 1.500-4 2.500-5.500.500 1.500 1 2 2 2.500.500-3 .500-5.500 1.500-8.500z',
  scroll: 'M7 4h11a2 2 0 0 1 2 2v2h-4M7 4a2 2 0 0 0-2 2v12M16 8V6M16 8v10a2.500 2.500 0 0 1-2.500 2.500H5a2 2 0 0 1-2-2V17h9v1.500M8 9h5M8 12.500h5',
};
