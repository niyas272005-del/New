export function Spinner({ size = 'sm' }) {
  const className = size === 'lg' ? 'spinner spinner-lg' : 'spinner';
  return <span className={className} aria-hidden="true" />;
}
