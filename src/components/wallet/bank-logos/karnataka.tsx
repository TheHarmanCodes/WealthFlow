import * as React from "react";
import Svg, { G, Path, Defs, ClipPath } from "react-native-svg";
import type { SvgProps } from "react-native-svg";
import { memo } from "react";
const SvgKarnataka = (props: SvgProps) => <Svg fill="none" viewBox="0 0 24 24" {...props}><G clipPath="url(#karnataka_svg__clip0_45_4184)"><Path fill="#853A93" d="M0 0h24v24H0z" /><Path fill="#fff" fillRule="evenodd" d="m19.42 16.02-1.6-2.6-1.56 2.6zm0-8.05h-3.18l1.58 2.54zm-7.44-4.04L10.4 6.51h3.16zM4.57 7.97l1.57 2.56L7.7 7.97zm0 8.07 3.14-.02-1.57-2.57zM1.88 6.51h6.75l3.17-5.18L12 1l.2.33 3.17 5.18h6.75l-.2.33-3.18 5.15 3.18 5.19.2.32h-6.75l-3.17 5.17-.2.33-.2-.33-3.17-5.17H1.88l.2-.33L5.26 12 2.07 6.84zm7.63 1.5L6.95 12l2.56 4h4.98l2.56-4-2.56-3.97zM12 20.07l1.56-2.56H10.4zm-.18-9.76q.77.02 1.28.5a1.62 1.62 0 0 1 0 2.4q-.51.48-1.28.5-.77-.02-1.28-.5A1.7 1.7 0 0 1 10 12a1.7 1.7 0 0 1 .53-1.2q.51-.48 1.28-.5" clipRule="evenodd" /></G><Defs><ClipPath id="karnataka_svg__clip0_45_4184"><Path fill="#fff" d="M0 0h24v24H0z" /></ClipPath></Defs></Svg>;
const Memo = memo(SvgKarnataka);
export default Memo;