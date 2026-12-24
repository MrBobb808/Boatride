// The icons the home screen shows, apart from the rest (iconPaths.ts takes them in) so the first screen loads only these.
/** A circle as a path. */
export const o = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;

export const HOME_ICONS: Record<string, string> = {
  watch: 'M6 21V10h12v11M5 10V5h3v2h2.500V5h3v2H16V5h3v5zM10.500 21v-5h3v5',
  horde: 'M4 4l13 13M20 4L7 17M14.500 19.500l5-5M9.500 19.500l-5-5M18 17.500l2.500 2.500M6 17.500L3.500 20',
  wilds: `M2 20l7-12 4 6 2-3 7 9z${o(17, 6, 2)}`,
  trial: 'M3 21h18M5 21V9M19 21V9M3.500 9h17M12 3l8.500 6h-17zM10 21v-7h4v7',
  scroll: 'M7 4h11a2 2 0 0 1 2 2v2h-4M7 4a2 2 0 0 0-2 2v12M16 8V6M16 8v10a2.500 2.500 0 0 1-2.500 2.500H5a2 2 0 0 1-2-2V17h9v1.500M8 9h5M8 12.500h5',
};
