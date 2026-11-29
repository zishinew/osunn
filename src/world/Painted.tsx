import { useEffect, useRef } from "react";

/** shows a sprite painted once on an offscreen canvas */
export function Painted({ paint, className, style }: { paint: () => HTMLCanvasElement; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const src = paint();
    const c = ref.current!;
    c.width = src.width;
    c.height = src.height;
    c.getContext("2d")!.drawImage(src, 0, 0);
  }, [paint]);
  return <canvas ref={ref} className={className} style={style} />;
}
