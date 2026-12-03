import type { NutriGrade, Post } from '../api/types';
import { assetUrl } from '../api/client';

export type Card = {
  id: string;
  title: string;
  img?: string;
  nutri?: NutriGrade;
  kcal: number;
  p: number;
  c: number;
  f: number;
  time: string;
  rating: number;
  likes: number;
  aspect: number; // width / height
  tags: string[];
  author: string;
  handle: string;
  initials: string;
  saved: boolean;
  post: Post;
};

const ASPECTS = [3 / 4, 4 / 5, 2 / 3, 1, 5 / 6, 3 / 5];
const hash = (s: string) => [...s].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 0);

export const initials = (name = '') => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

export const formatCount = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, '')}k` : String(n));

export function toCard(post: Post): Card {
  const r = post.recipe;
  const n = r?.nutrition ?? {};
  // API returns nutrition/time fields as strings or numbers
  const num = (v: unknown) => Math.round(Number(v) || 0);
  const mins = num(r?.totalTime) || num(r?.prepTime) + num(r?.cookTime);
  return {
    id: post.id,
    title: post.title,
    img: assetUrl(post.imageUrl),
    nutri: r?.nutriScore,
    kcal: num(n.calories),
    p: num(n.protein),
    c: num(n.carbs),
    f: num(n.fat),
    time: mins ? `${mins} min` : '—',
    rating: Math.round((post.averageRating ?? 0) * 10) / 10,
    likes: post.likeCount ?? 0,
    aspect: ASPECTS[Math.abs(hash(post.id)) % ASPECTS.length]!,
    tags: post.tags ?? [],
    author: post.user?.displayName ?? '',
    handle: post.user?.username ?? '',
    initials: initials(post.user?.displayName),
    saved: !!post.isSaved,
    post,
  };
}

export const CATEGORIES = ['All', 'Vegan', 'High Protein', 'Breakfast', 'Quick & Easy', 'Dessert'] as const;
export type Category = (typeof CATEGORIES)[number];

/** Category chips have no backend filter — match tags, or nutrition/time for the derived ones. */
export function inCategory(c: Card, cat: Category) {
  if (cat === 'All') return true;
  if (cat === 'High Protein') return c.p >= 25 || hasTag(c, 'high protein');
  if (cat === 'Quick & Easy') return (parseInt(c.time) || 99) <= 20 || hasTag(c, 'quick');
  return hasTag(c, cat.toLowerCase());
}
const hasTag = (c: Card, t: string) => c.tags.some((x) => x.toLowerCase().replace(/[-_]/g, ' ').includes(t));

export const macroShares = (p: number, c: number, f: number) => {
  const total = p * 4 + c * 4 + f * 9 || 1;
  return { p: (p * 4) / total, c: (c * 4) / total, f: (f * 9) / total };
};
