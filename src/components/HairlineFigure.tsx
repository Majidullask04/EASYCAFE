import type { CSSProperties, ReactNode } from 'react';
import {
  Basket,
  Drawer as DrawerFigure,
  Plot,
  Settle,
  Slow,
} from '@lucasmarkes/hairline/react';

const figures = {
  flow: Slow,
  queue: Settle,
  cart: Basket,
  chart: Plot,
  stock: DrawerFigure,
};

export type FigureName = keyof typeof figures;

/**
 * Hairline figures sit on the exact card surface so there is no visible plate
 * seam: the parent passes `surface` and we paint it behind the line art.
 */
export function Figure({
  name,
  className,
  intensity = 0.55,
  surface = 'var(--color-surface)',
  stroke,
}: {
  name: FigureName;
  className?: string;
  intensity?: number;
  surface?: string;
  stroke?: string;
}) {
  const Component = figures[name];
  const style = {
    background: surface,
    '--figure-stroke': stroke ?? 'var(--color-line-strong)',
  } as CSSProperties;

  return (
    <div className="hairline-figure w-full" style={style}>
      <Component className={className} intensity={intensity} />
    </div>
  );
}

export function FigureFrame({
  name,
  caption,
  className,
}: {
  name: FigureName;
  caption?: ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <Figure name={name} surface="var(--color-canvas)" />
      {caption && <p className="mt-2 text-center text-[12px] text-faint">{caption}</p>}
    </div>
  );
}
