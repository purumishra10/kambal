import { lazy, Suspense, type ComponentProps } from 'react';
import { SnowflakeIcon } from '../illustrations/WinterIcons';

const DelhiMapCanvas = lazy(async () => {
  const map = await import('./DelhiMapCanvas');
  return { default: map.DelhiMapCanvas };
});

export function MapPanel(props: ComponentProps<typeof DelhiMapCanvas>) {
  const placeholder = (
    <div
      className={`grid place-items-center bg-frost rounded-2xl ${props.heightClass ?? 'h-[420px]'}`}
      role="status"
      aria-label="Loading map"
    >
      <SnowflakeIcon className="loading-flake w-9 h-9 text-pine" />
    </div>
  );
  return (
    <Suspense fallback={placeholder}>
      <DelhiMapCanvas {...props} />
    </Suspense>
  );
}
