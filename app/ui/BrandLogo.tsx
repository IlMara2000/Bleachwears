import Image from "next/image";
import logoBw from "../../logo-bw-square.png";

/*
 * Marchio BLEACHWEAR vero: BW arancione con colata di candeggina sulla B e
 * schizzi sulla W, dentro il cerchio scuro. L'asset è logo-bw-square.png
 * (1024×1024, trasparente) in radice del repo; il cerchio lo disegna
 * .brand-logo in effects.css, così resta nitido a ogni misura.
 */
export function BrandLogo() {
  return (
    <span className="brand-logo" aria-hidden="true">
      <Image src={logoBw} alt="" width={96} height={96} priority />
    </span>
  );
}
