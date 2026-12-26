import Picker, { Categories } from 'emoji-picker-react';
import type { CSSProperties } from 'react';
import { workspaceEmoji } from '../services/workspaces';

// Suggest useful workspace icons without recording a separate history of emoji choices.
const suggestions = ['1f4c1', '1f4bc', '1f4bb', '1f4da', '1f680', '1f3af', '1f3a8', '1f331'];
const categories = [
  { category: Categories.SUGGESTED, name: 'For workspaces' },
  Categories.SMILEYS_PEOPLE, Categories.ANIMALS_NATURE, Categories.FOOD_DRINK,
  Categories.TRAVEL_PLACES, Categories.ACTIVITIES, Categories.OBJECTS, Categories.SYMBOLS, Categories.FLAGS,
];
const style = {
  '--epr-bg-color': 'var(--surface)',
  '--epr-category-label-bg-color': 'var(--surface)',
  '--epr-picker-border-color': 'transparent',
  '--epr-category-icon-active-color': 'light-dark(#2d6949, #a2d9b6)',
  '--epr-highlight-color': 'light-dark(#2d6949, #a2d9b6)',
  '--epr-hover-bg-color': 'light-dark(#e8f2eb, #314338)',
} as CSSProperties;

export default function EmojiCatalog({ theme, pasted, onPaste, onPick }: {
  theme: 'light' | 'dark' | 'auto';
  pasted?: string;
  onPaste: (emoji?: string) => void;
  onPick: (emoji: string) => void;
}) {
  return <Picker width="100%" height="min(410px, 100dvh - 90px)" colorScheme={theme} style={style}
    autoFocusSearch keepSearchFocus emojiStyle="native" previewConfig={{ showPreview: false }}
    categories={categories} suggestedEmojis={suggestions} onEmojiClick={({ emoji }) => onPick(emoji)}
    onSearchChange={query => onPaste(workspaceEmoji(query))}
    labels={{ searchLabel: 'Search emoji', searchPlaceholder: 'Search or paste an emoji',
      ...(pasted && { searchResultsNone: 'Press Enter to use this emoji.' }) }} />;
}
