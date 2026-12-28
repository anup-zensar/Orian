// Client logo (Shell pecten), supplied by the client as a picture and used as is (CR-06).
// The same file is used by the backend for the PowerPoint export (backend/app/assets).
import shellLogo from '../assets/shell-logo.png';

/** App logo for the top bar and the login page. `size` is the height in pixels. */
export function AppLogo({ size = 28 }: { size?: number }) {
  return (
    <img
      src={shellLogo}
      alt="Shell"
      height={size}
      style={{ height: size, width: 'auto', flexShrink: 0, display: 'block' }}
    />
  );
}
