import { useId } from "react";
import { iconSvg } from "../lib/brandMarks";
import { APP_VARIANT } from "../lib/variant";

/**
 * The app's logo, the same drawing as its launcher icon: DWJD's green heart
 * of leaves, or DWJD Rider's blue scooter in the rider app.
 */
export default function BrandMark({ size = 40, radius = Math.round(size * 0.3), app = APP_VARIANT, className, style }) {
  // Each logo on a page needs its own gradient id, or a hidden copy (say, on
  // a layout hidden on phones) can leave the visible one without its colour.
  const gradientId = `brand-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  return (
    <span
      className={className}
      role="img"
      aria-label={app === "rider" ? "DWJD Rider" : "DWJD"}
      style={{ display: "inline-block", flex: "none", width: size, height: size, borderRadius: radius, overflow: "hidden", lineHeight: 0, ...style }}
      // Our own static drawing (lib/brandMarks.js), never user input.
      dangerouslySetInnerHTML={{ __html: iconSvg(app, { size, markScale: 0.84, gradientId }) }}
    />
  );
}
