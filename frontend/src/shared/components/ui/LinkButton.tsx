import { Link } from "react-router-dom";
import type { LinkProps } from "react-router-dom";
import type { ReactNode } from "react";
import { buttonClasses } from "./buttonStyles";
import type { Size, Variant } from "./buttonStyles";

export interface LinkButtonProps extends Omit<LinkProps, "className"> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
  iconRight?: ReactNode;
  fullWidth?: boolean;
  className?: string;
}

/** Un enlace con la piel de un botón — sin anidar `<button>` dentro de `<a>`. */
export default function LinkButton({
  variant = "secondary",
  size = "md",
  icon,
  iconRight,
  fullWidth,
  className,
  children,
  ...props
}: LinkButtonProps) {
  return (
    <Link className={buttonClasses({ variant, size, fullWidth, className })} {...props}>
      {icon}
      {children}
      {iconRight}
    </Link>
  );
}
