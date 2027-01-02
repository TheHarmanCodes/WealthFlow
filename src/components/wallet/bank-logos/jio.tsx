import * as React from "react";
import Svg, { G, Path, Defs, ClipPath } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgJio = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><G clipPath="url(#jio_svg__clip0_45_4183)"><Path fill="#0B509D" d="M24 12a11.99 11.99 0 1 1-24 0 11.99 11.99 0 1 1 24 0" /><Path fill="#fff" d="M19.77 11.58v-4.8c0-.92-.64-1.7-1.49-1.84l-1.7-.28a64 64 0 0 0-9.03 0l-1.83.21a1.9 1.9 0 0 0-1.48 1.9v4.8s-.29 5.16 6.63 8.97a2.2 2.2 0 0 0 2.26 0c.5-.28.99-.56 1.34-.92l-5.43-5.15a.8.8 0 0 1-.22-.92q.24-.54.78-.56h1.13c.85 0 1.48-.5 1.84-1.2H8.6c-.5 0-.84-.35-.84-.85s.35-.85.84-.85h3.96a2.1 2.1 0 0 0-1.84-1.2H8.6c-.5 0-.84-.35-.84-.84s.35-.85.84-.85h6.5c.49 0 .84.35.84.85s-.35.84-.84.84h-1.34c.28.36.42.78.56 1.2h.78c.49 0 .84.36.84.85s-.35.85-.84.85h-.85a3.8 3.8 0 0 1-2.75 2.75l4.23 4.03c4.24-3.32 4.02-7 4.02-7" /></G><Defs><ClipPath id="jio_svg__clip0_45_4183"><Path fill="#fff" d="M0 0h24v24H0z" /></ClipPath></Defs></Svg>;
const Memo = memo(SvgJio);
export default Memo;