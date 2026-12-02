import { describe, expect, it } from 'vitest';
import { render } from 'preact';
import { Card } from '../src/ui/components/Card';
import type { CardData } from '../src/domain/types';

const c: CardData = { id: 9, title: 'Marie Curie', label: 'physicienne', extract: 'Marie Curie (née Skłodowska) est une physicienne. Elle reçoit deux prix Nobel.', image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/M.jpg/500px-M.jpg', imageW: 500, imageH: 700, views: 200000, rarity: 4, attack: 1, defense: 2, hp: 3, fetchedAt: 0 };

describe('Card', () => {
  it('renders the article as an accessible, rarity-skinned card', () => {
    const root = document.createElement('div');
    render(<Card card={c} shiny eager px={300} />, root);
    const el = root.querySelector('.card')!;
    expect(el.classList.contains('r4')).toBe(true);
    expect(el.getAttribute('aria-label')).toBe('Marie Curie, Ultra rare, Sciences, brillante');
    expect(root.querySelector('.c-text')!.textContent).toBe('Marie Curie est une physicienne. Elle reçoit deux prix Nobel.');
    expect(root.querySelector('.c-stats')!.textContent).toContain('ATQ');
  });
  it('never crops a portrait photo in a landscape window', () => {
    const root = document.createElement('div');
    render(<Card card={{ ...c, rarity: 2 }} eager px={300} />, root);
    expect(root.querySelector('.img')!.classList.contains('contain')).toBe(true);
    expect(root.querySelector('.img-main')!.getAttribute('src')).toContain('/330px-');
  });
  it('shows the back when flipped', () => {
    const root = document.createElement('div');
    render(<Card card={c} flipped />, root);
    expect(root.querySelector('.face.back svg')).toBeTruthy();
    expect(root.querySelector('.card')!.getAttribute('aria-label')).toBe('Dos de carte Lexika');
  });
});
