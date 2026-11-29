import { Directive, ElementRef, OnDestroy, OnInit, inject } from '@angular/core';

/** One observer for every [data-reveal] element: each gets the class `in` the first time it scrolls into view. */
let io: IntersectionObserver | null = null;
const observer = () =>
  (io ??= new IntersectionObserver(
    (entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io?.unobserve(e.target); }
    },
    { rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
  ));

/** Fades or slides an element in as it scrolls into view (only while motion is allowed: see .mk.motion in marketing.css). */
@Directive({ selector: '[data-reveal]' })
export class Reveal implements OnInit, OnDestroy {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  ngOnInit() {
    if (typeof IntersectionObserver === 'undefined') { this.el.classList.add('in'); return; }
    observer().observe(this.el);
  }
  ngOnDestroy() {
    io?.unobserve(this.el);
  }
}
