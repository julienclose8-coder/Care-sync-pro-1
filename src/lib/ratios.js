// Support ratios: one worker to this many clients at the same time.
export const RATIOS = ['1:1', '1:2', '1:3', '1:4', '1:5'];
export const ratioSize = (ratio) => {
  const n = Number(String(ratio || '1:1').split(':')[1]);
  return Number.isInteger(n) && n > 0 ? n : 1;
};
