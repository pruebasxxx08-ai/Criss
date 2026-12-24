import type { JSX as J } from 'preact';
declare module 'preact' {
  namespace JSX {
    interface IntrinsicElements { 'claude-header': J.HTMLAttributes<HTMLElement>; 'claude-people': J.HTMLAttributes<HTMLElement>; 'claude-comment': J.HTMLAttributes<HTMLElement>; 'claude-share': J.HTMLAttributes<HTMLElement> }
  }
}
