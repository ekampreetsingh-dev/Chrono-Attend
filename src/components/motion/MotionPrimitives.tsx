import { useEffect, useRef, type ReactNode } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { motion, useReducedMotion } from 'motion/react';

gsap.registerPlugin(useGSAP);

interface MaskedHeadingProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
  style?: React.CSSProperties;
  delay?: number;
}

/**
 * GSAP masked word-by-word heading reveal.
 * Accessibility: keeps full text in aria-label and marks split fragments aria-hidden.
 * Honors prefers-reduced-motion via gsap.matchMedia().
 */
export function MaskedHeading({ text, as = 'h1', className = '', style, delay = 0 }: MaskedHeadingProps) {
  const containerRef = useRef<HTMLHeadingElement>(null);
  const words = text.split(/\s+/).filter(Boolean);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(
        {
          motionOK: '(prefers-reduced-motion: no-preference)',
          reduce: '(prefers-reduced-motion: reduce)',
        },
        (ctx) => {
          const targets = containerRef.current?.querySelectorAll('.ca-word-inner');
          if (!targets || targets.length === 0) return;

          if (ctx.conditions?.reduce) {
            gsap.set(targets, { yPercent: 0, autoAlpha: 1 });
            return;
          }

          gsap.fromTo(
            targets,
            { yPercent: 108, autoAlpha: 0 },
            {
              yPercent: 0,
              autoAlpha: 1,
              duration: 0.56,
              stagger: 0.045,
              delay,
              ease: 'power3.out',
              clearProps: 'transform,opacity,visibility',
            },
          );
        },
      );
      return () => mm.revert();
    },
    { scope: containerRef, dependencies: [text] },
  );

  const Tag = as;
  return (
    <Tag ref={containerRef} aria-label={text} className={className} style={style}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="ca-mask-word" aria-hidden="true">
          <span className="ca-word-inner" style={{ marginRight: idx < words.length - 1 ? '0.26em' : 0 }}>
            {word}
          </span>
        </span>
      ))}
    </Tag>
  );
}

interface AnimatedCounterProps {
  value: number;
  suffix?: string;
  decimals?: number;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * GSAP smooth numerical counter — tabular numerals, zero React re-renders per frame.
 */
export function AnimatedCounter({ value, suffix = '', decimals = 0, className = '', style }: AnimatedCounterProps) {
  const ref = useRef<HTMLSpanElement>(null);
  const prevValue = useRef<number>(0);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const fmt = (n: number) =>
        decimals > 0
          ? n.toFixed(decimals)
          : Math.round(n).toLocaleString('en-IN');

      if (reduce) {
        el.textContent = `${fmt(value)}${suffix}`;
        prevValue.current = value;
        return;
      }

      const obj = { n: prevValue.current };
      gsap.to(obj, {
        n: value,
        duration: 0.65,
        ease: 'power2.out',
        onUpdate: () => {
          if (ref.current) ref.current.textContent = `${fmt(obj.n)}${suffix}`;
        },
        onComplete: () => {
          prevValue.current = value;
        },
      });
    },
    { dependencies: [value, suffix, decimals] },
  );

  const initialText = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toLocaleString('en-IN');
  return (
    <span ref={ref} className={`ca-tabular ${className}`} style={style}>
      {initialText}
      {suffix}
    </span>
  );
}

/**
 * Motion page transition wrapper — GPU transform + opacity only.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={reduce ? { opacity: 0 } : { opacity: 0, y: -6 }}
      transition={{ duration: reduce ? 0.14 : 0.24, ease: [0.16, 1, 0.3, 1] }}
      style={{ width: '100%' }}
    >
      {children}
    </motion.div>
  );
}

/**
 * Single shared IntersectionObserver + MutationObserver hook for bidirectional section reveals.
 * Handles React.lazy routes that mount [data-reveal] nodes after the initial route effect runs.
 */
export function useBidirectionalReveal(key: string) {
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const observed = new WeakSet<HTMLElement>();

    const observer = reduce
      ? null
      : new IntersectionObserver(
          (entries) => {
            entries.forEach((entry) => {
              const target = entry.target as HTMLElement;
              if (entry.isIntersecting) {
                target.setAttribute('data-motion-state', 'in');
              } else {
                const state = entry.boundingClientRect.top < 0 ? 'above' : 'below';
                target.setAttribute('data-motion-state', state);
              }
            });
          },
          { threshold: 0.08, rootMargin: '0px 0px -24px 0px' },
        );

    const registerNodes = () => {
      const els = document.querySelectorAll<HTMLElement>('[data-reveal]');
      els.forEach((el) => {
        if (observed.has(el)) return;
        observed.add(el);
        if (reduce || !observer) {
          el.setAttribute('data-motion-state', 'in');
        } else {
          observer.observe(el);
        }
      });
    };

    registerNodes();
    const mo = new MutationObserver(registerNodes);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      observer?.disconnect();
    };
  }, [key]);
}
